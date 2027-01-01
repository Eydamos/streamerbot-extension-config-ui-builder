import { afterEach, describe, expect, it, vi } from "vitest";
import { loadConfig, storeConfig } from "../../src/storage/browserStore";
import { EXAMPLE_CONFIG } from "../codegen/exampleConfig";
import { stubStorage } from "./stubStorage";

const KEY = "config-ui-builder";

describe("browserStore", () => {
    it("loads one line of a stored config as a text without lines", () => {
        const text = { id: "t", kind: "text", key: "a", label: { en: "A" }, multiline: 1 };
        const more = { ...text, id: "u", key: "b", multiline: 2 };
        const config = { author: "anna", name: "example", children: [text, more] };
        localStorage.setItem("config-ui-builder", JSON.stringify({ format: 1, config }));
        const [one, two] = loadConfig().config!.children;
        expect(one).not.toHaveProperty("multiline");
        expect(two).toHaveProperty("multiline", 2);
        localStorage.clear();
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        localStorage.clear();
    });

    it("has nothing at first, and gives back what was stored", () => {
        expect(loadConfig()).toEqual({});
        const config = { ...EXAMPLE_CONFIG, languages: ["fr"] };
        expect(storeConfig(config)).toBe(true);
        expect(loadConfig()).toEqual({ config });
    });

    it.each([
        "{",
        "null",
        '{"format":2,"config":{"author":"","name":"","children":[]}}',
        '{"format":1,"config":{"author":"","name":""}}',
        '{"format":1,"config":{"author":"","name":"","children":[{"kind":"colour"}]}}',
        '{"format":1,"config":{"author":"","name":"","children":[{"kind":"page","id":"p","key":"p","title":{}}]}}',
        '{"format":1,"config":{"author":"","name":"","children":[{"kind":"choice","id":"c","key":"c","label":{}}]}}',
        '{"format":1,"config":{"author":"","name":"","children":[{"kind":"text","id":"t","key":"t"}]}}',
    ])("keeps a copy of unreadable data: %s", (stored) => {
        localStorage.setItem(KEY, stored);
        expect(loadConfig()).toEqual({ broken: true });
        expect(localStorage.getItem(`${KEY}-broken`)).toBe(stored);
    });

    it("reports a browser that gives no storage", () => {
        stubStorage({
            getItem: () => {
                throw new Error("denied");
            },
        });
        expect(loadConfig()).toEqual({ unavailable: true });
    });

    it("does not overwrite unreadable data when the copy fails", () => {
        stubStorage({
            getItem: () => "{",
            setItem: () => {
                throw new Error("full");
            },
        });
        expect(loadConfig()).toEqual({ broken: true, unavailable: true });
        expect(storeConfig(EXAMPLE_CONFIG)).toBe(false);
    });
});
