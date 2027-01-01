import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../../src/App.vue";
import type { ConfigNode } from "../../src/model/types";
import { config, group, page, text } from "../validation/builders";
import { button } from "./form";

const KEY = "config-ui-builder";
const stored = () => JSON.parse(localStorage.getItem(KEY)!).config;
const keys = () => stored().children.map((node: ConfigNode) => node.key);

describe("copies of elements", () => {
    let app: VueWrapper;

    function start(...children: ConfigNode[]) {
        localStorage.setItem(KEY, JSON.stringify({ format: 1, config: config(children) }));
        app = mount(App, { attachTo: document.body });
    }

    afterEach(() => {
        app.unmount();
        document.body.innerHTML = "";
        localStorage.clear();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    const node = (id: string) => app.get(`[data-id="${id}"]`);
    const ghost = () => app.find("[data-ghost], .nav-item.dragged:not([data-id])");
    const hover = (id: string) => node(id).trigger("mouseover");

    async function press(key: string, target: Element = document.body, extra: KeyboardEventInit = { ctrlKey: true }) {
        const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...extra });
        target.dispatchEvent(event);
        await flushPromises();
        return event;
    }

    // Without a layout every element is at 0: a pointer at 0 is before all of them, below 0 behind all of them.
    async function move(target: string, clientY: number) {
        await app.get(target).trigger("mousemove", { clientY });
        await flushPromises();
    }

    async function click(target: string) {
        await app.get(target).trigger("click");
        await flushPromises();
    }

    async function copy(id: string) {
        await hover(id);
        await press("c");
        await press("v");
    }

    it("duplicates with the button and focuses the copy", async () => {
        start(text("sound"), text("other"));
        await button(app, "Duplicate sound").trigger("click");
        await flushPromises();
        expect(keys()).toEqual(["sound", "sound_2", "other"]);
        const copy = stored().children[1].id;
        expect(document.activeElement!.closest("[data-id]")!.getAttribute("data-id")).toBe(copy);
        expect(document.activeElement!.getAttribute("data-action")).toBe("edit");
    });

    it("chooses a duplicated page", async () => {
        start(page("general", [text("a")]));
        await button(app, "Duplicate general").trigger("click");
        await flushPromises();
        expect(keys()).toEqual(["general", "general_2"]);
        expect(app.get(".nav-item.selected").attributes("data-id")).toBe(stored().children[1].id);
    });

    it("shows a gray copy behind the original and places it where it is clicked", async () => {
        start(text("sound"), text("other"));
        await copy("sound");
        expect(keys()).toEqual(["sound", "other"]);
        expect(app.findAll(".window-body > .field").map((field) => field.attributes("data-id"))).toEqual([
            "sound",
            undefined,
            "other",
        ]);
        await move(".window-body", 0);
        expect(ghost().element).toBe(app.get(".window-body > .field").element);
        await click(".window-body");
        expect(keys()).toEqual(["sound_2", "sound", "other"]);
        expect(ghost().exists()).toBe(false);
    });

    it("places again with the next key, and nothing after Escape", async () => {
        start(text("sound"));
        await copy("sound");
        await press("Escape", document.body, {});
        expect(ghost().exists()).toBe(false);
        expect(keys()).toEqual(["sound"]);
        await press("v");
        await click(".window-body");
        await press("v", document.body, { metaKey: true });
        await click(".window-body");
        expect(keys()).toEqual(["sound", "sound_3", "sound_2"]);
    });

    it("cancels with a click outside the preview", async () => {
        start(text("sound"));
        await copy("sound");
        await click("h1");
        expect(ghost().exists()).toBe(false);
        expect(keys()).toEqual(["sound"]);
    });

    it("does not let the click that places press what is below", async () => {
        start(text("sound"));
        const confirm = vi.fn();
        vi.stubGlobal("confirm", confirm);
        await copy("sound");
        await app.get('[aria-label="Delete sound"]').trigger("click");
        await flushPromises();
        expect(keys()).toEqual(["sound", "sound_2"]);
        expect(confirm).not.toHaveBeenCalled();
    });

    it("copies the focused element without a mouse over one", async () => {
        start(text("sound"));
        (button(app, "Edit sound").element as HTMLElement).focus();
        await press("c");
        await press("v");
        expect(ghost().exists()).toBe(true);
    });

    it("leaves marked text, writable inputs and open dialogs to the browser", async () => {
        start(text("sound"));
        await hover("sound");
        vi.spyOn(window, "getSelection").mockReturnValueOnce({ toString: () => "marked" } as Selection);
        await press("c");
        await press("v");
        expect(ghost().exists()).toBe(false);

        await press("c");
        const typed = document.body.appendChild(document.createElement("input"));
        expect((await press("v", typed)).defaultPrevented).toBe(false);
        expect(ghost().exists()).toBe(false);

        await button(app, "Settings").trigger("click");
        await flushPromises();
        await press("v");
        expect(ghost().exists()).toBe(false);
    });

    it("does nothing after the original is gone", async () => {
        start(text("sound"), text("other"));
        await hover("sound");
        await press("c");
        await button(app, "Delete sound").trigger("click");
        await flushPromises();
        await press("v");
        expect(ghost().exists()).toBe(false);
    });

    it("does not put a group into a group", async () => {
        start(group("one", [text("a")], { expanded: true }), group("two", [text("b")], { expanded: true }));
        await copy("one");
        await move('[data-id="two"] > .group-body', 0);
        await click(".window-body");
        expect(keys()).toEqual(["one_2", "one", "two"]);
        expect(stored().children[2].children).toHaveLength(1);
    });

    it("drops the subtitle of a subpage that goes to the top level", async () => {
        start(page("top", [page("sub", [text("a")], { subtitle: { en: "S" } })]));
        await copy("sub");
        await move(".page-nav", 1000);
        await click(".page-nav");
        expect(keys()).toEqual(["top", "sub_2"]);
        expect(stored().children[1]).not.toHaveProperty("subtitle");
        expect(app.get(".nav-item.selected").attributes("data-id")).toBe(stored().children[1].id);
    });
});
