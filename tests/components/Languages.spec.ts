import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import FieldDialog from "../../src/components/editor/FieldDialog.vue";
import GroupDialog from "../../src/components/editor/GroupDialog.vue";
import PageDialog from "../../src/components/editor/PageDialog.vue";
import SettingsDialog from "../../src/components/editor/SettingsDialog.vue";
import ConfigPreview from "../../src/components/preview/ConfigPreview.vue";
import type { Config } from "../../src/model/types";
import { choice, config, group, page, range, text } from "../validation/builders";
import { button, choose, errors, input } from "./form";

const submit = async (dialog: VueWrapper) => {
    await dialog.get("form").trigger("submit");
    await flushPromises();
};
const saved = (dialog: VueWrapper) => dialog.emitted("save")?.at(-1)?.[0 as never] as unknown;

describe("dialogs with several languages", () => {
    afterEach(() => {
        document.body.innerHTML = "";
    });

    const german = { en: "Mode", de: "Modus", "de-CH": "Modi" };
    const field = choice("c", {
        label: german,
        help: { en: "h", fr: "aide" },
        options: [{ value: "fast", label: { en: "Fast", de: "Schnell" } }],
    });

    it("keeps every language when a field is saved, also after a type switch", async () => {
        const dialog = mount(FieldDialog, { props: { config: config([field]), field }, attachTo: document.body });
        await submit(dialog);
        expect(saved(dialog)).toMatchObject({ label: german, help: field.help, options: field.options });
        await input(dialog, "Type").setValue("multiChoice");
        await submit(dialog);
        expect(saved(dialog)).toMatchObject({ kind: "multiChoice", label: german, options: field.options });
    });

    it("offers the languages of the config to a new field and leaves blank ones out", async () => {
        const dialog = mount(FieldDialog, { props: { config: config([field]) }, attachTo: document.body });
        await choose(dialog, "Choice");
        await input(dialog, "Key").setValue("n");
        await input(dialog, "Label (de)").setValue("Neu");
        await submit(dialog);
        expect(errors(dialog, "Label")).toContain("needs an English text");
        await input(dialog, "Label").setValue("New");
        await button(dialog, "Add option").trigger("click");
        await dialog.get('[aria-label="Option 1 value"]').setValue("a");
        await dialog.get('[aria-label="Option 1 label"]').setValue("A");
        await dialog.get('[aria-label="Option 1 label (de)"]').setValue("Ah");
        await submit(dialog);
        expect(saved(dialog)).toMatchObject({
            label: { en: "New", de: "Neu" },
            options: [{ value: "a", label: { en: "A", de: "Ah" } }],
        });
        expect((saved(dialog) as { help?: unknown }).help).toBeUndefined();
    });

    it("gives a new field and its options the languages of the config", async () => {
        const dialog = mount(FieldDialog, {
            props: { config: config([], { languages: ["de"] }) },
            attachTo: document.body,
        });
        await choose(dialog, "Choice");
        expect(input(dialog, "Label (de)").element.value).toBe("");
        await button(dialog, "Add option").trigger("click");
        expect(dialog.find('[aria-label="Option 1 label (de)"]').exists()).toBe(true);
        expect(dialog.text()).not.toContain("Add language");
    });

    it("keeps the languages of pages, groups and the config title", async () => {
        const title = { en: "T", de: "Ü" };
        const node = page("p", [], { title });
        const pages = mount(PageDialog, { props: { config: config([node]), page: node }, attachTo: document.body });
        await submit(pages);
        expect(saved(pages)).toMatchObject({ title });
        const box = group("g", [], { title, help: title });
        const groups = mount(GroupDialog, { props: { config: config([box]), group: box }, attachTo: document.body });
        await submit(groups);
        expect(saved(groups)).toMatchObject({ title, help: title });
        const settings = mount(SettingsDialog, { props: { config: config([], { title }) }, attachTo: document.body });
        await submit(settings);
        expect(saved(settings)).toMatchObject({ title });
    });
});

describe("preview language", () => {
    afterEach(() => {
        document.body.innerHTML = "";
    });

    const translated = (): Config =>
        config(
            [
                group("g", [text("t", { label: { en: "Name", de: "Titel" }, help: { en: "h", de: "Hilfe" } })], {
                    title: { en: "Group", de: "Gruppe" },
                    expanded: true,
                }),
                choice("c", { options: [{ value: "a", label: { en: "Yes", de: "Ja" } }], default: "a" }),
                range("d", { kind: "date", default: "2027-03-04" }),
            ],
            { title: { en: "Config", "de-CH": "Konfig" } },
        );
    const open = (value: Config) => mount(ConfigPreview, { props: { config: value }, attachTo: document.body });
    const dateBox = (preview: VueWrapper) => preview.get<HTMLInputElement>(".date-box").element.value;

    it("is offered for a config in English only, which cannot be deleted", () => {
        const preview = open(config([text("a")]));
        expect(input(preview, "Preview language").findAll("option")).toHaveLength(1);
        expect(button(preview, "Delete the language en").attributes("disabled")).toBeDefined();
    });

    it("shows the texts and the date in the chosen language", async () => {
        const preview = open(translated());
        const select = input(preview, "Preview language");
        expect(select.findAll("option").map((option) => option.text())).toEqual(["en", "de", "de-CH"]);
        expect(dateBox(preview)).toBe("3/4/2027");
        await select.setValue("de-CH");
        expect(preview.get(".window-title").text()).toBe("Konfig");
        for (const shown of ["Gruppe", "Titel", "Hilfe"]) {
            expect(preview.text()).toContain(shown);
        }
        expect(preview.find('[aria-label="Edit Gruppe"]').exists()).toBe(true);
        expect(preview.get<HTMLInputElement>(".dropdown input").element.value).toBe("Ja");
        expect(dateBox(preview)).toContain("4.3.2027");
        await preview.setProps({ config: config([text("a")]) });
        expect(input(preview, "Preview language").element.value).toBe("en");
        expect(preview.text()).toContain("a");
    });
});
