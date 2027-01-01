import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import ImportDialog from "../../src/components/ImportDialog.vue";
import { button, errors, input } from "./form";

const LABEL = "Schema";

describe("ImportDialog", () => {
    const open = (error?: string) => mount(ImportDialog, { props: { error }, attachTo: document.body });
    type Dialog = ReturnType<typeof open>;
    const submit = (dialog: Dialog) => dialog.get("form").trigger("submit");

    afterEach(() => {
        document.body.innerHTML = "";
    });

    it("gives the pasted text without the space and the byte order mark around it", async () => {
        const dialog = open();
        expect(document.activeElement).toBe(input(dialog, LABEL).element);
        await input(dialog, LABEL).setValue('\uFEFF\n  {"a": 1}  \n');
        await submit(dialog);
        expect(dialog.emitted("text")).toEqual([['{"a": 1}']]);
    });

    it("asks for a text or a file when the field is empty", async () => {
        const dialog = open();
        await input(dialog, LABEL).setValue("  \n");
        await submit(dialog);
        expect(dialog.emitted("text")).toBeUndefined();
        expect(errors(dialog, LABEL)).toBe("Paste the schema or choose a file.");
        await input(dialog, LABEL).setValue("{}");
        await submit(dialog);
        expect(errors(dialog, LABEL)).toBe("");
    });

    async function choose(dialog: Dialog, content = "{}") {
        const file = input(dialog, "File");
        Object.defineProperty(file.element, "files", { value: [new File([content], "a.json")], configurable: true });
        await file.trigger("change");
    }

    it("reads a chosen file only on Import, and prefers it to the text", async () => {
        const dialog = open();
        await input(dialog, LABEL).setValue("pasted");
        await choose(dialog, " {} ");
        await flushPromises();
        expect(dialog.emitted("text")).toBeUndefined();
        await submit(dialog);
        await flushPromises();
        expect(dialog.emitted("text")).toEqual([["{}"]]);
    });

    it("takes the text again after the file is removed", async () => {
        const dialog = open();
        await input(dialog, LABEL).setValue("pasted");
        await choose(dialog);
        await button(dialog, "Remove the file").trigger("click");
        expect(document.activeElement).toBe(input(dialog, "File").element);
        await submit(dialog);
        expect(dialog.emitted("text")).toEqual([["pasted"]]);
    });

    it("says at the file field when the file cannot be read", async () => {
        const dialog = open();
        await choose(dialog);
        vi.spyOn(File.prototype, "text").mockRejectedValueOnce(new Error("gone"));
        await submit(dialog);
        await flushPromises();
        expect(errors(dialog, "File")).toBe("This file cannot be imported. It could not be read.");
        expect(dialog.emitted("text")).toBeUndefined();
    });

    it("shows the error of the import at the field that gave the text", async () => {
        const dialog = open();
        await choose(dialog);
        await submit(dialog);
        await flushPromises();
        await dialog.setProps({ error: "Broken." });
        expect(errors(dialog, "File")).toBe("Broken.");
        expect(errors(dialog, LABEL)).toBe("");
    });

    it("shows the error of the import at the field and keeps the text", async () => {
        const dialog = open();
        await input(dialog, LABEL).setValue("{");
        await dialog.setProps({ error: "This cannot be imported. The file is not JSON." });
        expect(errors(dialog, LABEL)).toBe("This cannot be imported. The file is not JSON.");
        expect(input(dialog, LABEL).element.value).toBe("{");
    });

    it("offers the file first, then or, then the text box", () => {
        const form = open().get("form").element;
        const parts = [...form.querySelectorAll("input, .or, textarea")].map((part) => part.tagName);
        expect(parts).toEqual(["INPUT", "SPAN", "TEXTAREA"]);
    });

    it("closes with Cancel", async () => {
        const dialog = open();
        await button(dialog, "Cancel").trigger("click");
        expect(dialog.emitted("close")).toHaveLength(1);
    });
});
