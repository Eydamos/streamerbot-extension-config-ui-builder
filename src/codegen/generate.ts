import { normalizeCulture } from "../model/culture";
import type { Config, ConfigNode, LocalizedText } from "../model/types";
import { stringLiteral } from "./literal";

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

// 'en' first without a language, then the other languages in alphabetical order.
function textCalls(method: string, text: LocalizedText | undefined): string[] {
    return Object.entries(text ?? {})
        .map(([culture, value]) => [normalizeCulture(culture)!, value] as const)
        .sort(([a], [b]) => (a === "en" ? -1 : b === "en" ? 1 : a < b ? -1 : 1))
        .map(([culture, value]) => {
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
        case "text": {
            const calls = [...textCalls("Label", node.label), ...textCalls("Help", node.help)];
            if (node.optional) {
                calls.push(".Optional()");
            }
            const value = node.default?.trim();
            if (value) {
                calls.push(`.Default(${stringLiteral(value)})`);
            }
            if (node.multiline !== undefined) {
                calls.push(`.Multiline(${node.multiline})`);
            }
            return lambdaCalls("Text", node.key, "f", calls);
        }
        case "bool": {
            const calls = [...textCalls("Label", node.label), ...textCalls("Help", node.help)];
            if (node.default) {
                calls.push(".Default(true)");
            }
            if (node.asCheckbox) {
                calls.push(".AsCheckbox()");
            }
            return lambdaCalls("Bool", node.key, "f", calls);
        }
    }
}
