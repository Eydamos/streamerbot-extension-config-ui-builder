import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { reactive } from "vue";
import App from "../../src/App.vue";
import ConfigPreview from "../../src/components/preview/ConfigPreview.vue";
import { removeNode, shiftNode } from "../../src/model/edit";
import type { ConfigNode } from "../../src/model/types";
import { bool, config, group, page, text } from "../validation/builders";
import { choose, button, input } from "./form";

const open = (children: ConfigNode[]) =>
    mount(ConfigPreview, { props: { config: config(children) }, attachTo: document.body });
const ids = (wrapper: VueWrapper, selector: string) =>
    wrapper.findAll(selector).map((element) => element.attributes("data-id"));

describe("groups in the preview", () => {
    afterEach(() => {
        document.body.innerHTML = "";
    });

    it("is closed without expanded and opens on a click", async () => {
        const preview = open([group("g", [text("a")], { help: { en: "About" } })]);
        const head = preview.get(".group-toggle");
        expect(head.text()).toContain("About");
        expect(head.attributes("aria-expanded")).toBe("false");
        expect(preview.find(".field").exists()).toBe(false);
        await head.trigger("click");
        expect(head.attributes("aria-expanded")).toBe("true");
        expect(ids(preview, ".field")).toEqual(["a"]);
        await button(preview, "Add to g").trigger("click");
        await button(preview, "Edit g").trigger("click");
        expect(preview.emitted("add")).toEqual([["g"]]);
        expect(preview.emitted("edit")).toEqual([["g"]]);
    });

    it("greys the fields when the switch is off", () => {
        const off = group("a", [bool("x")], { expanded: true, switch: { key: "s", defaultOn: false } });
        const on = group("b", [bool("y")], { expanded: true, switch: { key: "t", defaultOn: true } });
        const preview = open([off, on]);
        expect(preview.findAll(".group-body").map((body) => body.classes().includes("off"))).toEqual([true, false]);
        const switches = preview.findAll<HTMLInputElement>(".group-head input");
        expect(switches.map((s) => [s.element.checked, s.element.disabled])).toEqual([
            [false, true],
            [true, true],
        ]);
    });
});

describe("pages in the preview", () => {
    const pages = () => [
        page("general", [text("a")], { icon: "Globe" }),
        page("platforms", [page("twitch", [text("b")], { subtitle: { en: "Chat" } }), page("youtube", [])]),
    ];
    const heading = (preview: VueWrapper) => preview.get(".page-title").text();

    it("shows the navigation and the first page", () => {
        const preview = open(pages());
        expect(ids(preview, ".nav-item")).toEqual(["general", "platforms"]);
        expect(preview.get(".nav-item img").attributes("src")).toBe("./assets/icons/globe_20_regular.svg");
        expect(heading(preview)).toBe("general");
        expect(ids(preview, ".field")).toEqual(["a"]);
    });

    it("shows cards for the pages below a page and opens one on a click", async () => {
        const preview = open(pages());
        await preview.get('[data-id="platforms"] .nav-button').trigger("click");
        expect(ids(preview, ".card")).toEqual(["twitch", "youtube"]);
        expect(ids(preview, ".nav-item")).toEqual(["general", "platforms", "twitch", "youtube"]);
        expect(preview.get(".card").text()).toContain("Chat");
        await preview.get(".card .card-button").trigger("click");
        expect(heading(preview)).toBe("twitch");
        expect(preview.emitted("update:page")?.at(-1)).toEqual(["twitch"]);
        await button(preview, "Add page").trigger("click");
        expect(preview.emitted("addPage")).toEqual([[undefined]]);
    });

    it("keeps showing a page when the chosen one goes away", async () => {
        const preview = open(pages());
        await preview.setProps({ page: "gone" });
        expect(heading(preview)).toBe("general");
    });

    it("marks an element with a problem, and the page that holds it", () => {
        const preview = open([page("p", []), page("q", [text("Bad")])]);
        const [empty, withBad] = preview.findAll(".nav-item");
        expect(empty!.classes()).toContain("invalid");
        expect(empty!.attributes("title")).toContain("no fields");
        expect(empty!.get(".sr-only").text()).toContain("no fields");
        expect(withBad!.classes()).toContain("invalid");
        expect(withBad!.attributes("title")).toBe("Problems on this page");
    });
});

