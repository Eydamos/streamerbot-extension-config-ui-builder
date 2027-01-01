// The JSON that the library stores in the variable <name>_schema, as SchemaWriter of the library writes it.
import { sortedTexts } from "../codegen/generate";
import { decimalLiteral, integerLiteral } from "../codegen/literal";
import type { Config, ConfigNode, Field, LocalizedText, Option } from "../model/types";

export const fileName = (config: Config) => `${config.author}-${config.name}.json`;

/** Expects a valid config. */
export function writeSchema(config: Config): string {
    const schema = {
        $format: "1.0.0",
        $version: config.version || "1.0.0",
        $author: `${config.author}.${config.name}`,
        name: config.name,
        title: text(config.title),
        requiredLibrary: config.requireLibrary || undefined,
        nodes: config.children.map(node),
    };
    // Newtonsoft escapes these three, JSON.stringify does not.
    return JSON.stringify(schema).replace(
        /[\u0085\u2028\u2029]/g,
        (character) => "\\u" + character.charCodeAt(0).toString(16).padStart(4, "0"),
    );
}

// JSON.stringify leaves out every property that is undefined.
const text = (value: LocalizedText | undefined) => value && Object.fromEntries(sortedTexts(value));
const flag = (value: boolean) => value || undefined;

const integer = (value: string | undefined) => (value === undefined ? undefined : JSON.rawJSON(integerLiteral(value)));

// A decimal of C# always has a decimal point.
function decimal(value: string | undefined): unknown {
    if (value === undefined) {
        return undefined;
    }
    // The library writes zero without a sign.
    const digits = decimalLiteral(value)
        .slice(0, -1)
        .replace(/^-(?=[0.]+$)/, "");
    return JSON.rawJSON(digits.includes(".") ? digits : `${digits}.0`);
}

const two = (part: number) => String(part).padStart(2, "0");

function time(seconds: number | undefined): string | undefined {
    if (seconds === undefined) {
        return undefined;
    }
    const days = Math.floor(seconds / 86400);
    const clock = [Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60].map(two).join(":");
    return days ? `${days}.${clock}` : clock;
}

const options = (list: Option[]) => list.map(({ value, label }) => ({ value, label: text(label) }));

function node(value: ConfigNode): object {
    const head = { key: value.key, type: value.kind.toLowerCase() };
    if (value.kind === "page") {
        return {
            ...head,
            title: text(value.title),
            subtitle: text(value.subtitle),
            icon: value.icon || undefined,
            children: value.children.map(node),
        };
    }
    if (value.kind === "group") {
        return {
            ...head,
            title: text(value.title),
            help: text(value.help),
            expanded: flag(value.expanded),
            switch: value.switch && { key: value.switch.key, defaultOn: flag(value.switch.defaultOn) },
            children: value.children.map(node),
        };
    }
    return {
        ...head,
        label: text(value.label),
        help: text(value.help),
        required: value.kind === "bool" ? undefined : !value.optional,
        ...values(value),
    };
}

function values(field: Field): object {
    switch (field.kind) {
        case "text":
            return { default: field.default?.trim() || undefined, lines: field.multiline };
        case "bool":
            return { default: flag(field.default), asCheckbox: flag(field.asCheckbox) };
        case "integer":
        case "decimal": {
            const number = field.kind === "integer" ? integer : decimal;
            return {
                default: number(field.default),
                min: number(field.min),
                max: number(field.max),
                step: number(field.step),
                noSlider: flag(field.noSlider),
            };
        }
        case "choice":
            return { options: options(field.options), default: field.default };
        case "multiChoice":
            return {
                options: options(field.options),
                default: field.default.length ? field.default : undefined,
                minSelected: field.minSelected,
                maxSelected: field.maxSelected,
                asList: flag(field.asList),
            };
        case "time":
        case "date":
        case "dateTime": {
            // The model has no seconds.
            const moment = (value: string | undefined) => value && (field.kind === "date" ? value : `${value}:00`);
            return { default: moment(field.default), min: moment(field.min), max: moment(field.max) };
        }
        case "duration":
            return {
                default: time(field.default),
                min: time(field.min),
                max: time(field.max),
                allowDays: flag(field.allowDays),
            };
    }
}
