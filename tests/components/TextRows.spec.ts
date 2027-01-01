import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import TextRows from "../../src/components/editor/TextRows.vue";
import type { TextRow } from "../../src/model/localized";
import { button, errors, input, isRequired } from "./form";

const two = (): TextRow[] => [
    { culture: "en", value: "Hi" },
    { culture: "de", value: "Hallo" },
];

const open = (rows: TextRow[] = [{ culture: "en", value: "Hi" }], props = {}) =>
    mount(TextRows, {
        props: {
            modelValue: rows,
            "onUpdate:modelValue": () => {},
            label: "Title",
            hint: "Heading.",
            errors: [],
            required: true,
            ...props,
        },
        attachTo: document.body,
    });

describe("TextRows", () => {
    afterEach(() => {
        document.body.innerHTML = "";
    });

    it("has one input per language, and only English is required", () => {
        const wrapper = open(two());
        expect(input(wrapper, "Title").element.value).toBe("Hi");
        expect(input(wrapper, "Title (de)").element.value).toBe("Hallo");
        expect(isRequired(wrapper, "Title")).toBe(true);
        expect(input(wrapper, "Title (de)").attributes("aria-required")).toBeUndefined();
        expect(wrapper.findAll("button").map((b) => b.attributes("aria-label"))).toEqual(["Clear Title (de)"]);
    });

    it("clears a translation, keeps its input and moves the focus into it", async () => {
        const rows = two();
        const wrapper = open(rows);
        await button(wrapper, "Clear Title (de)").trigger("click");
        await flushPromises();
        expect(rows).toEqual([
            { culture: "en", value: "Hi" },
            { culture: "de", value: "" },
        ]);
        expect(document.activeElement).toBe(input(wrapper, "Title (de)").element);
    });

    it("shows the code next to each input of a compact text with more languages", () => {
        const codes = (rows: TextRow[]) =>
            open(rows, { compact: true })
                .findAll(".culture")
                .map((code) => code.text());
        expect(codes(two())).toEqual(["en", "de"]);
        expect(codes([{ culture: "en", value: "Fast" }])).toEqual([]);
    });

    it("shows errors and multiline texts, and names the inputs of a compact one", () => {
        const wrapper = open(undefined, { errors: ["Bad."], multiline: true });
        expect(input(wrapper, "Title").element.tagName).toBe("TEXTAREA");
        expect(errors(wrapper, "Title")).toBe("Bad.");
        const compact = open([{ culture: "en", value: "a" }], { compact: true, describedby: "x" });
        const field = compact.get('[aria-label="Title"]');
        expect(field.attributes("aria-describedby")).toBe("x");
        expect(compact.find("label").exists()).toBe(false);
    });
});
