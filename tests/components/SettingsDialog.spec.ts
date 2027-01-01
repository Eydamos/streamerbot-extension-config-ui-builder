import { mount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import SettingsDialog from "../../src/components/editor/SettingsDialog.vue";
import { newConfig } from "../../src/model/edit";
import type { Config } from "../../src/model/types";
import { button, description, errors, input, isRequired } from "./form";

const open = (config: Config = newConfig(), firstRun = false) =>
    mount(SettingsDialog, { props: { config, firstRun }, attachTo: document.body });
const names = ["Author", "Name", "Title", "Version", "Required library"];

describe("SettingsDialog", () => {
    afterEach(() => {
        document.body.innerHTML = "";
    });

    it("marks the required inputs, explains each input and starts on the first", () => {
        const dialog = open();
        expect(names.map((name) => isRequired(dialog, name))).toEqual([true, true, false, false, false]);
        for (const name of names) {
            expect(description(dialog, name), name).not.toBe("");
        }
        expect(document.activeElement).toBe(input(dialog, "Author").element);
    });

    it("has Save as the primary button before Cancel", () => {
        const buttons = open().findAll("footer button");
        expect(buttons.map((b) => b.text())).toEqual(["Save", "Cancel"]);
        expect(buttons[0]!.classes()).toContain("primary");
    });

    it("cannot be left on the first run without saving", async () => {
        const dialog = open(newConfig(), true);
        expect(dialog.findAll("footer button, header button").map((b) => b.text())).toEqual(["Save", "Import"]);
        const element = dialog.get("dialog").element;
        const cancel = new Event("cancel", { cancelable: true });
        element.dispatchEvent(cancel);
        expect(cancel.defaultPrevented).toBe(true);
        // A browser can close the dialog anyway, for example on a second Esc.
        element.close();
        await new Promise((resolve) => setTimeout(resolve));
        expect(element.open).toBe(true);
        expect(dialog.emitted("close")).toBeUndefined();
    });

    it("shows the values", () => {
        const dialog = open({ ...newConfig(), author: "anna", name: "my_config", title: { en: "T" } });
        const values = ["Author", "Name", "Title", "Version", "Required library"].map(
            (label) => input(dialog, label).element.value,
        );
        expect(values).toEqual(["anna", "my_config", "T", "1.0.0", "0.5.0"]);
    });

    it("saves the settings, an empty title is unset", async () => {
        const dialog = open();
        await input(dialog, "Author").setValue("anna");
        await input(dialog, "Name").setValue("my_config");
        await dialog.get("form").trigger("submit");
        expect(dialog.emitted("save")).toEqual([
            [{ author: "anna", name: "my_config", title: undefined, version: "1.0.0", requireLibrary: "0.5.0" }],
        ]);
    });

    it("keeps the dialog open with an invalid name, and cancels", async () => {
        const dialog = open();
        await input(dialog, "Author").setValue("anna");
        await input(dialog, "Name").setValue("My Config");
        await dialog.get("form").trigger("submit");
        expect(dialog.emitted("save")).toBeUndefined();
        expect(errors(dialog, "Name")).toContain("is invalid");
        await button(dialog, "Cancel").trigger("click");
        expect(dialog.emitted("close")).toHaveLength(1);
    });
});