describe("drag and drop between containers", () => {
    afterEach(() => {
        vi.restoreAllMocks();
        document.body.innerHTML = "";
    });

    // happy-dom has no layout: each element is 100 high, at its place among its siblings.
    const layout = () =>
        vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
            const index = [...(this.parentElement?.children ?? [])].indexOf(this);
            return { top: index * 100, height: 100 } as DOMRect;
        });
    const start = (preview: VueWrapper, id: string) => preview.get(`[data-id="${id}"] .drag`).trigger("dragstart");
    const drop = (preview: VueWrapper) => preview.get(".window").trigger("drop");

    it("puts a field into an open group, and shows it there", async () => {
        layout();
        const preview = open([text("a"), group("g", [text("b")], { expanded: true })]);
        await start(preview, "a");
        await preview.get(".group-body").trigger("dragover", { clientY: 10 });
        expect(preview.get(".group-body").find("[data-ghost]").exists()).toBe(true);
        await drop(preview);
        expect(preview.emitted("relocate")).toEqual([["a", "g", 0]]);
        expect(preview.find("[data-ghost]").exists()).toBe(false);
    });

    it("appends to a group on its head and shows the target", async () => {
        layout();
        const preview = open([text("a"), group("g", [text("b")])]);
        await start(preview, "a");
        await preview.get(".group-head").trigger("dragover", { clientY: 50 });
        expect(preview.get(".group").classes()).toContain("drop-target");
        await drop(preview);
        expect(preview.emitted("relocate")).toEqual([["a", "g", 1]]);
    });

    it("appends to a page in the navigation, and sorts pages between each other", async () => {
        layout();
        const preview = open([page("p", [text("a")]), page("q", []), page("r", [])]);
        const item = (id: string) => preview.get(`.nav-item[data-id="${id}"] .nav-button`);
        await start(preview, "a");
        await item("q").trigger("dragover", { clientY: 10 });
        await drop(preview);
        expect(preview.emitted("relocate")).toEqual([["a", "q", 0]]);

        await start(preview, "r");
        await item("p").trigger("dragover", { clientY: 10 });
        await drop(preview);
        expect(preview.emitted("relocate")?.at(-1)).toEqual(["r", undefined, 0]);
        await start(preview, "r");
        await item("q").trigger("dragover", { clientY: 150 });
        await drop(preview);
        expect(preview.emitted("relocate")?.at(-1)).toEqual(["r", "q", 0]);
    });

    it("does not take what is not allowed, and changes nothing when cancelled", async () => {
        layout();
        const preview = open([group("g", [text("b")], { expanded: true }), group("h", [], { expanded: true })]);
        await start(preview, "g");
        const inner = preview.findAll(".group-body")[1]!;
        await inner.trigger("dragover", { clientY: 10 });
        expect(inner.find("[data-ghost]").exists()).toBe(false);
        await preview.get('[data-id="g"] .drag').trigger("dragend");
        await drop(preview);
        expect(preview.emitted("relocate")).toBeUndefined();
    });
});

describe("drag and drop, repeated and at the edges", () => {
    afterEach(() => {
        vi.restoreAllMocks();
        document.body.innerHTML = "";
    });

    // As above: each element is 100 high, at its place among its siblings.
    const layout = () =>
        vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
            const index = [...(this.parentElement?.children ?? [])].indexOf(this);
            return { top: index * 100, height: 100 } as DOMRect;
        });
    const start = (preview: VueWrapper, id: string) => preview.get(`[data-id="${id}"] .drag`).trigger("dragstart");
    const drop = (preview: VueWrapper) => preview.get(".window").trigger("drop");
    // True when the place takes the drop.
    async function over(preview: VueWrapper, selector: string, clientY: number) {
        const event = new MouseEvent("dragover", { clientY, bubbles: true, cancelable: true });
        preview.get(selector).element.dispatchEvent(event);
        await flushPromises();
        return event.defaultPrevented;
    }

    it("still takes the drop at the end of a list when the copy is already there", async () => {
        layout();
        const preview = open([group("g", [text("x")], { expanded: true }), text("z")]);
        await start(preview, "x");
        expect(await over(preview, ".window-body", 1000)).toBe(true);
        expect(await over(preview, ".window-body", 1000)).toBe(true);
        await drop(preview);
        expect(preview.emitted("relocate")).toEqual([["x", undefined, 2]]);
    });

    it("takes the drop where no list is, as long as the copy shows", async () => {
        layout();
        const preview = open([page("p", [text("a")]), page("q", [])]);
        await start(preview, "a");
        await over(preview, '.nav-item[data-id="q"]', 150);
        expect(await over(preview, "footer", 900)).toBe(true);
        await drop(preview);
        expect(preview.emitted("relocate")).toEqual([["a", "q", 0]]);
    });

    it("shows a page that is dragged into an empty page", async () => {
        layout();
        const preview = open([page("p", []), page("q", [])]);
        await start(preview, "q");
        await over(preview, ".window-body", 10);
        expect(preview.get(".window-body [data-ghost]").text()).toContain("q");
    });

    it("takes the lower edge of an open group head as the first place inside", async () => {
        layout();
        const preview = open([text("a"), group("g", [text("b")], { expanded: true })]);
        await start(preview, "a");
        await over(preview, ".group-head", 90);
        await drop(preview);
        expect(preview.emitted("relocate")).toEqual([["a", "g", 0]]);
    });

    it("sorts a group by the whole of an open group, not by its head", async () => {
        layout();
        const preview = open([group("h", []), group("g", [text("b")], { expanded: true })]);
        await start(preview, "h");
        await over(preview, '[data-id="g"] .group-head', 60);
        await drop(preview);
        expect(preview.emitted("relocate")).toBeUndefined();
    });

    it("keeps a subpage in its parent over the space around another subpage", async () => {
        layout();
        const preview = open([page("p", [page("s1", []), page("s2", [])])]);
        await start(preview, "s2");
        await over(preview, '.nav-item[data-id="s1"]', 10);
        await drop(preview);
        expect(preview.emitted("relocate")).toEqual([["s2", "p", 0]]);
    });
});

