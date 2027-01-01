// Reads the schema as SchemaReader of the library does. Rules of the config are left to validateConfig.
import { normalizeCulture } from "../model/culture";
import { usedCultures } from "../model/localized";
import type { Config, ConfigNode, Field, FieldKind, Group, LocalizedText, Option } from "../model/types";
import { isDate, isTime } from "../validation/fieldRules";

class SchemaError extends Error {}

/** A JSON number as it is written, because a JavaScript number would round it. */
class JsonNumber {
    constructor(readonly source: string) {}
}

const fail = (path: string, message: string): never => {
    throw new SchemaError(`${path}: ${message}`);
};

const isLong = (digits: string) => BigInt.asIntN(64, BigInt(digits)) === BigInt(digits);

const KINDS: Record<string, Field["kind"]> = Object.fromEntries(
    (
        ["text", "integer", "decimal", "bool", "choice", "multiChoice", "time", "date", "dateTime", "duration"] as const
    ).map((kind: FieldKind) => [kind.toLowerCase(), kind]),
);

// One JSON object. Each property must be taken, else it is unknown.
class Props {
    private readonly left: Map<string, unknown>;
    readonly path: string;

    constructor(value: unknown, path: string) {
        if (typeof value !== "object" || value === null || Array.isArray(value) || value instanceof JsonNumber) {
            fail(path || "schema", "must be an object.");
        }
        this.left = new Map(Object.entries(value as object));
        this.path = path;
    }

    at = (name: string) => (this.path ? `${this.path}.${name}` : name);

    private take<T>(name: string, expected: string, convert: (value: unknown) => T | undefined): T | undefined {
        if (!this.left.has(name)) {
            return undefined;
        }
        const converted = convert(this.left.get(name));
        this.left.delete(name);
        return converted === undefined ? fail(this.at(name), `must be ${expected}.`) : converted;
    }

    required<T>(value: T | undefined, name: string): T {
        return value === undefined ? fail(this.at(name), "is missing.") : value;
    }

    string = (name: string) => this.take(name, "a text", (v) => (typeof v === "string" ? v : undefined));
    boolean = (name: string) => this.take(name, "true or false", (v) => (typeof v === "boolean" ? v : undefined));
    list = (name: string) => this.take(name, "a list", (v) => (Array.isArray(v) ? (v as unknown[]) : undefined));
    object = (name: string) => this.take(name, "an object", (v) => new Props(v, this.at(name)));

    integer = (name: string) =>
        this.take(name, "a whole number", (v) =>
            v instanceof JsonNumber && /^-?\d+$/.test(v.source) ? v.source : undefined,
        );

    decimal(name: string): string | undefined {
        const value = this.take(name, "a number without exponent", (v) =>
            v instanceof JsonNumber && !/e/i.test(v.source) ? v.source : undefined,
        );
        // Without a point the library reads a number beyond the range of long as too large.
        const large = value !== undefined && !value.includes(".") && !isLong(value);
        return large ? fail(this.at(name), "a number this large needs a decimal point.") : value;
    }

    count = (name: string) =>
        this.take(name, "a whole number", (v) =>
            v instanceof JsonNumber && /^-?\d+$/.test(v.source) && Math.abs(Number(v.source)) <= 2147483647
                ? Number(v.source)
                : undefined,
        );

    text(name: string): LocalizedText | undefined {
        const props = this.object(name);
        if (!props) {
            return undefined;
        }
        // A Map, because an object would take the code "__proto__" for its prototype.
        const result = new Map<string, string>();
        const codes = [...props.left.keys()];
        for (const code of codes) {
            const value = props.string(code)!;
            const culture = normalizeCulture(code) ?? code;
            // Two codes of one language both stay, so that the problem is shown.
            const taken = culture !== code && (codes.includes(culture) || result.has(culture));
            result.set(taken ? code : culture, value);
        }
        return Object.fromEntries(result);
    }

    filled(name: string): string | undefined {
        const value = this.string(name);
        return value === "" ? fail(this.at(name), "must not be empty.") : value;
    }

