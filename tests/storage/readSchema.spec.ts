import { describe, expect, it } from "vitest";
import { readSchema } from "../../src/storage/readSchema";
import { writeSchema } from "../../src/storage/writeSchema";
import { validateConfig } from "../../src/validation/validateConfig";
import { REFERENCE } from "./writeSchema.spec";

const schema = (nodes: unknown[], extra: object = {}) =>
    JSON.stringify({ $format: "1.0.0", $version: "1.0.0", $author: "anna.x", name: "x", nodes, ...extra });
const field = (type: string, extra: object = {}) => ({ key: "a", type, label: { en: "A" }, ...extra });
const page = (children: unknown[]) => ({ key: "p", type: "page", title: { en: "P" }, children });
const group = (children: unknown[], extra: object = {}) => ({
    key: "g",
    type: "group",
    title: { en: "G" },
    children,
    ...extra,
});

function read(text: string) {
    const result = readSchema(text);
    if ("error" in result) {
        throw new Error(result.error);
    }
    return result.config;
}

const error = (text: string) => (readSchema(text) as { error: string }).error;

describe("readSchema", () => {
    // The library 0.5.0 stored one line as "lines": 1. Since 0.5.1 a single line has no "lines".
    it("reads one line as a text without lines", () => {
        const result = readSchema(schema([field("text", { lines: 1 })]));
        expect("config" in result && result.config.children[0]).not.toHaveProperty("multiline");
    });

    it("gives a config that writes the same text again, without rounding a number", () => {
        const config = read(REFERENCE);
        expect(validateConfig(config)).toEqual([]);
        expect(writeSchema(config)).toBe(REFERENCE);
    });

    it("gives new ids and normalizes language codes", () => {
        const config = read(schema([field("text", { label: { en: "A", de_ch: "B" } })]));
        const [node] = config.children;
        expect(node!.id).toMatch(/^[0-9a-f-]{36}$/);
        expect(node).toMatchObject({ kind: "text", label: { en: "A", "de-CH": "B" }, optional: false });
    });

    it("keeps both texts when two codes mean the same language", () => {
        const config = read(schema([field("text", { label: { de_ch: "A", "de-CH": "B" } })]));
        expect(Object.keys((config.children[0] as { label: object }).label)).toHaveLength(2);
    });

    it("does not take braces and quotes inside a text for structure", () => {
        const label = { en: 'a "}{" : , \\', de: "en" };
        expect(read(schema([field("bool", { label })])).children).toMatchObject([{ label }]);
    });

    it("keeps a language code that a JavaScript object would swallow, and reports it", () => {
        const config = read(schema([field("bool")]).replace('"en":"A"', '"en":"A","__proto__":"B"'));
        expect(validateConfig(config).map((problem) => problem.code)).toContain("CultureInvalid");
    });

    it("loads a config that breaks a rule", () => {
        expect(read(schema([page([])])).children).toHaveLength(1);
    });

    it.each([
        ["{", "The file is not JSON."],
        ["[]", "schema: must be an object."],
        [schema([], { $format: "2.0.0" }), "$format: only format 1 can be read."],
        [schema([], { $format: 1 }), "$format: must be a text."],
        [schema([], { $format: "1.0.0x" }), "$format: only format 1 can be read."],
        [schema([], { $author: "anna" }), "$author: must be the author name and the config name, such as 'anna.x'."],
        [schema([], { extra: 1 }), "extra: unknown property."],
        [schema([], { name: undefined }), "name: is missing."],
        [schema([], { nodes: {} }), "nodes: must be a list."],
        [schema([1]), "nodes[0]: must be an object."],
        [schema([]).replace('"name":"x"', '"name":"y","name":"x"'), "The file has the property 'name' twice."],
        [
            schema([field("bool")]).replace('"en":"A"', '"en":"B","\\u0065n":"A"'),
            "The file has the property 'en' twice.",
        ],
        [schema([], { $version: "" }), "$version: must not be empty."],
        [schema([], { requiredLibrary: "" }), "requiredLibrary: must not be empty."],
        [schema([field("text", { default: "" })]), "nodes[0].default: must not be empty."],
        [
            schema([field("decimal", { max: 0 })]).replace('"max":0', '"max":9223372036854775808'),
            "nodes[0].max: a number this large needs a decimal point.",
        ],
        [schema([field("colour")]), "nodes[0].type: unknown type 'colour'."],
        [schema([field("text", { lines: "3" })]), "nodes[0].lines: must be a whole number."],
        [schema([field("text", { lines: 1.5 })]), "nodes[0].lines: must be a whole number."],
        [schema([field("text", { lines: 3000000000 })]), "nodes[0].lines: must be a whole number."],
        [schema([field("text", { required: "no" })]), "nodes[0].required: must be true or false."],
        [schema([field("bool", { required: true })]), "nodes[0].required: unknown property."],
        [schema([field("text", { label: "A" })]), "nodes[0].label: must be an object."],
        [schema([field("text", { label: { en: 1 } })]), "nodes[0].label.en: must be a text."],
        [schema([field("integer", { default: 1.5 })]), "nodes[0].default: must be a whole number."],
        [schema([field("integer", { default: "1" })]), "nodes[0].default: must be a whole number."],
        [schema([field("decimal", { min: "1" })]), "nodes[0].min: must be a number without exponent."],
        [schema([field("choice", {})]), "nodes[0].options: is missing."],
        [schema([field("choice", { options: [{ value: "a" }] })]), "nodes[0].options[0].label: is missing."],
        [
            schema([field("multichoice", { options: [], default: [] })]),
            "nodes[0].default: the builder has no empty default.",
        ],
        [schema([field("multichoice", { options: [], default: [1] })]), "nodes[0].default[0]: must be a text."],
        [schema([field("time", { default: "18:30" })]), "nodes[0].default: must be a time such as 18:30:00."],
        [schema([field("time", { min: "18:30:15" })]), "nodes[0].min: the builder has no seconds."],
        [schema([field("date", { max: "2027-02-30" })]), "nodes[0].max: must be a date such as 2026-12-24."],
        [
            schema([field("datetime", { default: "2027-01-01 10:00:00" })]),
            "nodes[0].default: must be a date and time such as 2026-12-24T18:30:00.",
        ],
        [
            schema([field("datetime", { default: "2027-01-01T10:00:01" })]),
            "nodes[0].default: the builder has no seconds.",
        ],
        [
            schema([field("duration", { default: "0.01:00:00" })]),
            "nodes[0].default: must be a duration such as 01:30:00.",
        ],
        [schema([group([group([])])]), "nodes[0].children[0].type: a group can only contain fields."],
        [schema([group([page([])])]), "nodes[0].children[0].type: a group can only contain fields."],
        [schema([group([], { switch: {} })]), "nodes[0].switch.key: is missing."],
    ])("rejects %s", (text, message) => {
        expect(error(text)).toBe(message);
    });
});
