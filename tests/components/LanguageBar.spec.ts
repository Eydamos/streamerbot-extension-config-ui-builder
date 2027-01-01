import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../../src/App.vue";
import { button, choose, errors, input } from "./form";

describe("languages of the config", () => {
    afterEach(() => {
        document.body.innerHTML = "";
        vi.unstubAllGlobals();
    });

    const submit = async (app: VueWrapper) => {
        await app.get("dialog form").trigger("submit");
        await flushPromises();
    };

    async function ready() {
        const app = mount(App, { attachTo: document.body });
        await input(app, "Author").setValue("anna");
        await input(app, "Name").setValue("my_config");
        await submit(app);
        return app;
    }

    async function addLanguage(app: VueWrapper, code: string) {
        await button(app, "Add a language").trigger("click");
        await input(app, "Language code").setValue(code);
        await submit(app);
    }

    const languages = (app: VueWrapper) =>
        input(app, "Preview language")
            .findAll("option")
            .map((option) => option.text());

    it("adds a language in its own dialog and chooses it", async () => {
        const app = await ready();
        await addLanguage(app, "german");
        expect(errors(app, "Language code")).toContain("is not a language code");
        await input(app, "Language code").setValue("EN");
        await submit(app);
        expect(errors(app, "Language code")).toContain("already");
        await button(app, "Cancel").trigger("click");
        expect(app.find("dialog").exists()).toBe(false);

        await addLanguage(app, "de_ch");
        expect(app.find("dialog").exists()).toBe(false);
        expect(languages(app)).toEqual(["en", "de-CH"]);
        expect(input(app, "Preview language").element.value).toBe("de-CH");
        await button(app, "Settings").trigger("click");
        expect(input(app, "Title (de-CH)").element.value).toBe("");
    });

    it("deletes a language with its texts after a question, and New has English only", async () => {
        const confirm = vi.fn(() => false);
        vi.stubGlobal("confirm", confirm);
        const app = await ready();
        await addLanguage(app, "de");
        await button(app, "Add field").trigger("click");
        await choose(app, "Text");
        await input(app, "Key").setValue("a");
        await input(app, "Label").setValue("Name");
        await input(app, "Label (de)").setValue("Titel");
        await submit(app);

        await button(app, "Delete the language de").trigger("click");
        expect(confirm).toHaveBeenCalledWith("Delete the language 'de' and all its texts?");
        expect(languages(app)).toEqual(["en", "de"]);

        confirm.mockReturnValue(true);
        await button(app, "Delete the language de").trigger("click");
        await flushPromises();
        expect(languages(app)).toEqual(["en"]);
        expect(document.activeElement).toBe(input(app, "Preview language").element);
        await button(app, "Show code").trigger("click");
        expect(app.get("pre").text()).not.toContain("Titel");

        await addLanguage(app, "fr");
        await button(app, "New").trigger("click");
        expect(languages(app)).toEqual(["en"]);
    });
});