    done() {
        const [unknown] = this.left.keys();
        if (unknown !== undefined) {
            fail(this.at(unknown), "unknown property.");
        }
    }
}

// Without undefined properties, so that the config looks like one that the editor made.
const clean = <T extends object>(value: T) =>
    Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined)) as T;

function moment(props: Props, name: string, kind: "time" | "date" | "dateTime"): string | undefined {
    const value = props.string(name);
    if (value === undefined) {
        return undefined;
    }
    if (kind === "date") {
        return isDate(value) ? value : fail(props.at(name), "must be a date such as 2026-12-24.");
    }
    const match = /^(?:(\d{4}-\d{2}-\d{2})T)?(.{5}):([0-5]\d)$/.exec(value);
    const [, day, clock, seconds] = match ?? [];
    const dated = kind === "dateTime";
    if (!match || !isTime(clock!) || (dated ? !isDate(day ?? "") : day !== undefined)) {
        const expected = dated ? "a date and time such as 2026-12-24T18:30:00" : "a time such as 18:30:00";
        fail(props.at(name), `must be ${expected}.`);
    }
    if (seconds !== "00") {
        fail(props.at(name), "the builder has no seconds.");
    }
    return dated ? `${day}T${clock}` : clock;
}

function seconds(props: Props, name: string): number | undefined {
    const value = props.string(name);
    if (value === undefined) {
        return undefined;
    }
    const match = /^(?:([1-9]\d*)\.)?([01]\d|2[0-3]):([0-5]\d):([0-5]\d)$/.exec(value);
    if (!match) {
        return fail(props.at(name), "must be a duration such as 01:30:00.");
    }
    const [days, hours, minutes, rest] = match.slice(1).map((part) => Number(part ?? 0));
    return days! * 86400 + hours! * 3600 + minutes! * 60 + rest!;
}

function readOptions(props: Props): Option[] {
    return props.required(props.list("options"), "options").map((item, index) => {
        const option = new Props(item, `${props.at("options")}[${index}]`);
        const value = option.required(option.string("value"), "value");
        const label = option.required(option.text("label"), "label");
        option.done();
        return { value, label };
    });
}

function readValues(props: Props, kind: Field["kind"]): object {
    switch (kind) {
        case "text": {
            const value = props.filled("default");
            const lines = props.count("lines");
            // The library 0.5.0 stored one line as 1.
            return { default: value, multiline: lines === 1 ? undefined : lines };
        }
        case "bool":
            return { default: props.boolean("default") ?? false, asCheckbox: props.boolean("asCheckbox") ?? false };
        case "integer":
        case "decimal": {
            const number = (name: string) => (kind === "integer" ? props.integer(name) : props.decimal(name));
            return {
                default: number("default"),
                min: number("min"),
                max: number("max"),
                step: number("step"),
                noSlider: props.boolean("noSlider") ?? false,
            };
        }
        case "choice":
            return { options: readOptions(props), default: props.string("default") };
        case "multiChoice": {
            const options = readOptions(props);
            const chosen = props
                .list("default")
                ?.map((value, index) =>
                    typeof value === "string" ? value : fail(`${props.at("default")}[${index}]`, "must be a text."),
                );
            if (chosen && !chosen.length) {
                fail(props.at("default"), "the builder has no empty default.");
            }
            return {
                options,
                default: chosen ?? [],
                minSelected: props.count("minSelected"),
                maxSelected: props.count("maxSelected"),
                asList: props.boolean("asList") ?? false,
            };
        }
        case "time":
        case "date":
        case "dateTime":
            return {
                default: moment(props, "default", kind),
                min: moment(props, "min", kind),
                max: moment(props, "max", kind),
            };
        case "duration":
            return {
                default: seconds(props, "default"),
                min: seconds(props, "min"),
                max: seconds(props, "max"),
                allowDays: props.boolean("allowDays") ?? false,
            };
    }
}

