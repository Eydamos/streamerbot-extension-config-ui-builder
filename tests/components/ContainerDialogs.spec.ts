import { mount, type VueWrapper } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import GroupDialog from "../../src/components/editor/GroupDialog.vue";
import PageDialog from "../../src/components/editor/PageDialog.vue";
import { PAGE_ICONS } from "../../src/components/icons";
import { config, group, page, text } from "../validation/builders";
import { button, errors, input, isRequired } from "./form";

const empty = config([]);
const submit = (dialog: VueWrapper) => dialog.get("form").trigger("submit");
const saved = (dialog: VueWrapper) => dialog.emitted("save")?.at(-1)?.[0 as never] as unknown;
const has = (dialog: VueWrapper, label: string) =>
    dialog.findAll("label").some((candidate) => candidate.text().startsWith(label));

describe("GroupDialog", () => {
    afterEach(() => {
        document.body.innerHTML = "";
    });

    it("creates a group without a switch", async () => {
        const dialog = mount(GroupDialog, { props: { config: empty }, attachTo: document.body });
        expect(isRequired(dialog, "Key")).toBe(true);
        expect(isRequired(dialog, "Title")).toBe(true);
        expect(has(dialog, "Switch key")).toBe(false);
        await submit(dialog);
        expect(errors(dialog, "Title")).toContain("needs an English text");
        await input(dialog, "Key").setValue("sounds");
        await input(dialog, "Title").setValue("Sounds");
        await input(dialog, "Expanded").setValue(true);
        await submit(dialog);
        expect(saved(dialog)).toMatchObject({
            kind: "group",
            key: "sounds",
            title: { en: "Sounds" },
            expanded: true,
            switch: undefined,
            help: undefined,
            children: [],
        });
    });

    it("has a switch with its own key", async () => {
        const dialog = mount(GroupDialog, { props: { config: empty } });
        await input(dialog, "Key").setValue("g");
        await input(dialog, "Title").setValue("G");
        await input(dialog, "Switch").setValue(true);
        await submit(dialog);
        expect(errors(dialog, "Switch key")).toContain("invalid");
        await input(dialog, "Switch key").setValue("on");
        await input(dialog, "On by default").setValue(true);
        await submit(dialog);
        expect(saved(dialog)).toMatchObject({ switch: { key: "on", defaultOn: true } });
    });

    it("keeps id, children and other languages when editing", async () => {
        const original = group("g", [text("a")], {
            title: { en: "Old", de: "Alt" },
            help: { en: "h" },
            switch: { key: "s", defaultOn: false },
        });
        const dialog = mount(GroupDialog, { props: { config: config([original]), group: original } });
        expect(input(dialog, "Switch key").element.value).toBe("s");
        await input(dialog, "Title").setValue("New");
        await input(dialog, "Help").setValue("");
        await submit(dialog);
        expect(saved(dialog)).toMatchObject({ id: "g", title: { en: "New", de: "Alt" }, help: undefined });
        expect((saved(dialog) as typeof original).children).toEqual(original.children);
    });

    it("can be cancelled", async () => {
        const dialog = mount(GroupDialog, { props: { config: empty } });
        await button(dialog, "Cancel").trigger("click");
        expect(dialog.emitted("close")).toHaveLength(1);
        expect(dialog.emitted("save")).toBeUndefined();
    });
});

describe("PageDialog", () => {
    it("creates a page with an icon and no subtitle on the top level", async () => {
        const dialog = mount(PageDialog, { props: { config: empty } });
        expect(has(dialog, "Subtitle")).toBe(false);
        await input(dialog, "Key").setValue("general");
        await input(dialog, "Title").setValue("General");
        await dialog.get('input[type="radio"][value="Globe"]').setValue(true);
        await submit(dialog);
        expect(saved(dialog)).toMatchObject({
            kind: "page",
            key: "general",
            title: { en: "General" },
            icon: "Globe",
            children: [],
        });
        expect(saved(dialog)).not.toHaveProperty("subtitle.en");
    });

    it("asks for a subtitle inside another page", async () => {
        const parent = page("p", []);
        const dialog = mount(PageDialog, { props: { config: config([parent]), parentId: "p" } });
        await input(dialog, "Key").setValue("q");
        await input(dialog, "Title").setValue("Q");
        await input(dialog, "Subtitle").setValue("Below");
        await submit(dialog);
        expect(saved(dialog)).toMatchObject({ subtitle: { en: "Below" }, icon: undefined });
    });

    it("keeps an unknown icon and can remove a known one", async () => {
        const original = page("p", [], { icon: "Rocket" });
        const dialog = mount(PageDialog, { props: { config: config([original]), page: original } });
        await submit(dialog);
        expect(saved(dialog)).toMatchObject({ icon: "Rocket" });
        await dialog.get('input[type="radio"][value=""]').setValue(true);
        await submit(dialog);
        expect(saved(dialog)).toMatchObject({ icon: undefined });
    });

    it("offers twenty icons with names", () => {
        const dialog = mount(PageDialog, { props: { config: empty } });
        expect(Object.keys(PAGE_ICONS)).toHaveLength(20);
        expect(dialog.findAll('input[type="radio"]')).toHaveLength(21);
        expect(dialog.get('input[value="Globe"]').attributes("aria-label")).toBe("Globe");
    });
});
