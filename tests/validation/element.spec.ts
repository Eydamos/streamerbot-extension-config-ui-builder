import { describe, expect, it } from "vitest";
import { newConfig } from "../../src/model/edit";
import { validateElement, validateSettings } from "../../src/validation/validateConfig";
import { config, group, page, text } from "./builders";

describe("validation of one element", () => {
    it("reports a duplicate key on the edited field, also when it comes first", () => {
        const c = config([text("a"), text("b")]);
        expect(validateElement(text("b", { id: "a" }), c).map((p) => p.code)).toEqual(["KeyDuplicate"]);
    });

    it("ignores problems of other elements", () => {
        expect(validateElement(text("a"), config([text("B")], { author: "" }))).toEqual([]);
    });

    it("reports the settings without the structure", () => {
        expect(validateSettings(newConfig()).map((p) => p.property)).toEqual(["author", "name"]);
    });

    it("names the multiline range", () => {
        const [problem] = validateElement(text("a", { multiline: 1.5 }), config([]));
        expect(problem!.message).toBe("Lines must be a whole number from 1 to 2147483647.");
    });
});

describe("validation of one page or group", () => {
    const codes = (problems: { code: string }[]) => problems.map((p) => p.code);

    it("accepts an empty page or group, the preview marks it", () => {
        expect(validateElement(page("p", [], { subtitle: { en: "s" } }), config([]))).toEqual([]);
        expect(validateElement(group("g", []), config([]))).toEqual([]);
    });

    it("reports a duplicate key on the edited element, also against its own children", () => {
        const child = text("a");
        expect(codes(validateElement(group("a", [child]), config([])))).toEqual(["KeyDuplicate"]);
        const withSwitch = group("g", [], { switch: { key: "b", defaultOn: false } });
        expect(codes(validateElement(withSwitch, config([page("p", [text("b")])])))).toEqual(["KeyDuplicate"]);
        const field = text("p", { id: "new" });
        expect(codes(validateElement(field, config([page("p", [text("b")])])))).toEqual(["KeyDuplicate"]);
    });

    it("does not count the element itself", () => {
        const g = group("g", [text("a")]);
        expect(validateElement(g, config([page("p", [g])]))).toEqual([]);
    });
});
