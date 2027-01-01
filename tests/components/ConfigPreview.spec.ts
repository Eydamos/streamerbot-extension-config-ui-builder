import { mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import ConfigPreview from "../../src/components/preview/ConfigPreview.vue";
import type { ConfigNode } from "../../src/model/types";
import { bool, config, group, text, page } from "../validation/builders";
import { button } from "./form";

const open = (children: ConfigNode[], extra = {}) =>
    mount(ConfigPreview, { props: { config: config(children, extra) } });

describe("ConfigPreview", () => {
    afterEach(() => vi.restoreAllMocks());

    it.each([
        [{ title: { en: "Alerts" }, name: "x" }, "Alerts"],
        [{ name: "my_config" }, "My Config"],
        [{ name: "" }, "Untitled"],
    ])("titles the window %o", (extra, title) => {
        expect(open([], extra).get(".window-title").text()).toBe(title);
    });

    it.each<[string, ConfigNode[], boolean]>([
        ["an empty config", [], false],
        ["a config with a page", [page("p", [text("a")])], false],
        ["a field", [text("a")], true],
        ["an empty group", [group("g", [])], true],
    ])("offers to migrate %s only without pages", async (_, children, shown) => {
        const preview = open(children);
        const migrate = preview.find('[aria-label="Migrate config into page"]');
        expect(migrate.exists()).toBe(shown);
        if (shown) {
            await migrate.trigger("click");
            expect(preview.emitted("migrate")).toHaveLength(1);
        }
    });

    it("marks required fields and shows the help below the input", () => {
        const preview = open([text("a", { help: { en: "Some help" } }), text("b", { optional: true })]);
        const [first, second] = preview.findAll(".field");
        expect(first!.find(".required").exists()).toBe(true);
        expect(second!.find(".required").exists()).toBe(false);
        expect(first!.html().indexOf("<input")).toBeLessThan(first!.html().indexOf("Some help"));
    });

    it("shows a multiline text as a textarea with the default", () => {
        const preview = open([text("a", { multiline: 3, default: "hi" }), text("b", { default: "x" })]);
        const area = preview.get("textarea");
        expect(area.attributes("rows")).toBe("3");
        expect(area.element.value).toBe("hi");
        expect(area.attributes()).toMatchObject({ tabindex: "-1" });
        expect(area.element.readOnly).toBe(true);
        expect(preview.get("input").element.value).toBe("x");
    });

    it("shows the clear button only for an optional field with a value", () => {
        const preview = open([
            text("a", { optional: true, default: "x" }),
            text("b", { optional: true }),
            text("c", { default: "x" }),
        ]);
        expect(preview.findAll(".field").map((field) => field.find(".clear").exists())).toEqual([true, false, false]);
    });

    it("shows a toggle on the right or a checkbox before the label", () => {
        const preview = open([bool("a", { default: true }), bool("b", { asCheckbox: true, help: { en: "h" } })]);
        const [toggle, checkbox] = preview.findAll(".field input");
        expect(toggle!.attributes("role")).toBe("switch");
        expect((toggle!.element as HTMLInputElement).checked).toBe(true);
        expect((toggle!.element as HTMLInputElement).disabled).toBe(true);
        expect(checkbox!.attributes("role")).toBeUndefined();
        expect((checkbox!.element as HTMLInputElement).checked).toBe(false);
    });

    it("disables the moves at the ends and reports each action with the id", async () => {
        const preview = open([text("a"), text("b")]);
        expect(button(preview, "Move a up").element.disabled).toBe(true);
        expect(button(preview, "Move b down").element.disabled).toBe(true);
        for (const name of ["Move a down", "Move b up", "Edit a", "Delete b", "Add field"]) {
            await button(preview, name).trigger("click");
        }
        expect(preview.emitted("move")).toEqual([
            ["a", 1],
            ["b", -1],
        ]);
        expect(preview.emitted("edit")).toEqual([["a"]]);
        expect(preview.emitted("remove")).toEqual([["b"]]);
        expect(preview.emitted("add")).toHaveLength(1);
    });

    // happy-dom has no layout: each field is 100 high, in the order on screen.
    const withLayout = () => {
        vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
            const index = [...(this.parentElement?.children ?? [])].indexOf(this);
            return { top: index * 100, height: 100 } as DOMRect;
        });
        const preview = open([text("a"), text("b"), text("c")]);
        const order = () => preview.findAll(".field").map((field) => field.attributes("data-id"));
        const handle = (id: string) => preview.get(`[data-id="${id}"] .drag`);
        const over = (clientY: number) => preview.get(".window").trigger("dragover", { clientY });
        return { preview, order, handle, over };
    };

    it("shows the dragged field greyed at the place where it lands", async () => {
        const { preview, order, handle, over } = withLayout();
        expect(handle("c").attributes()).toMatchObject({ draggable: "true", "aria-hidden": "true" });
        await handle("c").trigger("dragstart");
        await over(10);
        expect(order()).toEqual(["c", "a", "b"]);
        expect(preview.get('[data-id="c"]').classes()).toContain("dragged");
        expect(preview.emitted("relocate")).toBeUndefined();
        await over(180);
        expect(order()).toEqual(["a", "c", "b"]);
        await over(10);
        await preview.get(".window").trigger("drop");
        expect(preview.emitted("relocate")).toEqual([["c", undefined, 0]]);
        expect(preview.find(".dragged").exists()).toBe(false);
    });

    it("puts the field back when the drag leaves the window or ends outside", async () => {
        const { preview, order, handle, over } = withLayout();
        await handle("a").trigger("dragstart");
        await over(260);
        expect(order()).toEqual(["b", "c", "a"]);
        const window = preview.get(".window");
        await window.trigger("dragleave", { relatedTarget: preview.get(".field").element });
        expect(order()).toEqual(["b", "c", "a"]);
        await window.trigger("dragleave", { relatedTarget: null });
        expect(order()).toEqual(["a", "b", "c"]);
        await over(260);
        await handle("a").trigger("dragend");
        expect(order()).toEqual(["a", "b", "c"]);
        expect(preview.emitted("relocate")).toBeUndefined();
    });

    it("ignores a drag of something else, and a drop at the old place", async () => {
        const { preview, order, handle, over } = withLayout();
        await over(260);
        await preview.get(".window").trigger("drop");
        await handle("b").trigger("dragstart");
        await preview.get(".window").trigger("drop");
        expect(order()).toEqual(["a", "b", "c"]);
        expect(preview.emitted("relocate")).toBeUndefined();
    });

    it("keeps the arrows for screen readers only", () => {
        const preview = open([text("a"), text("b")]);
        expect(button(preview, "Move a down").classes()).toContain("move");
        expect(button(preview, "Edit a").classes()).not.toContain("move");
    });

    it("shows a big add button in an empty config", async () => {
        expect(button(open([]), "Add field").classes()).toContain("big");
        expect(button(open([text("a")]), "Add field").classes()).not.toContain("big");
        expect(button(open([page("p", [])]), "Add to p").classes()).toContain("big");
        // A page on the second level can only take fields and groups, so its plus does not ask for attention.
        const below = open([page("p", [page("q", [])])]);
        await below.get('[data-id="p"] .nav-button').trigger("click");
        await below.get(".card-button").trigger("click");
        expect(button(below, "Add to q").classes()).not.toContain("big");
    });
});
