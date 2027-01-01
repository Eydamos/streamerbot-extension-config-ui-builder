import type { Config, ConfigNode, LocalizedText } from "./types";

const byCulture = (a: string, b: string) => (a < b ? -1 : 1);

/** One input of a dialog: a text in one language. */
export interface TextRow {
    culture: string;
    value: string;
}

// 'en' first, then the languages of the text and those the config already uses.
export function toRows(text: LocalizedText | undefined, cultures: string[]): TextRow[] {
    const others = [...new Set([...cultures, ...Object.keys(text ?? {})])].filter((culture) => culture !== "en");
    return ["en", ...others.sort(byCulture)].map((culture) => ({ culture, value: text?.[culture] ?? "" }));
}

/** A blank row is not set. Without any row left there is no text. The order is that of the generated code. */
export function fromRows(rows: TextRow[]): LocalizedText | undefined {
    const rank = (row: TextRow) => (row.culture === "en" ? "" : row.culture);
    const set = rows.filter((row) => row.value.trim()).sort((a, b) => byCulture(rank(a), rank(b)));
    return set.length ? Object.fromEntries(set.map((row) => [row.culture, row.value])) : undefined;
}

// Each text of the config, also the unset ones.
function texts(config: Config): (LocalizedText | undefined)[] {
    const of = (node: ConfigNode): (LocalizedText | undefined)[] => {
        if (node.kind === "page") {
            return [node.title, node.subtitle, ...node.children.flatMap(of)];
        }
        if (node.kind === "group") {
            return [node.title, node.help, ...node.children.flatMap(of)];
        }
        const options = node.kind === "choice" || node.kind === "multiChoice" ? node.options : [];
        return [node.label, node.help, ...options.map((option) => option.label)];
    };
    return [config.title, ...config.children.flatMap(of)];
}

/** All languages of the config except 'en'. */
export function usedCultures(config: Config): string[] {
    const all = [...(config.languages ?? []), ...texts(config).flatMap((text) => Object.keys(text ?? {}))];
    return [...new Set(all)].filter((culture) => culture !== "en").sort(byCulture);
}

export function removeCulture(config: Config, culture: string): void {
    config.languages = config.languages?.filter((other) => other !== culture);
    for (const text of texts(config)) {
        delete text?.[culture];
    }
}

// The same order as LocalizedText.Resolve of the library.
export function resolveText(text: LocalizedText | undefined, culture: string): string {
    const entries = Object.entries(text ?? {});
    const language = (code: string) => code.split("-")[0]!.toLowerCase();
    const find = (match: (code: string) => boolean) => entries.find(([code]) => match(code))?.[1];
    return (
        find((code) => code === culture) ??
        find((code) => code === language(culture)) ??
        find((code) => language(code) === language(culture)) ??
        find((code) => code === "en") ??
        entries[0]?.[1] ??
        ""
    );
}
