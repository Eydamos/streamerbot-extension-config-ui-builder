import { describe, expect, it } from "vitest";
import { toDraft, toField } from "../../src/components/editor/draft";
import type { Field } from "../../src/model/types";
import { bool, choice, duration, multiChoice, numberField, option, range, text } from "../validation/builders";

const fields: Field[] = [
    text("a", { default: "x", multiline: 2, help: { en: "h", de: "H" } }),
    bool("a", { default: true, asCheckbox: true }),
    numberField("a", { default: "1", min: "0", max: "5", step: "1", noSlider: true }),
    numberField("a", { kind: "decimal", default: "0.5" }),
    choice("a", { default: "b", options: [option("a"), { value: "b", label: { en: "B", de: "Be" } }] }),
    multiChoice("a", { default: ["a", "b"], minSelected: 1, maxSelected: 2, asList: true, optional: true }),
    range("a", { kind: "time", default: "10:00", min: "09:00", max: "11:00" }),
    range("a", { default: "2027-01-01" }),
    range("a", { kind: "dateTime", max: "2027-01-01T10:00" }),
    duration("a", { default: 90061, min: 0, allowDays: true }),
    duration("a", { default: 90000 }),
];

describe("draft of a field", () => {
    it.each(fields)("gives the same $kind field back", (field) => {
        expect(toField(toDraft(field), field)).toEqual(field);
    });

    it("trims numbers, reads a decimal comma and treats blank as not set", () => {
        const draft = toDraft(numberField("a", { kind: "decimal" }));
        Object.assign(draft, { default: " 1,5 ", min: "  " });
        expect(toField(draft)).toMatchObject({ default: "1.5", min: undefined });
    });

    it("splits a duration into parts, with days only when allowed", () => {
        expect(toDraft(duration("a", { default: 90061, allowDays: true })).durations.default).toEqual({
            d: "1",
            h: "1",
            m: "1",
            s: "1",
        });
        expect(toDraft(duration("a", { default: 90000 })).durations.default).toMatchObject({ d: "", h: "25" });
        expect(toDraft(duration("a")).durations.default).toEqual({ d: "", h: "", m: "", s: "" });
    });

    it("sums the parts of a duration and rejects other text", () => {
        const draft = toDraft(duration("a"));
        draft.durations.default.m = "90";
        draft.durations.min.s = "0";
        draft.durations.max.h = "-1";
        expect(toField(draft)).toMatchObject({ default: 5400, min: 0, max: NaN });
    });

    it("keeps the default on the option when its value changes", () => {
        const draft = toDraft(choice("a", { default: "a" }));
        draft.options[0]!.value = "first";
        expect(toField(draft)).toMatchObject({ default: "first" });
    });

    it("marks a half typed input as invalid", () => {
        const draft = toDraft(range("a"));
        draft.bad.default = true;
        expect(toField(draft)).toMatchObject({ default: "invalid" });
    });
});
