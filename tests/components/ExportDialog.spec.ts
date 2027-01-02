import { mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import ExportDialog from "../../src/components/code/ExportDialog.vue";
import { download } from "../../src/storage/download";
import { fileName, writeSchema } from "../../src/storage/writeSchema";
import { config, text } from "../validation/builders";
import { button } from "./form";

vi.mock("../../src/storage/download", () => ({ download: vi.fn() }));

describe("export dialog", () => {
    const valid = config([text("a")]);
    const start = () => mount(ExportDialog, { props: { config: valid }, attachTo: document.body });

    afterEach(() => {
        document.body.innerHTML = "";
        vi.clearAllMocks();
    });

    it("shows the schema without making a file", () => {
        const dialog = start();
        expect(dialog.get("pre").element.textContent).toBe(writeSchema(valid));
        expect(download).not.toHaveBeenCalled();
    });

    it("makes the file on request and stays open", async () => {
        const dialog = start();
        await button(dialog, "Export file").trigger("click");
        expect(download).toHaveBeenCalledExactlyOnceWith(fileName(valid), writeSchema(valid));
        expect(dialog.emitted("close")).toBeUndefined();
    });
});
