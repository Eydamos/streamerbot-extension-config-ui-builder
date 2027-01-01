import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import ModalDialog from "../../src/components/ModalDialog.vue";

const open = () =>
    mount(ModalDialog, { props: { title: "Title" }, slots: { default: "<p>content</p>" }, attachTo: document.body });

describe("ModalDialog", () => {
    it("opens as a modal with a labelled title and the content", () => {
        const dialog = open();
        expect(dialog.get("dialog").element.open).toBe(true);
        const title = dialog.get("h2");
        expect(title.text()).toBe("Title");
        expect(dialog.get("dialog").attributes("aria-labelledby")).toBe(title.attributes("id"));
        expect(dialog.get("p").text()).toBe("content");
        dialog.unmount();
    });

    it("emits close for the close button", async () => {
        const dialog = open();
        await dialog.get('[aria-label="Close"]').trigger("click");
        await new Promise((resolve) => setTimeout(resolve));
        expect(dialog.emitted("close")).toHaveLength(1);
        dialog.unmount();
    });

    it("closes before it is removed, so that the focus returns", () => {
        const dialog = open();
        const element = dialog.get("dialog").element;
        dialog.unmount();
        expect(element.open).toBe(false);
        expect(dialog.emitted("close")).toBeUndefined();
    });
});
