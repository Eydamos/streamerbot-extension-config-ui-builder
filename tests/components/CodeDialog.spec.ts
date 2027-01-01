import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { generateAction } from "../../src/codegen/generate";
import CodeDialog from "../../src/components/code/CodeDialog.vue";
import { copyText } from "../../src/components/code/copyText";
import { config, page, text } from "../validation/builders";

vi.mock("../../src/components/code/copyText", () => ({ copyText: vi.fn() }));

const valid = config([text("a")]);
const open = (value = valid) => mount(CodeDialog, { props: { config: value }, attachTo: document.body });
const button = (dialog: ReturnType<typeof open>, name: string) =>
    dialog.findAll("button").find((candidate) => candidate.attributes("aria-label") === name);

describe("CodeDialog", () => {
    afterEach(() => {
        document.body.innerHTML = "";
    });

    it("opens as a modal with the code", () => {
        const dialog = open();
        expect(dialog.get("dialog").element.open).toBe(true);
        expect(dialog.get("pre").element.textContent).toBe(generateAction(valid));
        expect(button(dialog, "Copy")).toBeDefined();
        expect(button(dialog, "Close")).toBeDefined();
    });

    it("puts the icon buttons into the title row and the code block", () => {
        const dialog = open();
        const icon = (button: string) => dialog.get(button + " img").attributes("src");
        expect(icon('header button[aria-label="Close"]')).toBe("./assets/icons/dismiss_20_regular.svg");
        expect(icon('.code-block button[aria-label="Copy"]')).toBe("./assets/icons/clipboard_20_regular.svg");
        expect(dialog.get("pre").find("button").exists()).toBe(false);
    });

    it.each([
        [true, "Copied"],
        [false, "Press Ctrl+C to copy"],
    ])("reports the result %s of copying", async (copied, message) => {
        vi.mocked(copyText).mockResolvedValue(copied);
        const dialog = open();
        await button(dialog, "Copy")!.trigger("click");
        await flushPromises();
        expect(dialog.get('[role="status"]').text()).toBe(message);
    });

    it("removes the success message after its fade, but keeps the failure hint", async () => {
        vi.mocked(copyText).mockResolvedValueOnce(true).mockResolvedValueOnce(false);
        const dialog = open();
        await button(dialog, "Copy")!.trigger("click");
        await flushPromises();
        await dialog.get('[role="status"] .copied').trigger("animationend");
        expect(dialog.get('[role="status"]').text()).toBe("");

        await button(dialog, "Copy")!.trigger("click");
        await flushPromises();
        expect(dialog.find(".copied").exists()).toBe(false);
    });

    it("offers the settings for a problem of a setting only", async () => {
        const dialog = open(config([], { author: "" }));
        const items = dialog.findAll("li");
        expect(items.map((item) => item.find("button").exists())).toEqual([true, false]);
        await items[0]!.get("button").trigger("click");
        expect(dialog.emitted("settings")).toHaveLength(1);
    });

    it("asks to show an empty page, and to edit what has another problem", async () => {
        const dialog = open(config([page("p", []), page("q", [text("Bad")])]));
        const links = dialog.findAll("li button");
        await links[0]!.trigger("click");
        await links[1]!.trigger("click");
        expect(dialog.emitted("show")).toEqual([["p"]]);
        expect(dialog.emitted("node")).toEqual([["Bad"]]);
    });

    it("lists the problems instead of the code", () => {
        const dialog = open(config([]));
        expect(dialog.find("pre").exists()).toBe(false);
        expect(button(dialog, "Copy")).toBeUndefined();
        expect(dialog.get("li").text()).toBe("The config has no fields, groups or pages.");
    });

    it("emits close when the dialog closes, also with Esc", async () => {
        const dialog = open();
        await dialog.get("dialog").trigger("close");
        expect(dialog.emitted("close")).toHaveLength(1);
        await button(dialog, "Close")!.trigger("click");
        await flushPromises();
        expect(dialog.get("dialog").element.open).toBe(false);
        expect(dialog.emitted("close")).toHaveLength(2);
    });
});
