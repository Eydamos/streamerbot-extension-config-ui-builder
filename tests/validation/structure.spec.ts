import { describe, expect, it } from "vitest";
import type { Config } from "../../src/model/types";
import { validateConfig } from "../../src/validation/validateConfig";
import { bool, config, group, page, text } from "./builders";

const codes = (c: Config) => validateConfig(c).map((problem) => problem.code);
const long = "a".repeat(64);

describe("names and structure", () => {
    it("accepts a minimal config", () => expect(codes(config([text("a")]))).toEqual([]));

    it.each([
        [{ author: "Anna" }, "AuthorInvalid"],
        [{ author: "" }, "AuthorInvalid"],
        [{ name: "1a" }, "NameInvalid"],
        [{ name: "x_schema" }, "NameReservedSuffix"],
        [{ name: "x_backup" }, "NameReservedSuffix"],
        [{ name: long + "a" }, "IdentifierTooLong"],
    ])("checks the names %o", (extra, code) => expect(codes(config([text("a")], extra))).toEqual([code]));

    it("allows 64 characters", () => expect(codes(config([text(long)], { name: long }))).toEqual([]));

    it.each([
        [[], "ConfigEmpty"],
        [[text("A")], "KeyInvalid"],
        [[text("a"), bool("a")], "KeyDuplicate"],
        [[group("g", [text("a")], { switch: { key: "a", defaultOn: false } })], "KeyDuplicate"],
        [[group("g", [text("a")], { switch: { key: "A", defaultOn: false } })], "KeyInvalid"],
        [[page("p", [text("a")]), text("b")], "RootMixedContent"],
        [[page("p", [])], "PageEmpty"],
        [[page("p", [page("s", [text("a")]), text("b")])], "PageMixedContent"],
        [[page("p", [page("s", [page("t", [text("a")])])])], "PageDepthExceeded"],
        [[page("p", [text("a")], { subtitle: { en: "x" } })], "SubtitleNotAllowed"],
        [[group("g", [])], "GroupEmpty"],
    ])("checks the structure %#", (children, code) => expect(codes(config(children))).toEqual([code]));

    it("says which page or group is empty, by its title or else its key", () => {
        const empty = [page("efes", [], { title: { en: "Efes" } }), page("q", [], { title: {} })];
        const messages = validateConfig(config(empty)).map((problem) => problem.message);
        expect(messages).toContain("The page 'Efes' has no fields, groups or pages.");
        expect(messages).toContain("The page 'q' has no fields, groups or pages.");
        expect(validateConfig(config([group("g", [])]))[0]!.message).toBe("The group 'g' has no fields.");
    });

    it("names the node and the property", () => {
        const [problem] = validateConfig(config([text("a"), bool("a", { id: "second" })]));
        expect(problem).toMatchObject({ nodeId: "second", property: "key" });
    });
});
