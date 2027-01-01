import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import FieldDialog from "../../src/components/editor/FieldDialog.vue";
import type { Field } from "../../src/model/types";
import { choice, config, duration, multiChoice, numberField, option, range, text } from "../validation/builders";
import { choose, button, description, errors, input } from "./form";

const open = (field?: Field) =>
    mount(FieldDialog, { props: { config: config(field ? [field] : []), field }, attachTo: document.body });
type Dialog = ReturnType<typeof open>;
const saved = (dialog: Dialog) => dialog.emitted<[Field]>("save")?.[0]?.[0];
const submit = (dialog: Dialog) => dialog.get("form").trigger("submit");
const named = (dialog: Dialog, name: string) => dialog.get<HTMLInputElement>(`[aria-label="${name}"]`);
const notes = (dialog: Dialog) => dialog.findAll(".notes li").map((note) => note.text());

async function add(kind: string) {
    const dialog = open();
    await choose(dialog, kind);
    await input(dialog, "Key").setValue("a");
    await input(dialog, "Label").setValue("A");
    return dialog;
}

describe("FieldDialog for the other types", () => {
    // Chrome sends no input event while the value of a half typed date stays empty.
    const halfTyped = (element: HTMLInputElement, bad: boolean) =>
        Object.defineProperty(element, "validity", { value: { badInput: bad }, configurable: true });

    afterEach(() => {
        document.body.innerHTML = "";
    });

    const options = (dialog: Dialog) => dialog.findAll("select option").map((option) => option.text());
    const allowing = (allowed: { fields: boolean; group: boolean; page: boolean }) =>
        mount(FieldDialog, { props: { config: config([]), allowed }, attachTo: document.body });

    it("asks first for a page or a field when both fit", async () => {
        const dialog = open();
        expect(dialog.findAll(".choices button").map((b) => b.text())).toEqual(["Page", "Field"]);
        expect(dialog.find("form").exists()).toBe(false);
        await button(dialog, "Page").trigger("click");
        expect(dialog.emitted("container")).toEqual([["page"]]);
    });

    it("shows only the type list until a type is chosen", async () => {
        const dialog = open();
        await button(dialog, "Field").trigger("click");
        expect(options(dialog)).toEqual([
            "Choose a type",
            "Text",
            "Integer",
            "Decimal",
            "Toggle",
            "Choice",
            "Multi choice",
            "Time",
            "Date",
            "Date and time",
            "Duration",
            "Group",
        ]);
        expect(dialog.findAll("input")).toHaveLength(0);
        await submit(dialog);
        expect(dialog.emitted("save")).toBeUndefined();
        await choose(dialog, "Group");
        expect(dialog.emitted("container")).toEqual([["group"]]);
    });

    it("shows the type list at once where no page fits, without Group inside a group", () => {
        expect(options(allowing({ fields: true, group: true, page: false }))).toContain("Group");
        const inGroup = allowing({ fields: true, group: false, page: false });
        expect(options(inGroup)).not.toContain("Group");
        expect(inGroup.findAll(".choices button")).toHaveLength(0);
    });

    it("creates a number from number inputs", async () => {
        const dialog = await add("Decimal");
        for (const name of ["Default", "Minimum", "Maximum", "Step"]) {
            expect(input(dialog, name).attributes()).toMatchObject({ type: "number", step: "any" });
            expect(description(dialog, name), name).not.toBe("");
        }
        await input(dialog, "Default").setValue("1.5");
        await input(dialog, "Maximum").setValue("1");
        await submit(dialog);
        expect(errors(dialog, "Default")).toContain("outside");
        await input(dialog, "Maximum").setValue("2");
        await input(dialog, "No slider").setValue(true);
        await submit(dialog);
        expect(saved(dialog)).toMatchObject({ kind: "decimal", default: "1.5", max: "2", noSlider: true });
    });

    it("keeps a large number exact and reports text that is no number", async () => {
        const dialog = await add("Integer");
        expect(input(dialog, "Default").attributes("step")).toBe("1");
        await input(dialog, "Maximum").setValue("9223372036854775807");
        halfTyped(input(dialog, "Default").element as HTMLInputElement, true);
        await submit(dialog);
        expect(errors(dialog, "Default")).toContain("not a whole number");
        expect(errors(dialog, "Default")).not.toContain("invalid");
        halfTyped(input(dialog, "Default").element as HTMLInputElement, false);
        await submit(dialog);
        expect(saved(dialog)).toMatchObject({ default: undefined, max: "9223372036854775807" });
    });

    it("reports a duration part that is no number", async () => {
        const dialog = await add("Duration");
        halfTyped(named(dialog, "Default seconds").element, true);
        await submit(dialog);
        expect(dialog.text()).toContain("whole number of seconds");
        expect(saved(dialog)).toBeUndefined();
    });

    it("uses number inputs for the limits of a multi choice", () => {
        const dialog = open(multiChoice("a"));
        for (const name of ["Minimum selected", "Maximum selected"]) {
            expect(input(dialog, name).attributes()).toMatchObject({ type: "number", min: "0", step: "1" });
        }
    });

    it("builds a choice from option rows", async () => {
        const dialog = await add("Choice");
        await submit(dialog);
        expect(dialog.get('[role="group"]').text()).toContain("at least one option");
        await button(dialog, "Add option").trigger("click");
        await button(dialog, "Add option").trigger("click");
        expect(document.activeElement).toBe(named(dialog, "Option 2 value").element);
        await named(dialog, "Option 1 value").setValue("a");
        await named(dialog, "Option 2 value").setValue("a");
        await named(dialog, "Option 1 label").setValue("First");
        await named(dialog, "Option 2 label").setValue("Second");
        await submit(dialog);
        const second = named(dialog, "Option 2 value");
        expect(dialog.get(`[id="${second.attributes("aria-describedby")}"]`).text()).toContain("more than once");
        await second.setValue("b");
        await named(dialog, "Option 1 default").setValue(true);
        await named(dialog, "Option 2 default").setValue(true);
        await submit(dialog);
        expect(saved(dialog)).toMatchObject({
            default: "b",
            options: [
                { value: "a", label: { en: "First" } },
                { value: "b", label: { en: "Second" } },
            ],
        });
    });

    it("moves and removes options, and keeps the default on its row", async () => {
        const dialog = open(choice("a", { default: "a" }));
        expect(named(dialog, "Move option 1 up").element.disabled).toBe(true);
        expect(named(dialog, "Move option 2 down").element.disabled).toBe(true);
        await named(dialog, "Move option 1 down").trigger("click");
        expect(named(dialog, "Option 2 default").element.checked).toBe(true);
        await named(dialog, "Move option 2 up").trigger("click");
        await named(dialog, "Remove option 2").trigger("click");
        await named(dialog, "Option 1 value").setValue("renamed");
        await submit(dialog);
        expect(saved(dialog)).toMatchObject({ default: "renamed", options: [{ value: "renamed" }] });
    });

    it("saves the limits of a multi choice with several defaults", async () => {
        const dialog = open(multiChoice("a"));
        await named(dialog, "Option 1 default").setValue(true);
        await named(dialog, "Option 2 default").setValue(true);
        await input(dialog, "Minimum selected").setValue("1");
        await input(dialog, "Maximum selected").setValue("2");
        await input(dialog, "Show as list").setValue(true);
        await submit(dialog);
        expect(saved(dialog)).toMatchObject({ default: ["a", "b"], minSelected: 1, maxSelected: 2, asList: true });
    });

    it.each([
        ["Time", "time", "10:30"],
        ["Date", "date", "2027-01-01"],
        ["Date and time", "datetime-local", "2027-01-01T10:30"],
    ])("uses native inputs for %s", async (kind, type, value) => {
        const dialog = await add(kind);
        expect(input(dialog, "Default").attributes("type")).toBe(type);
        await input(dialog, "Default").setValue(value);
        await submit(dialog);
        expect(saved(dialog)).toMatchObject({ default: value, min: undefined, max: undefined });
    });

    it("reports a half typed date instead of saving without it", async () => {
        const dialog = await add("Date");
        halfTyped(input(dialog, "Minimum").element as HTMLInputElement, true);
        await submit(dialog);
        expect(errors(dialog, "Minimum")).toContain("not a date");
        expect(saved(dialog)).toBeUndefined();
    });

    it("saves a date that was cleared again as not set", async () => {
        const dialog = await add("Date");
        const start = input(dialog, "Default");
        halfTyped(start.element as HTMLInputElement, true);
        await start.trigger("input");
        halfTyped(start.element as HTMLInputElement, false);
        await submit(dialog);
        expect(saved(dialog)).toMatchObject({ default: undefined });
    });

    it("moves the days into the hours when days are no longer allowed", async () => {
        const dialog = await add("Duration");
        await input(dialog, "Allow days").setValue(true);
        await named(dialog, "Default days").setValue("1");
        await named(dialog, "Default hours").setValue("2");
        await named(dialog, "Minimum days").setValue("-1");
        await input(dialog, "Allow days").setValue(false);
        expect(named(dialog, "Default hours").element.value).toBe("26");
        await submit(dialog);
        expect(saved(dialog)).toMatchObject({ default: 93600, min: undefined, allowDays: false });
    });

    it("focuses the first type, not the close button", () => {
        const first = open().get(".choices button");
        expect(first.attributes()).toHaveProperty("autofocus");
        expect(document.activeElement).toBe(first.element);
    });

    it("keeps the keyboard focus when an option moves or goes away", async () => {
        const dialog = open(choice("a", { options: [option("a"), option("b"), option("c")] }));
        const focused = () => document.activeElement?.getAttribute("aria-label");
        const press = async (name: string) => {
            await named(dialog, name).trigger("click");
            await flushPromises();
        };
        await press("Move option 3 up");
        expect(focused()).toBe("Move option 2 up");
        await press("Move option 2 up");
        expect(focused()).toBe("Move option 1 down");
        await press("Remove option 1");
        expect(focused()).toBe("Option 1 value");
        await press("Remove option 2");
        expect(focused()).toBe("Option 1 value");
        await press("Remove option 1");
        expect(document.activeElement?.textContent).toBe("Add option");
    });

    it("takes a duration in parts, with days on demand", async () => {
        const dialog = await add("Duration");
        expect(dialog.find('[aria-label="Default days"]').exists()).toBe(false);
        await input(dialog, "Allow days").setValue(true);
        await named(dialog, "Default days").setValue("1");
        expect(named(dialog, "Minimum minutes").attributes()).toMatchObject({ type: "number", min: "0" });
        await named(dialog, "Minimum minutes").setValue("-1");
        await submit(dialog);
        expect(dialog.text()).toContain("whole number of seconds");
        await named(dialog, "Minimum minutes").setValue("5");
        await submit(dialog);
        expect(saved(dialog)).toMatchObject({ default: 86400, min: 300, max: undefined, allowDays: true });
    });

    it("changes the type and back, and names what gets lost", async () => {
        const field = numberField("a", { default: "3", min: "1" });
        const dialog = open(field);
        await input(dialog, "Key").setValue("renamed");
        await input(dialog, "Type").setValue("text");
        expect(notes(dialog)).toEqual(["Default is removed.", "Minimum is removed."]);
        await input(dialog, "Type").setValue("integer");
        expect(notes(dialog)).toEqual([]);
        await submit(dialog);
        expect(saved(dialog)).toEqual({ ...field, key: "renamed", help: undefined, step: undefined, max: undefined });
    });

    it("takes typed values along to a type that they fit", async () => {
        const dialog = open(numberField("a", { min: "1" }));
        await input(dialog, "Minimum").setValue("5");
        await input(dialog, "Default").setValue("7");
        await input(dialog, "Type").setValue("decimal");
        expect(notes(dialog)).toEqual([]);
        await submit(dialog);
        expect(saved(dialog)).toMatchObject({ kind: "decimal", min: "5", default: "7" });
    });

    it("names the typed values that the new type cannot take", async () => {
        const dialog = open(text("a"));
        await input(dialog, "Default").setValue("hello");
        await input(dialog, "Type").setValue("integer");
        expect(notes(dialog)).toEqual(["Default is removed."]);
    });

    it("takes the saved values again after a detour over another type", async () => {
        const dialog = open(numberField("a", { min: "1" }));
        await input(dialog, "Type").setValue("text");
        await input(dialog, "Type").setValue("decimal");
        await submit(dialog);
        expect(saved(dialog)).toMatchObject({ kind: "decimal", min: "1" });
    });

    it("keeps the option rows and their default marks, also while they are unfinished", async () => {
        const dialog = open(choice("a"));
        await button(dialog, "Add option").trigger("click");
        await button(dialog, "Add option").trigger("click");
        await named(dialog, "Option 3 default").setValue(true);
        await input(dialog, "Type").setValue("multiChoice");
        const marks = () => [1, 2, 3, 4].map((n) => named(dialog, `Option ${n} default`).element.checked);
        expect(marks()).toEqual([false, false, true, false]);
        await named(dialog, "Option 1 default").setValue(true);
        await input(dialog, "Type").setValue("date");
        await input(dialog, "Type").setValue("multiChoice");
        expect(dialog.findAll(".option")).toHaveLength(4);
        expect(marks()).toEqual([true, false, true, false]);
        expect(notes(dialog)).toEqual([]);
    });

    const values = (dialog: Dialog) =>
        dialog.findAll<HTMLInputElement>("[data-value]").map((value) => value.element.value);

    async function addOption(dialog: Dialog, value: string) {
        await button(dialog, "Add option").trigger("click");
        await dialog.findAll("[data-value]").at(-1)!.setValue(value);
    }

    it("keeps an unsaved option on the way back to the saved type", async () => {
        const dialog = open(choice("a"));
        await addOption(dialog, "typed");
        const before = values(dialog);
        await input(dialog, "Type").setValue("multiChoice");
        await input(dialog, "Type").setValue("choice");
        expect(values(dialog)).toEqual(before);
    });

    it("keeps an option typed under the other type, also after a detour", async () => {
        const dialog = open(choice("a"));
        await input(dialog, "Type").setValue("multiChoice");
        await addOption(dialog, "typed");
        const after = values(dialog);
        await input(dialog, "Type").setValue("text");
        await input(dialog, "Type").setValue("choice");
        expect(values(dialog)).toEqual(after);
    });

    it("keeps a fraction over a whole number type, also when something else was typed there", async () => {
        const dialog = open(numberField("a", { kind: "decimal", default: "2.5" }));
        await input(dialog, "Type").setValue("integer");
        await input(dialog, "Minimum").setValue("1");
        await input(dialog, "Type").setValue("decimal");
        expect(input(dialog, "Default").element.value).toBe("2.5");
        expect(input(dialog, "Minimum").element.value).toBe("1");
    });

    it("drops several default marks when only one fits", async () => {
        const dialog = open(multiChoice("a"));
        await named(dialog, "Option 1 default").setValue(true);
        await named(dialog, "Option 2 default").setValue(true);
        await input(dialog, "Type").setValue("choice");
        expect(notes(dialog)).toEqual(["Default is removed."]);
        expect([1, 2].map((n) => named(dialog, `Option ${n} default`).element.checked)).toEqual([false, false]);
    });

    it("keeps what fits when the type of a new field changes", async () => {
        const dialog = await add("Integer");
        await input(dialog, "Minimum").setValue("5");
        await choose(dialog, "Decimal");
        expect(input(dialog, "Key").element.value).toBe("a");
        expect(input(dialog, "Minimum").element.value).toBe("5");
        await choose(dialog, "Choice");
        expect(input(dialog, "Type").element.value).toBe("choice");
        expect(input(dialog, "Key").element.value).toBe("a");
    });

    it.each([duration("a", { min: 5, max: 1 }), range("a", { min: "invalid" }), text("a", { multiline: 0 })])(
        "shows the problems of an existing $kind field at once",
        (field) => {
            expect(open(field).findAll(".error").length).toBeGreaterThan(0);
        },
    );
});
