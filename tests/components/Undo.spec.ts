import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../../src/App.vue";
import { addText, button, input } from "./form";

enableAutoUnmount(afterEach);

async function settings(app: VueWrapper, name: string) {
    await input(app, "Author").setValue("anna");
    await input(app, "Name").setValue(name);
    await app.get("form").trigger("submit");
}

async function readyApp() {
    const app = mount(App, { attachTo: document.body });
    await settings(app, "my_config");
    return app;
}

const labels = (app: VueWrapper) => app.findAll(".field-label").map((label) => label.text().replace(" *", ""));

async function press(key: string, init: KeyboardEventInit = {}, target: Element = document.body) {
    const event = new KeyboardEvent("keydown", { key, ctrlKey: true, bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(event);
    await flushPromises();
    return event.defaultPrevented;
}

const disabled = (app: VueWrapper, name: string) => button(app, name).attributes("disabled") !== undefined;

describe("undo and redo", () => {
    afterEach(() => {
        document.body.innerHTML = "";
        localStorage.clear();
        vi.unstubAllGlobals();
    });

    it("brings a deleted field back and removes it again, also in the storage", async () => {
        const app = await readyApp();
        await addText(app, "a", "A");
        await button(app, "Delete A").trigger("click");
        await flushPromises();

        await button(app, "Undo").trigger("click");
        await flushPromises();
        expect(labels(app)).toEqual(["A"]);
        expect(localStorage.getItem("config-ui-builder")).toContain('"key":"a"');
        expect(disabled(app, "Redo")).toBe(false);

        await button(app, "Redo").trigger("click");
        await flushPromises();
        expect(labels(app)).toEqual([]);
        expect(localStorage.getItem("config-ui-builder")).not.toContain('"key":"a"');
        expect(disabled(app, "Redo")).toBe(true);
    });

    it("has nothing to undo at the start, also not the first settings", async () => {
        const app = await readyApp();
        expect([disabled(app, "Undo"), disabled(app, "Redo")]).toEqual([true, true]);
        await addText(app, "a", "A");
        expect(disabled(app, "Undo")).toBe(false);
    });

    it("works with the keys of Windows and Mac", async () => {
        const app = await readyApp();
        await addText(app, "a", "A");

        expect(await press("z")).toBe(true);
        expect(labels(app)).toEqual([]);
        await press("y");
        expect(labels(app)).toEqual(["A"]);
        await press("z", { ctrlKey: false, metaKey: true });
        await press("Z", { shiftKey: true });
        expect(labels(app)).toEqual(["A"]);
    });

    it("leaves other keys to the browser", async () => {
        const app = await readyApp();
        await addText(app, "a", "A");
        expect(await press("z", { ctrlKey: false })).toBe(false);
        expect(await press("z", { altKey: true })).toBe(false);
        expect(await press("x")).toBe(false);
        expect(labels(app)).toEqual(["A"]);
    });

    it("leaves the keys to inputs that can be written and to dialogs", async () => {
        const app = await readyApp();
        await addText(app, "a", "A");

        expect(await press("z", {}, app.get(".preview-language select").element)).toBe(false);
        await button(app, "Settings").trigger("click");
        expect(await press("z")).toBe(false);
        await button(app, "Close").trigger("click");
        expect(labels(app)).toEqual(["A"]);

        expect(await press("z", {}, app.get(".window input[readonly]").element)).toBe(true);
        expect(labels(app)).toEqual([]);
    });

    it("has no redo after a new change", async () => {
        const app = await readyApp();
        await addText(app, "a", "A");
        await press("z");
        await addText(app, "b", "B");
        expect(disabled(app, "Redo")).toBe(true);
    });

    it("brings the old config back after New", async () => {
        vi.stubGlobal("confirm", () => true);
        const app = await readyApp();
        await addText(app, "a", "A");
        await button(app, "New").trigger("click");
        await settings(app, "other");

        await press("z");
        expect(labels(app)).toEqual(["A"]);
        expect(app.get(".window-title").text()).toBe("My Config");
    });
});
