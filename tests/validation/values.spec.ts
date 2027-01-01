import { describe, expect, it } from "vitest";
import type { Config } from "../../src/model/types";
import { validateConfig } from "../../src/validation/validateConfig";
import { config, group, page, text } from "./builders";

const codes = (c: Config) => validateConfig(c).map((problem) => problem.code);

describe("texts, fields and versions", () => {
    it.each([
        [{ label: {} }, "TextEnglishMissing"],
        [{ label: { en: "  " } }, "TextEmpty"],
        [{ label: { en: "a", german: "b" } }, "CultureInvalid"],
        [{ label: { en: "a", de_ch: "b", "de-CH": "c" } }, "CultureDuplicate"],
        [{ help: { de: "Hilfe" } }, "TextEnglishMissing"],
        [{ default: "   " }, "TextDefaultEmpty"],
        [{ multiline: 0 }, "MultilineInvalid"],
        [{ multiline: 1 }, "MultilineInvalid"],
        [{ multiline: 1.5 }, "MultilineInvalid"],
        [{ multiline: 2147483648 }, "MultilineInvalid"],
    ])("checks a text field %o", (extra, code) => expect(codes(config([text("a", extra)]))).toEqual([code]));

    it.each([{ default: "" }, { default: undefined }, { multiline: 2 }, { label: { en: "a", de_ch: "b" } }])(
        "accepts %o",
        (extra) => expect(codes(config([text("a", extra)]))).toEqual([]),
    );

    it.each([
        [{ version: "1.0" }, "VersionInvalid"],
        [{ version: "v1.0.0" }, "VersionInvalid"],
        [{ version: "01.0.0" }, "VersionInvalid"],
        [{ requireLibrary: "0.5" }, "RequiredLibraryInvalid"],
        [{ title: { de: "x" } }, "TextEnglishMissing"],
    ])("checks the config %o", (extra, code) => expect(codes(config([text("a")], extra))).toEqual([code]));

    it("accepts SemVer with pre-release and build", () =>
        expect(codes(config([text("a")], { version: "1.0.0-rc.1+build.5", requireLibrary: "" }))).toEqual([]));

    it("checks titles and help of pages and groups", () => {
        const c = config([page("p", [group("g", [text("a")], { help: { en: "" } })], { title: {} })]);
        expect(codes(c)).toEqual(["TextEnglishMissing", "TextEmpty"]);
    });
});
