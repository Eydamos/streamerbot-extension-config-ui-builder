import { describe, expect, it } from "vitest";
import { changeType } from "../../src/model/changeType";
import type { FieldKind } from "../../src/model/types";
import { bool, choice, duration, multiChoice, numberField, range, text } from "../validation/builders";

describe("changing the type of a field", () => {
    it("keeps the common properties", () => {
        const source = text("a", { optional: true, help: { en: "h", de: "H" }, default: "x", multiline: 2 });
        const { field, notes } = changeType(source, "integer");
        expect(field).toMatchObject({ id: "a", key: "a", label: { en: "a" }, help: { en: "h", de: "H" } });
        expect(field).toMatchObject({ kind: "integer", optional: true, noSlider: false });
        expect(field).not.toHaveProperty("default", "x");
        expect(notes).toEqual(["Default is removed.", "Lines is removed."]);
    });

    it("leaves a field of the same kind alone", () => {
        const source = text("a", { default: "x" });
        expect(changeType(source, "text")).toEqual({ field: source, notes: [] });
    });

    it("has no optional toggle, and a field from a toggle is required", () => {
        const toToggle = changeType(text("a", { optional: true }), "bool");
        expect(toToggle.field).toMatchObject({ kind: "bool", default: false, asCheckbox: false });
        expect(toToggle.field).not.toHaveProperty("optional");
        expect(toToggle.notes).toEqual(["Optional is removed."]);
        const fromToggle = changeType(bool("a", { default: true }), "text");
        expect(fromToggle.field).toMatchObject({ kind: "text", optional: false });
        expect(fromToggle.notes).toEqual(["Default is removed."]);
    });

    it("keeps the numbers between integer and decimal", () => {
        const source = numberField("a", { default: "2", min: "1", max: "3", step: "1", noSlider: true });
        const { field, notes } = changeType(source, "decimal");
        expect(field).toMatchObject({ default: "2", min: "1", max: "3", step: "1", noSlider: true });
        expect(notes).toEqual([]);
    });

    it("drops values with decimal places for an integer", () => {
        const source = numberField("a", { kind: "decimal", default: "2.0", min: "0.5", max: "3" });
        const { field, notes } = changeType(source, "integer");
        expect(field).toMatchObject({ default: "2", max: "3" });
        expect(field).toHaveProperty("min", undefined);
        expect(notes).toEqual(["Default changes.", "Minimum is removed."]);
    });

    it("turns a choice default into a list and back only with one value", () => {
        expect(changeType(choice("a", { default: "a" }), "multiChoice").field).toMatchObject({
            default: ["a"],
            asList: false,
            options: choice("a").options,
        });
        expect(changeType(multiChoice("a", { default: ["b"] }), "choice").field).toMatchObject({ default: "b" });
        const two = changeType(multiChoice("a", { default: ["a", "b"], minSelected: 1, asList: true }), "choice");
        expect(two.field).toHaveProperty("default", undefined);
        expect(two.notes).toEqual([
            "Default is removed.",
            "Minimum of chosen options is removed.",
            "Show as list is removed.",
        ]);
    });

    it("adds or removes the time of a date", () => {
        const date = range("a", { default: "2027-01-02", min: "2027-01-01" });
        expect(changeType(date, "dateTime").field).toMatchObject({
            default: "2027-01-02T00:00",
            min: "2027-01-01T00:00",
        });
        const moment = range("a", { kind: "dateTime", max: "2027-01-01T10:30" });
        const back = changeType(moment, "date");
        expect(back.field).toMatchObject({ kind: "date", max: "2027-01-01" });
        expect(back.notes).toEqual(["Maximum changes."]);
    });

    it.each(["time", "duration", "choice", "text", "date"] as FieldKind[])("keeps no values for %s", (kind) => {
        const source = numberField("a", { default: "1", min: "0" });
        const { field } = changeType(source, kind);
        expect(field.kind).toBe(kind);
        expect(Object.values(field)).not.toContain("1");
    });

    it("removes the days of a duration", () => {
        expect(changeType(duration("a", { allowDays: true, default: 5 }), "text").notes).toEqual([
            "Default is removed.",
            "Allow days is removed.",
        ]);
    });
});
