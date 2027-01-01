import { normalizeCulture } from "../model/culture";
import type { Config, ConfigNode, Field, LocalizedText } from "../model/types";
import { checkField } from "./fieldRules";

export interface Problem {
    code: string;
    nodeId?: string;
    property?: string;
    message: string;
}

export const MAX_KEY_LENGTH = 64;
const MAX_PAGE_DEPTH = 2;

// The title is what the preview shows. The key stands in when there is none.
const named = (node: { key: string; title: LocalizedText }) => `'${node.title.en?.trim() || node.key}'`;
// The pattern of semver.org.
const SEMVER =
    /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(-((0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(\.(0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(\+[0-9a-zA-Z-]+(\.[0-9a-zA-Z-]+)*)?$/;

export function validateConfig(config: Config): Problem[] {
    const problems: Problem[] = [];
    const keys = new Set<string>();
    const report = (code: string, message: string, property?: string, nodeId?: string) =>
        problems.push({ code, message, property, nodeId });

    function checkName(value: string, invalidCode: string, what: string, property: string, nodeId?: string) {
        if (!/^[a-z][a-z0-9_]*$/.test(value)) {
            report(
                invalidCode,
                `The ${what} '${value}' is invalid. It must start with a lowercase letter and contain only lowercase ` +
                    "letters, digits and underscores.",
                property,
                nodeId,
            );
        } else if (value.length > MAX_KEY_LENGTH) {
            report(
                "IdentifierTooLong",
                `The ${what} '${value}' is longer than ${MAX_KEY_LENGTH} characters.`,
                property,
                nodeId,
            );
        }
    }

    // Keys of pages, groups, fields and group switches share one namespace.
    function checkKey(key: string, property: string, nodeId: string) {
        checkName(key, "KeyInvalid", "key", property, nodeId);
        if (keys.has(key)) {
            report(
                "KeyDuplicate",
                `The key '${key}' is used more than once. Keys of pages, groups, fields and switches must be unique.`,
                property,
                nodeId,
            );
        }
        keys.add(key);
    }

    function checkText(text: LocalizedText | undefined, what: string, property: string, nodeId?: string) {
        if (!text) {
            return;
        }
        const entries = Object.entries(text);
        const cultures = entries.map(([culture]) => normalizeCulture(culture));
        entries.forEach(([culture], index) => {
            if (cultures[index] === undefined) {
                report(
                    "CultureInvalid",
                    `The language '${culture}' of the ${what} is not valid. Use a language such as 'de' or a language ` +
                        "with a region such as 'de-CH'.",
                    property,
                    nodeId,
                );
            }
        });
        const known = cultures.filter((culture) => culture !== undefined);
        if (new Set(known).size < known.length) {
            report("CultureDuplicate", `The ${what} has more than one text for the same language.`, property, nodeId);
        }
        if (!known.includes("en")) {
            report("TextEnglishMissing", `The ${what} needs an English text.`, property, nodeId);
        }
        entries.forEach(([culture, value]) => {
            if (!value.trim()) {
                report("TextEmpty", `The ${what} is empty for the language '${culture}'.`, property, nodeId);
            }
        });
    }

    function checkVersion(version: string | undefined, code: string, what: string, property: string) {
        if (version && !SEMVER.test(version)) {
            report(code, `The ${what} '${version}' is not a valid semantic version such as 1.2.0.`, property);
        }
    }

    function checkNode(node: ConfigNode, depth: number) {
        checkKey(node.key, "key", node.id);
        if (node.kind === "page") {
            checkText(node.title, "title", "title", node.id);
            checkText(node.subtitle, "subtitle", "subtitle", node.id);
            if (depth > MAX_PAGE_DEPTH) {
                report(
                    "PageDepthExceeded",
                    `Pages can be nested only ${MAX_PAGE_DEPTH} levels deep.`,
                    undefined,
                    node.id,
                );
            }
            if (node.subtitle && depth < MAX_PAGE_DEPTH) {
                report(
                    "SubtitleNotAllowed",
                    "Only a page inside another page can have a subtitle.",
                    "subtitle",
                    node.id,
                );
            }
            if (node.children.length === 0) {
                report("PageEmpty", `The page ${named(node)} has no fields, groups or pages.`, undefined, node.id);
            } else if (isMixed(node.children)) {
                report(
                    "PageMixedContent",
                    "The page holds pages and also fields or groups. A page holds either pages or fields and groups.",
                    undefined,
                    node.id,
                );
            }
            node.children.forEach((child) => checkNode(child, depth + 1));
        } else if (node.kind === "group") {
            checkText(node.title, "title", "title", node.id);
            checkText(node.help, "help text", "help", node.id);
            if (node.switch) {
                checkKey(node.switch.key, "switch.key", node.id);
            }
            if (node.children.length === 0) {
                report("GroupEmpty", `The group ${named(node)} has no fields.`, undefined, node.id);
            }
            node.children.forEach((child) => checkNode(child, depth + 1));
        } else {
            checkField(
                node,
                (code, message, property) => report(code, message, property, node.id),
                (text, what, property) => checkText(text, what, property, node.id),
            );
        }
    }

    checkName(config.author, "AuthorInvalid", "author name", "author");
    checkName(config.name, "NameInvalid", "config name", "name");
    if (/_(schema|backup)$/.test(config.name)) {
        report(
            "NameReservedSuffix",
            `The config name '${config.name}' must not end with '_schema' or '_backup', ` +
                "the library uses these names for stored data.",
            "name",
        );
    }
    checkText(config.title, "title of the config", "title");
    checkVersion(config.version, "VersionInvalid", "version", "version");
    checkVersion(config.requireLibrary, "RequiredLibraryInvalid", "required library version", "requireLibrary");
    if (config.children.length === 0) {
        report("ConfigEmpty", "The config has no fields, groups or pages.");
    } else if (isMixed(config.children)) {
        report(
            "RootMixedContent",
            "The config has pages next to fields or groups. Put everything on pages, or use no pages at all.",
        );
    }
    config.children.forEach((child) => checkNode(child, 1));
    return problems;
}

// These depend on the place in the tree. The dialog cannot change that, so the preview marks them.
const STRUCTURE = new Set(["PageEmpty", "GroupEmpty", "PageMixedContent", "PageDepthExceeded", "SubtitleNotAllowed"]);

// The element goes to the end, so that a duplicate key is reported on it and not on another node.
export function validateElement(node: ConfigNode, config: Config): Problem[] {
    const without = (nodes: ConfigNode[]): ConfigNode[] =>
        nodes
            .filter((other) => other.id !== node.id)
            .map((other) =>
                "children" in other ? ({ ...other, children: without(other.children) } as ConfigNode) : other,
            );
    const own: ConfigNode[] = "children" in node ? [...node.children, { ...node, children: [] }] : [node];
    return validateConfig({ ...config, children: [...without(config.children), ...own] }).filter(
        (problem) => problem.nodeId === node.id && !STRUCTURE.has(problem.code),
    );
}

export function validateSettings(config: Config): Problem[] {
    return validateConfig(config).filter((problem) => !problem.nodeId && problem.property);
}

function isMixed(children: ConfigNode[]): boolean {
    return children.some((child) => child.kind === "page") && children.some((child) => child.kind !== "page");
}
