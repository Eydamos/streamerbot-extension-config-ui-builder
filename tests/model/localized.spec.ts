import { describe, expect, it } from "vitest";
import { fromRows, removeCulture, resolveText, toRows, usedCultures } from "../../src/model/localized";
import { choice, config, group, option, page, text } from "../validation/builders";

describe("text rows", () => {
    it("puts en first, then the other languages of the text and of the config", () => {
        expect(toRows({ fr: "c", en: "a" }, ["de", "fr"])).toEqual([
            { culture: "en", value: "a" },
            { culture: "de", value: "" },
            { culture: "fr", value: "c" },
        ]);
        expect(toRows(undefined, [])).toEqual([{ culture: "en", value: "" }]);
    });

    it("drops blank rows, also a blank en, so that the check reports it", () => {
        const rows = [
            { culture: "en", value: " " },
            { culture: "de", value: "b" },
            { culture: "fr", value: "" },
        ];
        expect(fromRows(rows)).toEqual({ de: "b" });
        expect(fromRows([{ culture: "en", value: "" }])).toBeUndefined();
    });

    it("keeps the order of the code, which the fallback to another region depends on", () => {
        const rows = ["en", "de-DE", "de-AT"].map((culture) => ({ culture, value: culture }));
        expect(Object.keys(fromRows(rows)!)).toEqual(["en", "de-AT", "de-DE"]);
        expect(resolveText(fromRows(rows), "de")).toBe("de-AT");
    });

    it("lists each language of all texts once, without en", () => {
        const all = config(
            [
                page("p", [group("g", [choice("c", { options: [option("o", "O")] })])], {
                    subtitle: { en: "s", "de-CH": "s" },
                }),
                text("t", { label: { en: "t", de: "t" }, help: { en: "h", fr: "h" } }),
            ],
            { title: { en: "c", it: "c", de: "c" } },
        );
        expect(usedCultures(all)).toEqual(["de", "de-CH", "fr", "it"]);
    });

    it("keeps an added language without texts, and removes a language from every text", () => {
        const both = { en: "a", de: "b" };
        const value = config(
            [
                page("p", [group("g", [choice("c", { label: both, options: [{ value: "o", label: both }] })])], {
                    title: both,
                }),
            ],
            { title: both, languages: ["fr", "de"] },
        );
        expect(usedCultures(value)).toEqual(["de", "fr"]);
        removeCulture(value, "de");
        expect(usedCultures(value)).toEqual(["fr"]);
        expect(JSON.stringify(value)).not.toContain('"de"');
    });

    it.each([
        ["de-CH", "Grüessli"],
        ["de-AT", "Hallo"],
        ["fr", "Salut"],
        ["it", "Hi"],
        ["en", "Hi"],
    ])("falls back like the library for %s", (culture, expected) => {
        const value = { en: "Hi", de: "Hallo", "de-CH": "Grüessli", "fr-CA": "Salut" };
        expect(resolveText(value, culture)).toBe(expected);
    });

    it("is empty without a text", () => {
        expect(resolveText(undefined, "de")).toBe("");
    });
});