function readNodes(items: unknown[], path: string, inGroup: boolean): ConfigNode[] {
    return items.map((item, index) => {
        const props = new Props(item, `${path}[${index}]`);
        const key = props.required(props.string("key"), "key");
        const type = props.required(props.string("type"), "type");
        if (inGroup && (type === "page" || type === "group")) {
            fail(props.at("type"), "a group can only contain fields.");
        }
        const node = readNode(props, type);
        props.done();
        return clean({ id: crypto.randomUUID(), key, ...node }) as ConfigNode;
    });
}

function readNode(props: Props, type: string): object {
    const children = (inGroup: boolean) =>
        readNodes(props.required(props.list("children"), "children"), props.at("children"), inGroup);
    if (type === "page") {
        return {
            kind: "page",
            title: props.required(props.text("title"), "title"),
            subtitle: props.text("subtitle"),
            icon: props.string("icon"),
            children: children(false),
        };
    }
    if (type === "group") {
        const title = props.required(props.text("title"), "title");
        const help = props.text("help");
        const expanded = props.boolean("expanded") ?? false;
        let groupSwitch: Group["switch"];
        const inner = props.object("switch");
        if (inner) {
            groupSwitch = {
                key: inner.required(inner.string("key"), "key"),
                defaultOn: inner.boolean("defaultOn") ?? false,
            };
            inner.done();
        }
        return { kind: "group", title, help, expanded, switch: groupSwitch, children: children(true) };
    }
    const kind = Object.hasOwn(KINDS, type) ? KINDS[type]! : fail(props.at("type"), `unknown type '${type}'.`);
    return {
        kind,
        label: props.required(props.text("label"), "label"),
        help: props.text("help"),
        optional: kind === "bool" ? undefined : !(props.boolean("required") ?? true),
        ...readValues(props, kind),
    };
}

function readConfig(json: unknown): Config {
    const props = new Props(json, "");
    const format = props.required(props.string("$format"), "$format");
    if (!/^1(\.(0|[1-9]\d*)){2}([-+].*)?$/.test(format)) {
        fail("$format", "only format 1 can be read.");
    }
    const version = props.required(props.filled("$version"), "$version");
    const owner = props.required(props.string("$author"), "$author");
    const name = props.required(props.string("name"), "name");
    const title = props.text("title");
    const requireLibrary = props.filled("requiredLibrary");
    const nodes = props.required(props.list("nodes"), "nodes");
    props.done();
    const author = owner.split(".")[0]!;
    if (owner !== `${author}.${name}`) {
        fail("$author", `must be the author name and the config name, such as 'anna.${name}'.`);
    }
    const config: Config = clean({
        author,
        name,
        title,
        version,
        requireLibrary,
        children: readNodes(nodes, "nodes", false),
    });
    // The languages belong to the config, so that one stays when its last text is cleared.
    const languages = usedCultures(config);
    return languages.length ? { ...config, languages } : config;
}

// Expects valid JSON. A string before ':' is the name of a property.
function repeatedName(json: string): string | undefined {
    const names: Set<string>[] = [];
    for (const [token, colon] of json.matchAll(/"(?:[^"\\]|\\.)*"(\s*:)?|[{}]/g)) {
        if (token === "{") {
            names.push(new Set());
        } else if (token === "}") {
            names.pop();
        } else if (colon) {
            const name = JSON.parse(token.slice(0, -colon.length)) as string;
            if (names.at(-1)!.has(name)) {
                return name;
            }
            names.at(-1)!.add(name);
        }
    }
    return undefined;
}

export function readSchema(text: string): { config: Config } | { error: string } {
    let json: unknown;
    try {
        json = JSON.parse(text, (_key, value, context) =>
            typeof value === "number" ? new JsonNumber(context.source) : value,
        );
    } catch {
        return { error: "The file is not JSON." };
    }
    const repeated = repeatedName(text);
    if (repeated !== undefined) {
        return { error: `The file has the property '${repeated}' twice.` };
    }
    try {
        return { config: readConfig(json) };
    } catch (error) {
        if (error instanceof SchemaError) {
            return { error: error.message };
        }
        throw error;
    }
}
