import { normalizeCulture } from "../model/culture";
import type { Config, ConfigNode, Field, LocalizedText, Option } from "../model/types";
import {
    dateLiteral,
    dateTimeLiteral,
    decimalLiteral,
    durationLiteral,
    integerLiteral,
    stringLiteral,
    timeLiteral,
} from "./literal";

const INDENT = "    ";

// Both functions expect a valid config.
export function generateDefinition(config: Config): string {
    const calls = [
        `.Create(${stringLiteral(config.author)}, ${stringLiteral(config.name)})`,
        ...textCalls("Title", config.title),
    ];
    if (config.version) {
        calls.push(`.Version(${stringLiteral(config.version)})`);
    }
    if (config.requireLibrary) {
        calls.push(`.RequireLibrary(${stringLiteral(config.requireLibrary)})`);
    }
    calls.push(...config.children.flatMap((child) => nodeCalls(child, false)), ".Build()");
    return ["ConfigBuilder", ...indent(calls)].join("\n");
}

export function generateAction(config: Config): string {
    const definition = `ConfigDefinition definition = ${generateDefinition(config)};`;
    const body = [...definition.split("\n"), "", "ConfigUiResult result = ConfigUi.Show(definition, CPH);"];
    return [
        ...(config.children.some(usesSystem) ? ["using System;"] : []),
        "using ExtensionConfigUi.Api;",
        "using ExtensionConfigUi.Api.Results;",
        "",
        "public class CPHInline",
        "{",
        ...indent(["public bool Execute()", "{", ...indent([...body, "return result.IsSaved;"]), "}"]),
        "}",
        "",
    ].join("\n");
}

function indent(lines: string[]): string[] {
    return lines.map((line) => line && INDENT + line);
}

// DateTime and TimeSpan need "using System;".
function usesSystem(node: ConfigNode): boolean {
    switch (node.kind) {
        case "page":
        case "group":
            return node.children.some(usesSystem);
        case "time":
        case "date":
        case "dateTime":
        case "duration":
            return [node.default, node.min, node.max].some((value) => value !== undefined);
        default:
            return false;
    }
}

/** The texts by normalized language code: 'en' first, then the others in alphabetical order. */
export function sortedTexts(text: LocalizedText): [culture: string, value: string][] {
    return Object.entries(text)
        .map(([culture, value]): [string, string] => [normalizeCulture(culture)!, value])
        .sort(([a], [b]) => (a === "en" ? -1 : b === "en" ? 1 : a < b ? -1 : 1));
}

// 'en' is written without a language.
function textCalls(method: string, text: LocalizedText | undefined): string[] {
    return sortedTexts(text ?? {}).map(([culture, value]) => {
        const language = culture === "en" ? "" : `${stringLiteral(culture)}, `;
        return `.${method}(${language}${stringLiteral(value)})`;
    });
}

// A call with a lambda. The closing parenthesis follows the last call inside it.
function lambdaCalls(method: string, key: string, parameter: string, calls: string[]): string[] {
    const lines = indent(calls);
    lines[lines.length - 1] += ")";
    return [`.${method}(${stringLiteral(key)}, ${parameter} => ${parameter}`, ...lines];
}

function nodeCalls(node: ConfigNode, insidePage: boolean): string[] {
    switch (node.kind) {
        case "page": {
            const calls = [...textCalls("Title", node.title), ...textCalls("Subtitle", node.subtitle)];
            if (node.icon) {
                calls.push(`.Icon(${stringLiteral(node.icon)})`);
            }
            calls.push(...node.children.flatMap((child) => nodeCalls(child, true)));
            // C# 7.3 does not allow a nested lambda to reuse the parameter name of the outer one.
            return lambdaCalls("Page", node.key, insidePage ? "s" : "p", calls);
        }
        case "group": {
            const calls = [...textCalls("Title", node.title), ...textCalls("Help", node.help)];
            if (node.expanded) {
                calls.push(".Expanded()");
            }
            if (node.switch) {
                const defaultOn = node.switch.defaultOn ? ", defaultOn: true" : "";
                calls.push(`.Switch(${stringLiteral(node.switch.key)}${defaultOn})`);
            }
            calls.push(...node.children.flatMap((child) => nodeCalls(child, insidePage)));
            return lambdaCalls("Group", node.key, "g", calls);
        }
        default:
            return lambdaCalls(METHODS[node.kind], node.key, "f", fieldCalls(node));
    }
}

const METHODS: Record<Field["kind"], string> = {
    text: "Text",
    integer: "Integer",
    decimal: "Decimal",
    bool: "Bool",
    choice: "Choice",
    multiChoice: "MultiChoice",
    time: "Time",
    date: "Date",
    dateTime: "DateTime",
    duration: "Duration",
};

function optionCalls(option: Option): string[] {
    const cultures = Object.keys(option.label);
    if (cultures.length === 1) {
        return [`.Option(${stringLiteral(option.value)}, ${stringLiteral(option.label.en!)})`];
    }
    return lambdaCalls("Option", option.value, "o", textCalls("Label", option.label));
}

// The calls of the setters that have a value.
function setters<T>(values: [method: string, value: T | undefined][], literal: (value: T) => string): string[] {
    return values.flatMap(([method, value]) => (value === undefined ? [] : [`.${method}(${literal(value)})`]));
}

const RANGE_LITERALS = { time: timeLiteral, date: dateLiteral, dateTime: dateTimeLiteral };

// The order of the calls: Label, Help, Optional, Option, Default, Min, Max, Step, Multiline, MinSelected,
// MaxSelected and then the flags.
function fieldCalls(field: Field): string[] {
    const head = [...textCalls("Label", field.label), ...textCalls("Help", field.help)];
    if (field.kind !== "bool" && field.optional) {
        head.push(".Optional()");
    }
    return [...head, ...valueCalls(field)];
}

function valueCalls(field: Field): string[] {
    const flag = (set: boolean, method: string) => (set ? [`.${method}()`] : []);
    switch (field.kind) {
        case "text":
            return [
                ...setters([["Default", field.default?.trim() || undefined]], stringLiteral),
                ...setters([["Multiline", field.multiline]], String),
            ];
        case "bool":
            return [...(field.default ? [".Default(true)"] : []), ...flag(field.asCheckbox, "AsCheckbox")];
        case "integer":
        case "decimal":
            return [
                ...setters(
                    [
                        ["Default", field.default],
                        ["Min", field.min],
                        ["Max", field.max],
                        ["Step", field.step],
                    ],
                    field.kind === "integer" ? integerLiteral : decimalLiteral,
                ),
                ...flag(field.noSlider, "NoSlider"),
            ];
        case "choice":
            return [...field.options.flatMap(optionCalls), ...setters([["Default", field.default]], stringLiteral)];
        case "multiChoice":
            return [
                ...field.options.flatMap(optionCalls),
                ...(field.default.length ? [`.Default(${field.default.map(stringLiteral).join(", ")})`] : []),
                ...setters(
                    [
                        ["MinSelected", field.minSelected],
                        ["MaxSelected", field.maxSelected],
                    ],
                    String,
                ),
                ...flag(field.asList, "AsList"),
            ];
        case "time":
        case "date":
        case "dateTime":
            return setters(
                [
                    ["Default", field.default],
                    ["Min", field.min],
                    ["Max", field.max],
                ],
                RANGE_LITERALS[field.kind],
            );
        case "duration":
            return [
                ...setters(
                    [
                        ["Default", field.default],
                        ["Min", field.min],
                        ["Max", field.max],
                    ],
                    durationLiteral,
                ),
                ...flag(field.allowDays, "AllowDays"),
            ];
    }
}
