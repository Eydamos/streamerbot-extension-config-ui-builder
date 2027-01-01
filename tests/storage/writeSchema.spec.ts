import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { fileName, writeSchema } from "../../src/storage/writeSchema";
import { validateConfig } from "../../src/validation/validateConfig";
import { config, numberField, text } from "../validation/builders";
import { REFERENCE_CONFIG } from "./referenceConfig";

export const REFERENCE = readFileSync("tests/storage/reference-schema.txt", "utf8").trimEnd();

describe("writeSchema", () => {
    it("writes the same text as the library", () => {
        expect(validateConfig(REFERENCE_CONFIG)).toEqual([]);
        expect(writeSchema(REFERENCE_CONFIG)).toBe(REFERENCE);
    });

    it("writes version 1.0.0 and no required library when both are empty", () => {
        const schema = writeSchema(config([text("a")]));
        expect(schema).toContain('"$version":"1.0.0","$author":"anna.example","name":"example","nodes"');
    });

    it("writes zero without a sign, as the library does", () => {
        const number = numberField("n", { kind: "decimal", default: "-0.00", min: "-0" });
        expect(writeSchema(config([number]))).toContain('"default":0.00,"min":0.0}');
    });

    it("names the file after author and config", () => {
        expect(fileName(config([]))).toBe("anna-example.json");
    });
});
