import { describe, expect, it } from "vitest";
import type { RangeField } from "../../src/model/types";
import { duration, range } from "./builders";
import { codes } from "./codes";

const check = (kind: RangeField["kind"], extra: Partial<RangeField>) => codes(range("a", { kind, ...extra }));

describe("time and date fields", () => {
    it.each([
        ["time", "24:00"],
        ["time", "9:00"],
        ["date", "2027-02-30"],
        ["date", "0000-01-01"],
        ["date", "20270-01-01"],
        ["date", "invalid"],
        ["dateTime", "2027-01-01"],
        ["dateTime", "2027-01-01T24:00"],
        ["dateTime", "2027-13-01T10:00"],
    ] as const)("rejects the %s %j", (kind, value) => {
        expect(check(kind, { default: value })).toEqual(["ValueInvalid:default"]);
    });

    it("accepts the limits", () => {
        expect(check("time", { min: "00:00", max: "23:59" })).toEqual([]);
        expect(check("date", { min: "0001-01-01", max: "9999-12-31", default: "2028-02-29" })).toEqual([]);
        expect(check("dateTime", { min: "2027-01-01T00:00", default: "2027-01-01T00:00" })).toEqual([]);
    });

    it.each([
        ["time", "10:00", "09:00"],
        ["date", "2027-01-02", "2027-01-01"],
        ["dateTime", "2027-01-01T10:00", "2027-01-01T09:59"],
    ] as const)("checks the range of a %s", (kind, later, earlier) => {
        expect(check(kind, { min: later, max: earlier })).toEqual(["RangeInvalid:max"]);
        expect(check(kind, { min: later, default: earlier })).toEqual(["DefaultOutOfRange:default"]);
    });
});

describe("duration fields", () => {
    it("accepts zero and the limit of TimeSpan", () => {
        expect(codes(duration("a", { min: 0, max: 922337203685 }))).toEqual([]);
    });

    it("rejects negative, too large and broken values", () => {
        expect(codes(duration("a", { default: -1 }))).toEqual(["DurationNegative:default"]);
        expect(codes(duration("a", { max: 922337203686 }))).toEqual(["ValueInvalid:max"]);
        expect(codes(duration("a", { min: NaN }))).toEqual(["ValueInvalid:min"]);
        expect(codes(duration("a", { min: 1.5 }))).toEqual(["ValueInvalid:min"]);
    });

    it("checks the range", () => {
        expect(codes(duration("a", { min: 10, max: 5 }))).toEqual(["RangeInvalid:max"]);
        expect(codes(duration("a", { max: 5, default: 6 }))).toEqual(["DefaultOutOfRange:default"]);
    });
});
