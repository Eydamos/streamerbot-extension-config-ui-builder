import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { copyText } from "../../src/components/code/copyText";

describe("copyText", () => {
    const execCommand = vi.fn(() => true);
    let source: HTMLElement;

    beforeEach(() => {
        document.body.innerHTML = "<pre>the code</pre>";
        source = document.querySelector("pre")!;
        document.execCommand = execCommand;
        window.getSelection()!.removeAllRanges();
    });

    afterEach(() => {
        execCommand.mockReset().mockReturnValue(true);
        vi.unstubAllGlobals();
    });

    it("uses the clipboard API", async () => {
        const writeText = vi.fn(() => Promise.resolve());
        vi.stubGlobal("navigator", { clipboard: { writeText } });
        expect(await copyText("the code", source)).toBe(true);
        expect(writeText).toHaveBeenCalledWith("the code");
        expect(execCommand).not.toHaveBeenCalled();
    });

    it("selects the text and copies it without a clipboard API", async () => {
        vi.stubGlobal("navigator", {});
        expect(await copyText("the code", source)).toBe(true);
        expect(window.getSelection()!.toString()).toBe("the code");
        expect(execCommand).toHaveBeenCalledWith("copy");
    });

    it("reports a failure and keeps the text selected", async () => {
        vi.stubGlobal("navigator", { clipboard: { writeText: () => Promise.reject(new Error("denied")) } });
        execCommand.mockImplementation(() => {
            throw new Error("unsupported");
        });
        expect(await copyText("the code", source)).toBe(false);
        expect(window.getSelection()!.toString()).toBe("the code");
    });
});
