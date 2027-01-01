import { flushPromises, mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import App from "../src/App.vue";

describe("App", () => {
    it("shows the supported library version", () => {
        expect(mount(App).get("h1").text()).toBe("Config UI Builder (library 0.5.0)");
    });

    it("has the title and the actions in a header", () => {
        const header = mount(App).get("header");
        expect(header.find("h1").exists()).toBe(true);
        expect(header.get("button").text()).toBe("Show code");
    });

    it("opens the code dialog again after it was closed", async () => {
        const app = mount(App, { attachTo: document.body });
        expect(app.find("dialog").exists()).toBe(false);

        await app.get("button").trigger("click");
        expect(app.get("dialog").text()).toContain("public class CPHInline");
        await app.get('button[aria-label="Copy"]').trigger("click");
        await flushPromises();
        expect(app.get('[role="status"]').text()).not.toBe("");
        await app.get("dialog").trigger("close");
        expect(app.find("dialog").exists()).toBe(false);

        await app.get("button").trigger("click");
        expect(app.get('[role="status"]').text()).toBe("");
        app.unmount();
    });
});
