import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../../src/App.vue";
import { writeSchema } from "../../src/storage/writeSchema";
import { stubStorage } from "../storage/stubStorage";
import { bool, config, range } from "../validation/builders";
import { button, errors, input } from "./form";

const KEY = "config-ui-builder";
const stored = () => JSON.parse(localStorage.getItem(KEY)!).config;
const put = (value: object) => localStorage.setItem(KEY, JSON.stringify({ format: 1, config: value }));

describe("storage of the app", () => {
    let app: VueWrapper;
    const start = () => (app = mount(App, { attachTo: document.body }));

    afterEach(() => {
        app.unmount();
        document.body.innerHTML = "";
        localStorage.clear();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    async function openImport() {
        if (!app.find('input[type="file"]').exists()) {
            await button(app, "Import").trigger("click");
        }
    }

    async function paste(text: string) {
        await openImport();
        await input(app, "Schema").setValue(text);
        await app.get("dialog form").trigger("submit");
        await flushPromises();
    }

    async function pick(text: string) {
        await openImport();
        const file = app.get<HTMLInputElement>('input[type="file"]');
        Object.defineProperty(file.element, "files", { value: [new File([text], "a.json")], configurable: true });
        await file.trigger("change");
        await app.get("dialog form").trigger("submit");
        await flushPromises();
    }

    it("stores every change and shows it again after a reload, without the settings dialog", async () => {
        start();
        await input(app, "Author").setValue("anna");
        await input(app, "Name").setValue("my_config");
        await app.get("dialog form").trigger("submit");
        await flushPromises();
        expect(stored()).toMatchObject({ author: "anna", name: "my_config" });

        app.unmount();
        start();
        expect(app.find("dialog").exists()).toBe(false);
        expect(app.text()).toContain("My Config");
    });

    it("tells about unreadable data and starts empty", () => {
        localStorage.setItem(KEY, "{");
        const alert = vi.fn();
        vi.stubGlobal("alert", alert);
        start();
        expect(alert).toHaveBeenCalledWith(expect.stringContaining("could not be read"));
        expect(input(app, "Author").element.value).toBe("");
    });

    it("keeps a hint while the browser does not save", async () => {
        const stored = JSON.stringify({ format: 1, config: config([]) });
        stubStorage({
            getItem: () => stored,
            setItem: () => {
                throw new Error("full");
            },
        });
        start();
        expect(app.find('[role="status"]').text()).toBe("");
        await button(app, "Add a language").trigger("click");
        await input(app, "Language code").setValue("de");
        await app.get("dialog form").trigger("submit");
        await flushPromises();
        expect(app.get('[role="status"]').text()).toContain("Use Export to keep it");
    });

    it("imports a file twice, and asks before it replaces elements", async () => {
        const confirm = vi.fn(() => false);
        vi.stubGlobal("confirm", confirm);
        start();
        const schema = writeSchema(config([bool("debug", { label: { en: "Debug" } })]));

        // Nothing to lose at first, and the import ends the first dialog.
        await pick(schema);
        expect(confirm).not.toHaveBeenCalled();
        expect(app.find("dialog").exists()).toBe(false);
        expect(stored().children).toHaveLength(1);

        const id = stored().children[0].id;
        await pick(schema);
        expect(confirm).toHaveBeenCalledWith("Replace the current config?");
        expect(stored().children[0].id).toBe(id);

        confirm.mockReturnValue(true);
        await pick(schema);
        expect(stored().children[0].id).not.toBe(id);
    });

    it("keeps the config when a file cannot be read, and says why", async () => {
        put(config([bool("a")]));
        const alert = vi.fn();
        vi.stubGlobal("alert", alert);
        start();
        await pick("{");
        expect(errors(app, "File")).toBe("This cannot be imported. The file is not JSON.");
        expect(alert).not.toHaveBeenCalled();
        expect(stored().children).toHaveLength(1);
    });

    it("imports a pasted schema", async () => {
        start();
        await app.get("dialog footer button:not(.primary)").trigger("click");
        await paste(`\n ${writeSchema(config([bool("debug", { label: { en: "Debug" } })]))}\n`);
        expect(app.find("dialog").exists()).toBe(false);
        expect(stored().children).toMatchObject([{ key: "debug" }]);
    });

    it("keeps the pasted text after an error", async () => {
        put(config([bool("a")]));
        start();
        await paste("no json");
        expect(errors(app, "Schema")).toBe("This cannot be imported. The file is not JSON.");
        expect(input(app, "Schema").element.value).toBe("no json");
    });

    it("goes back to the settings of the first run on Cancel", async () => {
        start();
        await app.get("dialog footer button:not(.primary)").trigger("click");
        await app
            .get("dialog")
            .findAll("button")
            .find((b) => b.text() === "Cancel")!
            .trigger("click");
        await flushPromises();
        expect(app.get("dialog h2").text()).toBe("Settings");
    });

    it("keeps an imported language when its last text goes", async () => {
        start();
        await pick(writeSchema(config([bool("a", { label: { en: "A", de: "B" } })])));
        expect(stored().languages).toEqual(["de"]);
    });

    it("shows a date in English for a language that has no valid code", async () => {
        put(config([range("day", { default: "2027-01-31", label: { en: "Day", "x!": "Q" } })]));
        start();
        await input(app, "Preview language").setValue("x!");
        await flushPromises();
        expect(app.get<HTMLInputElement>(".date-box").element.value).toBe("1/31/2027");
        expect(app.text()).toContain("Q");
    });

    it("exports the schema as a file", async () => {
        put(config([bool("a")]));
        start();
        const blobs: Blob[] = [];
        vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => {
            blobs.push(blob as Blob);
            return "blob:1";
        });
        const names: string[] = [];
        vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
            names.push(this.download);
        });
        await button(app, "Export").trigger("click");
        expect(names).toEqual([]);
        expect(app.get("pre").text()).toBe(writeSchema(config([bool("a")])));
        await button(app, "Export file").trigger("click");
        expect(names).toEqual(["anna-example.json"]);
        expect(await blobs[0]!.text()).toBe(writeSchema(config([bool("a")])));
    });

    it("shows the problems instead of a file", async () => {
        put(config([]));
        start();
        await button(app, "Export").trigger("click");
        expect(app.get("dialog").text()).toContain("The config has no fields, groups or pages.");
    });

    it("asks for a newer browser instead of failing at Import and Export", async () => {
        put(config([bool("debug", { label: { en: "Debug" } })]));
        const alert = vi.fn();
        vi.stubGlobal("alert", alert);
        const schema = writeSchema(config([]));
        const { rawJSON } = JSON;
        delete (JSON as { rawJSON?: unknown }).rawJSON;
        try {
            start();
            await button(app, "Export").trigger("click");
            await pick(schema);
        } finally {
            JSON.rawJSON = rawJSON;
        }
        const message = "Import and Export need a newer browser: Chrome or Edge 114, Firefox 135, or later.";
        expect(alert.mock.calls).toEqual([[message], [message]]);
    });
});
