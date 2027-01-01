// The one config of the browser, with the model as it is, so that it can be unfinished.
import type { Config } from "../model/types";

const KEY = "config-ui-builder";
const FORMAT = 1;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

const FIELDS = ["text", "integer", "decimal", "bool", "time", "date", "dateTime", "duration"];

// Only what the page needs to not crash. The rest is the business of validateConfig.
function isNode(node: unknown): boolean {
    if (!isObject(node) || typeof node.id !== "string" || typeof node.key !== "string") {
        return false;
    }
    const kind = node.kind as string;
    if (kind === "page" || kind === "group") {
        return isObject(node.title) && Array.isArray(node.children) && node.children.every(isNode);
    }
    if (!isObject(node.label)) {
        return false;
    }
    if (kind === "choice" || kind === "multiChoice") {
        return Array.isArray(node.options) && (kind === "choice" || Array.isArray(node.default));
    }
    return FIELDS.includes(kind);
}

function parse(text: string): Config | undefined {
    try {
        // A config of the library 0.5.0 can have one line as 1, which is now a text without lines.
        const stored: unknown = JSON.parse(text, (key, value) =>
            key === "multiline" && value === 1 ? undefined : value,
        );
        const config = isObject(stored) && stored.format === FORMAT ? stored.config : undefined;
        const valid =
            isObject(config) &&
            typeof config.author === "string" &&
            typeof config.name === "string" &&
            Array.isArray(config.children) &&
            config.children.every(isNode);
        return valid ? (config as unknown as Config) : undefined;
    } catch {
        return undefined;
    }
}

// Unreadable data that could not be copied must not be overwritten.
let locked = false;

export function loadConfig(): { config?: Config; broken?: boolean; unavailable?: boolean } {
    locked = false;
    try {
        const text = localStorage.getItem(KEY);
        if (text === null) {
            return {};
        }
        const config = parse(text);
        if (config) {
            return { config };
        }
        try {
            localStorage.setItem(`${KEY}-broken`, text);
        } catch {
            locked = true;
            return { broken: true, unavailable: true };
        }
        return { broken: true };
    } catch {
        return { unavailable: true };
    }
}

export function storeConfig(config: Config): boolean {
    if (locked) {
        return false;
    }
    try {
        localStorage.setItem(KEY, JSON.stringify({ format: FORMAT, config }));
        return true;
    } catch {
        return false;
    }
}