describe("focus after a change in the preview", () => {
    afterEach(() => {
        document.body.innerHTML = "";
    });

    function editable(children: ConfigNode[]) {
        const value = reactive(config(children));
        return mount(ConfigPreview, {
            props: {
                config: value,
                onRemove: (id: string) => removeNode(value, id),
                onMove: (id: string, offset: number) => shiftNode(value, id, offset),
            },
            attachTo: document.body,
        });
    }

    const subpages = () => [page("a", []), page("b", [page("s1", []), page("s2", [])])];

    it("stays next to a deleted subpage instead of jumping to the first page", async () => {
        const preview = editable(subpages());
        await preview.get('[data-id="b"] .nav-button').trigger("click");
        await preview.get('.nav-item[data-id="s1"] .nav-button').trigger("click");
        await button(preview, "Delete s1").trigger("click");
        await flushPromises();
        expect(preview.get(".page-title").text()).toBe("s2");
        expect(document.activeElement?.getAttribute("aria-label")).toBe("Edit s2");
        await button(preview, "Delete s2").trigger("click");
        await flushPromises();
        expect(preview.get(".page-title").text()).toBe("b");
    });

    it("stays on the card whose arrow was pressed", async () => {
        const preview = editable(subpages());
        await preview.get('[data-id="b"] .nav-button').trigger("click");
        const down = preview.get<HTMLButtonElement>('.card [aria-label="Move s1 down"]');
        down.element.focus();
        await down.trigger("click");
        await flushPromises();
        expect(document.activeElement?.closest(".card")).not.toBeNull();
    });
});

