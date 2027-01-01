// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LIBRARY_VERSION } from "../src/model/library";

describe("README", () => {
    it("names the library version that the page supports", () => {
        const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
        expect(readme).toContain(`v${LIBRARY_VERSION}`);
    });
});
