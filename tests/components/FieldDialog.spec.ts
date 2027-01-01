import { mount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import FieldDialog from "../../src/components/editor/FieldDialog.vue";
import type { Config, Field } from "../../src/model/types";
import { bool, config, text } from "../validation/builders";
import { button, description, errors, input, isRequired } from "./form";

const open = (field?: Field, value: Config = config([])) =>
    mount(FieldDialog, { props: { config: value, field }, attachTo: document.body });
const saved = (dialog: ReturnType<typeof open>) => dialog.emitted<[Field]>("save")?.[0]?.[0];
const submit = (dialog: ReturnType<typeof open>) => dialog.get("form").trigger("submit");

describe("FieldDialog", () => {
    afterEach(() => {
        document.body.innerHTML = "";
    });

    it("creates a text field without unset properties", async () => {
        const dialog = open();
        await button(dialog, "Text").trigger("click");
        await input(dialog, "Key").setValue("channel");
        await input(dialog, "Label").setValue("Channel");
        await submit(dialog);
        const field = saved(dialog)!;
        expect(field).toMatchObject({ kind: "text", key: "channel", label: { en: "Channel" }, optional: false });
        expect(field.id).toBeTruthy();
        expect(JSON.parse(JSON.stringify(field))).not.toHaveProperty("default");
        expect(field.help).toBeUndefined();
        expect(field).toHaveProperty("multiline", undefined);
    });

    it("saves all properties of a text field", async () => {
        const dialog = open();
        await button(dialog, "Text").trigger("click");
        await input(dialog, "Key").setValue("a");
        await input(dialog, "Label").setValue("A");
        await input(dialog, "Help").setValue("Some help");
        await input(dialog, "Optional").setValue(true);
        await input(dialog, "Lines").setValue("3");
        await input(dialog, "Default").setValue("one\ntwo");
        await submit(dialog);
        expect(saved(dialog)).toMatchObject({
            help: { en: "Some help" },
            optional: true,
            multiline: 3,
            default: "one\ntwo",
        });
    });

    it("drops the line breaks that a cleared Lines input would hide", async () => {
        const field = text("a", { multiline: 3, default: "one\ntwo" });
        const dialog = open(field, config([field]));
        await input(dialog, "Lines").setValue("");
        await submit(dialog);
        expect(saved(dialog)).toMatchObject({ default: "onetwo", multiline: undefined });
    });

    it("uses a text box for the default only with more than one line", async () => {
        const dialog = open();
        await button(dialog, "Text").trigger("click");
        const tag = () => input(dialog, "Default").element.tagName;
        expect(tag()).toBe("INPUT");
        await input(dialog, "Lines").setValue("1");
        expect(tag()).toBe("INPUT");
        await input(dialog, "Lines").setValue("2");
        expect(tag()).toBe("TEXTAREA");
        await input(dialog, "Default").setValue("one\ntwo");
        await input(dialog, "Lines").setValue("1");
        expect(tag()).toBe("INPUT");
        await input(dialog, "Key").setValue("a");
        await input(dialog, "Label").setValue("A");
        await submit(dialog);
        expect(saved(dialog)).toMatchObject({ default: "onetwo", multiline: 1 });
    });

    it("takes the lines as a number from 1 and reports text that is no number", async () => {
        const dialog = open();
        await button(dialog, "Text").trigger("click");
        const lines = input(dialog, "Lines");
        expect(lines.attributes()).toMatchObject({ type: "number", min: "1", step: "1" });
        Object.defineProperty(lines.element, "validity", { value: { badInput: true } });
        await lines.trigger("input");
        await submit(dialog);
        expect(errors(dialog, "Lines")).toContain("whole number");
    });

    it("marks the required inputs and explains each input", async () => {
        const dialog = open();
        expect(document.activeElement?.textContent).toBe("Text");
        await button(dialog, "Text").trigger("click");
        expect(document.activeElement).toBe(input(dialog, "Key").element);
        expect(["Key", "Label", "Help", "Default", "Lines"].map((name) => isRequired(dialog, name))).toEqual([
            true,
            true,
            false,
            false,
            false,
        ]);
        for (const name of ["Key", "Label", "Help", "Optional", "Default", "Lines"]) {
            expect(description(dialog, name), name).not.toBe("");
        }
        expect(description(dialog, "Key")).toContain("lowercase");
    });

    it("explains the inputs of a toggle", async () => {
        const dialog = open();
        await button(dialog, "Toggle").trigger("click");
        for (const name of ["On by default", "Show as checkbox"]) {
            expect(description(dialog, name), name).not.toBe("");
        }
    });

    it("has Save as the primary button before Cancel", async () => {
        const dialog = open();
        await button(dialog, "Text").trigger("click");
        const buttons = dialog.findAll("footer button");
        expect(buttons.map((b) => b.text())).toEqual(["Save", "Cancel"]);
        expect(buttons[0]!.classes()).toContain("primary");
    });

    it("creates a toggle", async () => {
        const dialog = open();
        await button(dialog, "Toggle").trigger("click");
        await input(dialog, "Key").setValue("a");
        await input(dialog, "Label").setValue("A");
        await input(dialog, "On by default").setValue(true);
        await input(dialog, "Show as checkbox").setValue(true);
        await submit(dialog);
        expect(saved(dialog)).toMatchObject({ kind: "bool", default: true, asCheckbox: true });
    });

    it("keeps the id and other languages when editing", async () => {
        const field = text("a", { label: { en: "A", de: "B" }, help: { en: "h", de: "H" } });
        const dialog = open(field, config([field]));
        expect(dialog.findAll("button").map((b) => b.text())).not.toContain("Toggle");
        await input(dialog, "Label").setValue("C");
        await input(dialog, "Help").setValue("new");
        await submit(dialog);
        expect(saved(dialog)).toMatchObject({ id: "a", label: { en: "C", de: "B" }, help: { en: "new", de: "H" } });
    });

    it("removes a cleared help text, but keeps English required next to other languages", async () => {
        const single = text("a", { help: { en: "h" } });
        const dialog = open(single, config([single]));
        await input(dialog, "Help").setValue("  ");
        await submit(dialog);
        expect(saved(dialog)!.help).toBeUndefined();

        const both = text("b", { help: { en: "h", de: "H" } });
        const other = open(both, config([both]));
        await input(other, "Help").setValue("");
        await submit(other);
        expect(saved(other)).toBeUndefined();
        expect(errors(other, "Help")).toContain("needs an English text");
    });

    it("shows the errors and does not save", async () => {
        const dialog = open();
        await button(dialog, "Text").trigger("click");
        await submit(dialog);
        expect(saved(dialog)).toBeUndefined();
        expect(errors(dialog, "Key")).toContain("is invalid");
        expect(errors(dialog, "Label")).toContain("is empty");
    });

    it("does not trim the key and checks the lines", async () => {
        const dialog = open();
        await button(dialog, "Text").trigger("click");
        await input(dialog, "Key").setValue("channel ");
        await input(dialog, "Label").setValue("A");
        await input(dialog, "Lines").setValue("0");
        await submit(dialog);
        expect(saved(dialog)).toBeUndefined();
        expect(errors(dialog, "Key")).toContain("is invalid");
        expect(errors(dialog, "Lines")).toBe("Lines must be a whole number from 1 to 2147483647.");
    });

    it("shows the problems of an existing field at once", () => {
        const field = bool("a", { label: {} });
        expect(errors(open(field, config([field])), "Label")).toContain("needs an English text");
    });

    it("cancels without changing the field", async () => {
        const field = text("a");
        const dialog = open(field, config([field]));
        await input(dialog, "Label").setValue("changed");
        await button(dialog, "Cancel").trigger("click");
        expect(dialog.emitted("close")).toHaveLength(1);
        expect(saved(dialog)).toBeUndefined();
        expect(field.label).toEqual({ en: "a" });
    });
});