describe("App with groups and pages", () => {
    afterEach(() => {
        document.body.innerHTML = "";
        vi.unstubAllGlobals();
    });

    async function ready() {
        const app = mount(App, { attachTo: document.body });
        await input(app, "Author").setValue("anna");
        await input(app, "Name").setValue("my_config");
        await app.get("form").trigger("submit");
        return app;
    }

    async function fill(app: VueWrapper, values: Record<string, string>) {
        for (const [label, value] of Object.entries(values)) {
            await input(app, label).setValue(value);
        }
        await app.get("dialog form").trigger("submit");
        await flushPromises();
    }

    const press = async (app: VueWrapper, ...names: string[]) => {
        for (const name of names) {
            await button(app, name).trigger("click");
        }
    };

    it("adds a group, which is open, and a field in it", async () => {
        const app = await ready();
        await press(app, "Add field");
        await choose(app, "Group");
        await fill(app, { Key: "sounds", Title: "Sounds" });
        expect(app.get(".group-toggle").attributes("aria-expanded")).toBe("true");
        await press(app, "Add to Sounds");
        await choose(app, "Toggle");
        await fill(app, { Key: "on", Label: "On" });
        expect(ids(app, ".group .field")).toHaveLength(1);

        await press(app, "Edit Sounds");
        await fill(app, { Title: "Noise" });
        expect(app.get(".group-toggle").attributes("aria-expanded")).toBe("false");
    });

    it("offers no page once a field is there", async () => {
        const app = await ready();
        await press(app, "Add field");
        await choose(app, "Text");
        await fill(app, { Key: "channel", Label: "Channel" });
        await press(app, "Add field");
        expect(app.findAll(".choices button")).toHaveLength(0);
        expect(input(app, "Type").element.tagName).toBe("SELECT");
    });

    it("selects a new page and asks nothing", async () => {
        const confirm = vi.fn(() => false);
        vi.stubGlobal("confirm", confirm);
        const app = await ready();
        await press(app, "Add field", "Page");
        await fill(app, { Key: "general", Title: "General" });
        expect(app.get(".page-title").text()).toBe("General");
        await press(app, "Add page");
        await fill(app, { Key: "more", Title: "More" });
        expect(confirm).not.toHaveBeenCalled();
        expect(app.get(".page-title").text()).toBe("More");
        await press(app, "Edit More");
        await fill(app, { Title: "Other" });
        expect(app.get(".page-title").text()).toBe("Other");

        // The page is empty, so it offers pages below it, without a question.
        await press(app, "Add to Other", "Page");
        await fill(app, { Key: "sub", Title: "Sub", Subtitle: "s" });
        expect(app.get(".page-title").text()).toBe("Sub");
        await app.get(".nav-item .nav-button").trigger("click");
        expect(app.get(".page-title").text()).toBe("General");
    });

    it("chooses the empty page, or the page of the empty group, from the code dialog", async () => {
        const app = await ready();
        await press(app, "Add field", "Page");
        await fill(app, { Key: "a", Title: "A" });
        await press(app, "Add page");
        await fill(app, { Key: "b", Title: "B" });

        await press(app, "Show code", "The page 'A' has no fields, groups or pages.");
        expect(app.find("dialog").exists()).toBe(false);
        expect(app.get(".page-title").text()).toBe("A");

        await press(app, "Add to A");
        await press(app, "Field");
        await choose(app, "Group");
        await fill(app, { Key: "g", Title: "G" });
        await app.findAll(".nav-button")[1]!.trigger("click");
        await press(app, "Show code", "The group 'G' has no fields.");
        expect(app.get(".page-title").text()).toBe("A");
    });

    it("asks before it deletes a page or group with content", async () => {
        const confirm = vi.fn(() => false);
        vi.stubGlobal("confirm", confirm);
        const app = await ready();
        await press(app, "Add field");
        await choose(app, "Group");
        await fill(app, { Key: "g", Title: "G" });
        await press(app, "Add to G");
        await choose(app, "Text");
        await fill(app, { Key: "a", Label: "A" });
        await press(app, "Delete G");
        expect(app.find(".group").exists()).toBe(true);
        confirm.mockReturnValue(true);
        await press(app, "Delete G");
        await flushPromises();
        expect(app.find(".group").exists()).toBe(false);
        expect(document.activeElement?.getAttribute("aria-label")).toBe("Add field");
    });

    it("keeps the focus on the arrows of a group, and shows an empty group from the code dialog", async () => {
        const app = await ready();
        await press(app, "Add field");
        await choose(app, "Group");
        await fill(app, { Key: "a", Title: "A" });
        await press(app, "Add field");
        await choose(app, "Group");
        await fill(app, { Key: "b", Title: "B" });
        await press(app, "Move B up");
        await flushPromises();
        expect(document.activeElement?.getAttribute("aria-label")).toBe("Move B down");

        // A group that was closed by hand opens again, each time.
        for (let round = 0; round < 2; round++) {
            await app.get(".group-toggle").trigger("click");
            await press(app, "Show code", "The group 'B' has no fields.");
            await flushPromises();
            expect(app.find("dialog").exists()).toBe(false);
            expect(app.get(".group-toggle").attributes("aria-expanded")).toBe("true");
        }
    });
});

describe("App relocating and adding below", () => {
    afterEach(() => {
        document.body.innerHTML = "";
        vi.unstubAllGlobals();
    });

    it("asks before a page loses its subtitle, and adds a page below one with pages", async () => {
        const confirm = vi.fn(() => false);
        vi.stubGlobal("confirm", confirm);
        const app = mount(App, { attachTo: document.body });
        const fill = async (values: Record<string, string>) => {
            for (const [label, value] of Object.entries(values)) {
                await input(app, label).setValue(value);
            }
            await app.get("dialog form").trigger("submit");
        };
        await fill({ Author: "anna", Name: "x" });
        await button(app, "Add field").trigger("click");
        await button(app, "Page").trigger("click");
        await fill({ Key: "p", Title: "P" });
        await button(app, "Add to P").trigger("click");
        await button(app, "Page").trigger("click");
        await fill({ Key: "q", Title: "Q", Subtitle: "s" });
        await app.get(".nav-item[data-id] .nav-button").trigger("click");
        await button(app, "Add page below").trigger("click");
        await fill({ Key: "r", Title: "R" });
        expect(app.findAll(".nav-item")).toHaveLength(3);

        const preview = app.getComponent(ConfigPreview);
        const below = () => app.findAll(".nav-item.below").length;
        const q = app.findAll(".nav-item")[1]!.attributes("data-id")!;
        preview.vm.$emit("relocate", q, undefined, 0);
        await flushPromises();
        expect(below()).toBe(2);
        confirm.mockReturnValue(true);
        preview.vm.$emit("relocate", q, undefined, 0);
        await flushPromises();
        expect(app.findAll(".nav-item")[0]!.attributes("data-id")).toBe(q);
        await button(app, "Edit Q").trigger("click");
        expect(app.findAll("dialog label").map((label) => label.text())).not.toContain("Subtitle");
    });
});
