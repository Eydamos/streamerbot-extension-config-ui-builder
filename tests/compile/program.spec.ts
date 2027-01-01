import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { ConfigNode } from "../../src/model/types";
import { validateConfig } from "../../src/validation/validateConfig";
import { REFERENCE_CONFIG } from "../storage/referenceConfig";
import { FLAT_CONFIG } from "./flatConfig";
import { compileProgram } from "./program";

const CONFIGS = [REFERENCE_CONFIG, FLAT_CONFIG];

const kinds = (nodes: ConfigNode[]): string[] =>
    nodes.flatMap((node) => [node.kind, ...("children" in node ? kinds(node.children) : [])]);

describe("the program of the compile test", () => {
    it("has configs without problems that hold every kind", () => {
        expect(CONFIGS.flatMap(validateConfig)).toEqual([]);
        expect([...new Set(CONFIGS.flatMap((config) => kinds(config.children)))].sort()).toEqual(
            [
                "bool",
                "choice",
                "date",
                "dateTime",
                "decimal",
                "duration",
                "group",
                "integer",
                "multiChoice",
                "page",
                "text",
                "time",
            ].sort(),
        );
        expect(FLAT_CONFIG.children.map((node) => node.kind)).not.toContain("page");
    });

    it("builds each config", () => {
        const program = compileProgram(CONFIGS);
        expect(program.match(/\.Build\(\)/g)).toHaveLength(CONFIGS.length);
        expect(program).toContain("ConfigDefinition first = Config1();\n        Config2();");
        // scripts/compile-test.sh asks for the file.
        if (process.env.COMPILE_OUT) {
            writeFileSync(process.env.COMPILE_OUT, program);
        }
    });
});
