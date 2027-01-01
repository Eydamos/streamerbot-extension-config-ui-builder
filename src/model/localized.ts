import type { LocalizedText } from "./types";

/** Sets the English text and keeps the other languages. */
export function withEnglish(text: LocalizedText | undefined, english: string): LocalizedText {
    return { ...text, en: english };
}

/** Like withEnglish, but a blank English text removes it. */
export function withOptionalEnglish(text: LocalizedText | undefined, english: string): LocalizedText | undefined {
    const { en: _previous, ...others } = text ?? {};
    const result = english.trim() ? { ...others, en: english } : others;
    return Object.keys(result).length ? result : undefined;
}
