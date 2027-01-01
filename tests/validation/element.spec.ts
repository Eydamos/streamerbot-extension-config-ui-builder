import { describe, expect, it } from "vitest";
import { newConfig } from "../../src/model/edit";
import { validateElement, validateSettings } from "../../src/validation/validateConfig";
import { config, text } from "./builders";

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
