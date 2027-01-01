import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../src/App.vue";
import { choose, button, errors, input } from "./components/form";

const mountApp = () => mount(App, { attachTo: document.body });

/** The app after the settings of the first run. */
async function readyApp() {
    const app = mountApp();
    await input(app, "Author").setValue("anna");
    await input(app, "Name").setValue("my_config");
    await app.get("form").trigger("submit");
    return app;
}

async function addText(app: VueWrapper, key: string, label: string) {
    await button(app, "Add field").trigger("click");
    await choose(app, "Text");
    await input(app, "Key").setValue(key);
    await input(app, "Label").setValue(label);
    await app.get("form").trigger("submit");
}

describe("App", () => {
    afterEach(() => {
        document.body.innerHTML = "";
        vi.unstubAllGlobals();
    });

    it("has the title and the actions in a header", () => {
        const header = mountApp().get("header");
        expect(header.get("h1").text()).toBe("Config UI Builder (library 0.5.1)");
        expect(header.findAll("button").map((b) => b.text())).toEqual([
            "New",
            "Import",
            "Export",
            "Settings",
            "Show code",
        ]);
    });

    it("lists the keyboard shortcuts below the page, in the order of use", () => {
        const hints = mountApp().findAll(".shortcuts li");
        expect(hints.map((hint) => hint.text())).toEqual([
            "Ctrl+C copies the element under the mouse",
            "Ctrl+V shows the copy, a click places it",
            "Esc cancels",
        ]);
        expect(hints[0]!.findAll("kbd").map((key) => key.text())).toEqual(["Ctrl", "C"]);
    });

    it("builds a config and shows its code", async () => {
        const app = await readyApp();
        await addText(app, "channel", "Channel");
        expect(app.find("dialog").exists()).toBe(false);

        await button(app, "Show code").trigger("click");
        const code = app.get("pre").text();
        expect(code).toContain('.Create("anna", "my_config")');
        expect(code).toContain('.Text("channel"');

        await button(app, "Copy").trigger("click");
        await flushPromises();
        await app.get("dialog").trigger("close");
        expect(app.find("dialog").exists()).toBe(false);
        await button(app, "Show code").trigger("click");
        expect(app.get('[role="status"]').text()).toBe("");
    });

    async function migrate(app: VueWrapper, key: string) {
        await button(app, "Migrate config into page").trigger("click");
        await input(app, "Key").setValue(key);
        await input(app, "Title").setValue("General");
        await app.get("form").trigger("submit");
        await flushPromises();
    }

    it("migrates the config into a new page", async () => {
        const app = await readyApp();
        await addText(app, "a", "A");
        await migrate(app, "general");
        expect(app.get(".page-title").text()).toBe("General");
        expect(app.findAll(".field-label")).toHaveLength(1);
        expect(app.find('[aria-label="Migrate config into page"]').exists()).toBe(false);
        expect(document.activeElement).toBe(app.get(".nav-item.selected .nav-button").element);
    });

    it("keeps everything where it is when the key of the new page is taken", async () => {
        const app = await readyApp();
        await addText(app, "a", "A");
        await migrate(app, "a");
        expect(errors(app, "Key")).toContain("used more than once");
        expect(app.find(".page-title").exists()).toBe(false);

        await button(app, "Cancel").trigger("click");
        expect(app.findAll(".field-label")).toHaveLength(1);
    });

    it("keeps an open group open when it migrates", async () => {
        const app = await readyApp();
        await button(app, "Add field").trigger("click");
        await choose(app, "Group");
        await input(app, "Key").setValue("g");
        await input(app, "Title").setValue("G");
        await app.get("form").trigger("submit");
        expect(app.find(".group-body").exists()).toBe(true);

        await migrate(app, "general");
        expect(app.find(".group-body").exists()).toBe(true);
    });

    it("edits, moves and deletes fields", async () => {
        const app = await readyApp();
        await addText(app, "a", "First");
        await addText(app, "b", "Second");
        const labels = () => app.findAll(".field-label").map((label) => label.text().replace(" *", ""));

        await button(app, "Move Second up").trigger("click");
        expect(labels()).toEqual(["Second", "First"]);

        await button(app, "Edit First").trigger("click");
        await input(app, "Label").setValue("Changed");
        await app.get("form").trigger("submit");
        expect(labels()).toEqual(["Second", "Changed"]);

        await button(app, "Delete Second").trigger("click");
        expect(labels()).toEqual(["Changed"]);
    });

    it("keeps the keyboard focus when a field moves or goes away", async () => {
        const app = await readyApp();
        await addText(app, "a", "A");
        await addText(app, "b", "B");
        await addText(app, "c", "C");
        const focused = () => document.activeElement?.getAttribute("aria-label");
        const press = async (name: string) => {
            await button(app, name).trigger("click");
            await flushPromises();
        };

        await press("Move C up");
        expect(focused()).toBe("Move C up");
        await press("Move C up");
        expect(focused()).toBe("Move C down");
        await press("Delete A");
        expect(focused()).toBe("Edit B");
        await press("Delete B");
        expect(focused()).toBe("Edit C");
        await press("Delete C");
        expect(focused()).toBe("Add field");
    });

    it("starts with the settings", () => {
        const app = mountApp();
        expect(app.get("h2").text()).toBe("Settings");
        expect(app.find('[aria-label="Close"]').exists()).toBe(false);
    });

    it("can leave the settings when they are opened to change something", async () => {
        const app = await readyApp();
        await button(app, "Settings").trigger("click");
        expect(input(app, "Author").element.value).toBe("anna");
        await app.get('dialog footer button[type="button"]').trigger("click");
        expect(app.find("dialog").exists()).toBe(false);
    });

    it("asks before it discards the config, then starts again with the settings", async () => {
        const confirm = vi.fn(() => false);
        vi.stubGlobal("confirm", confirm);
        const app = await readyApp();

        await addText(app, "a", "A");
        await button(app, "New").trigger("click");
        expect(app.findAll(".field")).toHaveLength(1);

        confirm.mockReturnValue(true);
        await button(app, "New").trigger("click");
        expect(app.findAll(".field")).toHaveLength(0);
        expect(input(app, "Author").element.value).toBe("");
        expect(app.find('[aria-label="Close"]').exists()).toBe(false);
    });
});
