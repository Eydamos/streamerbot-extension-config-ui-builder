import { describe, expect, it } from "vitest";
import { choice, multiChoice, option } from "./builders";
import { codes } from "./codes";

const three = [option("a"), option("b"), option("c")];

describe("choice fields", () => {
    it("accepts options and a default that is one of them", () => {
        expect(codes(choice("a", { default: "b" }))).toEqual([]);
    });

    it("needs options", () => {
        expect(codes(choice("a", { options: [] }))).toEqual(["OptionsMissing:options"]);
    });

    it.each(["", " a", "a ", "\u0085a"])("rejects the value %j", (value) => {
        expect(codes(choice("a", { options: [option(value, "A")] }))).toEqual(["OptionValueInvalid:options.0.value"]);
    });

    it("reports a used value once, and a label problem at its option", () => {
        const options = [option("a"), option("a"), option("a")];
        expect(codes(choice("a", { options }))).toEqual(["OptionValueDuplicate:options.1.value"]);
        expect(codes(choice("a", { options: [option("a"), option("b", " ")] }))).toEqual(["TextEmpty:options.1.label"]);
    });

    it("rejects a default that is no option", () => {
        expect(codes(choice("a", { default: "x" }))).toEqual(["DefaultNotAnOption:default"]);
    });
});

describe("multi choice fields", () => {
    const check = (extra: Parameters<typeof multiChoice>[1]) => codes(multiChoice("a", { options: three, ...extra }));

    it("accepts no default and a default inside the limits", () => {
        expect(check({ minSelected: 2, maxSelected: 3 })).toEqual([]);
        expect(check({ minSelected: 1, maxSelected: 2, default: ["a", "b"] })).toEqual([]);
        expect(check({ optional: true, minSelected: 0 })).toEqual([]);
    });

    it("checks the limits", () => {
        expect(check({ minSelected: -1 })).toEqual(["SelectionRangeInvalid:minSelected"]);
        expect(check({ maxSelected: 1.5 })).toEqual(["SelectionRangeInvalid:maxSelected"]);
        expect(check({ maxSelected: 4 })).toEqual(["SelectionRangeInvalid:maxSelected"]);
        expect(check({ minSelected: 3, maxSelected: 2 })).toEqual(["SelectionRangeInvalid:maxSelected"]);
        expect(check({ minSelected: 0 })).toEqual(["SelectionMinZeroOnRequired:minSelected"]);
    });

    it("checks the default", () => {
        expect(check({ default: ["x"] })).toEqual(["DefaultNotAnOption:default"]);
        expect(check({ default: ["a", "a"] })).toEqual(["SelectionDefaultDuplicate:default"]);
        expect(check({ default: ["a"], minSelected: 2 })).toEqual(["SelectionDefaultOutOfRange:default"]);
        expect(check({ default: ["a", "b"], maxSelected: 1 })).toEqual(["SelectionDefaultOutOfRange:default"]);
    });
});
