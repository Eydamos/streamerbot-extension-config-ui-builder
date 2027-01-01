/** Normalizes a language code such as 'de_ch' to 'de-CH', like CultureKey of the library. */
export function normalizeCulture(code: string): string | undefined {
    const match = /^([a-z]{2,3})(?:[-_]([a-z]{2}|\d{3}))?$/i.exec(code);
    if (!match) {
        return undefined;
    }
    const [, language, region] = match;
    return language!.toLowerCase() + (region ? `-${region.toUpperCase()}` : "");
}
