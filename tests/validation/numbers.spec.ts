import { describe, expect, it } from "vitest";
import type { NumberField } from "../../src/model/types";
import { numberField } from "./builders";
import { codes } from "./codes";

const integer = (extra: Partial<NumberField>) => codes(numberField("a", extra));
const decimal = (extra: Partial<NumberField>) => codes(numberField("a", { kind: "decimal", ...extra }));

describe("number fields", () => {
    it("accepts a field without values", () => {
        expect(integer({})).toEqual([]);
    });

    it.each(["1.5", "abc", "", "9223372036854775808", "-9223372036854775809"])("rejects the integer %j", (value) => {
        expect(integer({ default: value })).toEqual(["ValueInvalid:default"]);
    });

    // The library subtracts the minimum from the default in a C# decimal, which throws or rounds beyond its range.
    it.each(["-70000000000000000000000000000", "0.5"])(
        "rejects a default whose distance to the minimum %s is no decimal",
        (min) => {
            const field = { default: "70000000000000000000000000000", min, step: "0.5" };
            expect(decimal(field)).toContain("DefaultOffStepGrid:default");
        },
    );

    it("accepts a large default with a step, when the distance fits", () => {
        expect(decimal({ default: "7000000000000000000000000000.0", min: "0.0", step: "1" })).toEqual([]);
    });

    it("accepts the limits of long", () => {
        expect(integer({ min: "-9223372036854775808", max: "9223372036854775807" })).toEqual([]);
    });

    it.each(["1e3", ".5", "1,5", `0.${"1".repeat(29)}`, "79228162514264337593543950336"])(
        "rejects the decimal %j",
        (value) => {
            expect(decimal({ max: value })).toEqual(["ValueInvalid:max"]);
        },
    );

    it("accepts the limits of decimal", () => {
        expect(decimal({ min: `0.${"1".repeat(28)}`, max: "79228162514264337593543950335" })).toEqual([]);
    });

    it("checks the range, with the limits allowed", () => {
        expect(integer({ min: "2", max: "1" })).toEqual(["RangeInvalid:max"]);
        expect(integer({ min: "1", max: "5", default: "6" })).toEqual(["DefaultOutOfRange:default"]);
        expect(decimal({ min: "0.5", default: "0.25" })).toEqual(["DefaultOutOfRange:default"]);
        expect(integer({ min: "1", max: "5", default: "5" })).toEqual([]);
        expect(integer({ min: "-5", max: "-1", default: "-5" })).toEqual([]);
    });

    it("checks the step", () => {
        expect(integer({ step: "0" })).toEqual(["StepInvalid:step"]);
        expect(integer({ step: "-1" })).toEqual(["StepInvalid:step"]);
        expect(integer({ step: "x" })).toEqual(["ValueInvalid:step"]);
        expect(decimal({ default: "0.25", step: "0.1" })).toEqual(["DefaultOffStepGrid:default"]);
        expect(decimal({ default: "0.3", step: "0.1" })).toEqual([]);
        expect(integer({ default: "7", min: "1", step: "3" })).toEqual([]);
        expect(integer({ default: "6", min: "1", step: "3" })).toEqual(["DefaultOffStepGrid:default"]);
    });
});
