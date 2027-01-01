// @vitest-environment node
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Window } from "happy-dom";
import { build } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PAGE_ICONS } from "../src/components/icons";

const HINT = "The page could not load. Extract the whole archive, then open index.html again.";

// Prettier does not split literals, so a line that starts with one can be longer.
const LONG_LITERAL = /^\s*(return |\w+: )?(["'`]|\/(?![/*]))/;

describe("build for file://", () => {
    const outDir = mkdtempSync(join(tmpdir(), "builder-dist-"));
    const read = (file: string) => readFileSync(join(outDir, file), "utf8");

    beforeAll(async () => {
        const root = fileURLToPath(new URL("..", import.meta.url));
        await build({ root, logLevel: "silent", build: { outDir, emptyOutDir: true } });
    }, 60_000);

    afterAll(() => rmSync(outDir, { recursive: true, force: true }));

    it("loads only classic deferred scripts with relative paths, Vue first", () => {
        const html = read("index.html");
        expect(html).not.toMatch(/type="module"|crossorigin/);
        const sources = [...html.matchAll(/<script defer src="([^"]+)"/g)].map((match) => match[1]);
        expect(sources).toEqual(["./js/vendor/vue.runtime.global.prod.js", "./js/app.js"]);
        expect(html).toContain('href="./css/app.css"');
    });

    it("indents the injected tags like the rest of the head", () => {
        const indents = [...read("index.html").matchAll(/^( *)<(?:meta|title|script|link)/gm)].map((match) => match[1]);
        expect(new Set(indents)).toEqual(new Set([" ".repeat(8)]));
    });

    it("indents with spaces and keeps our files within 120 columns", () => {
        const own = ["index.html", "css/app.css", "js/app.js"];
        for (const file of own) {
            expect(read(file), file).not.toMatch(/^ *\t/m);
            expect(
                read(file)
                    .split("\n")
                    .filter((line) => line.length > 120 && !LONG_LITERAL.test(line)),
                file,
            ).toEqual([]);
        }
    });

    it("ships the Vue production build unchanged", () => {
        const source = new URL("../node_modules/vue/dist/vue.runtime.global.prod.js", import.meta.url);
        expect(read("js/vendor/vue.runtime.global.prod.js")).toBe(readFileSync(source, "utf8"));
    });

    it("ships the license with the page", () => {
        expect(read("LICENSE")).toBe(readFileSync(new URL("../LICENSE", import.meta.url), "utf8"));
    });

    it("ships the icons as files, not inside the script", () => {
        const pageIcons = Object.values(PAGE_ICONS);
        const names = [
            "dismiss",
            "clipboard",
            "add",
            "arrow_up",
            "arrow_undo",
            "arrow_redo",
            "arrow_down",
            "edit",
            "delete",
            "more_vertical",
            "copy",
            "document_add",
            ...pageIcons,
        ];
        for (const name of names.map((icon) => `${icon}_20_regular`)) {
            expect(read(`assets/icons/${name}.svg`)).toContain('fill="#ffffff"');
        }
        expect(read("assets/icons/LICENSE.txt")).toContain("MIT License");
        expect(read("js/app.js")).not.toContain("<svg");
    });

    it("replaces the load hint with the app", async () => {
        const window = new Window({
            settings: { enableJavaScriptEvaluation: true, suppressInsecureJavaScriptEnvironmentWarning: true },
        });
        window.document.write(read("index.html").replace(/<script[^>]*><\/script>|<link[^>]*>/g, ""));
        const app = () => window.document.querySelector("#app")?.textContent?.trim();
        expect(app()).toBe(HINT);
        window.eval(read("js/vendor/vue.runtime.global.prod.js"));
        window.eval(read("js/app.js"));
        const find = (selector: string) => window.document.querySelector(selector)?.textContent?.trim();
        expect(find("#app h1")).toBe("Config UI Builder (library 0.5.1)");
        const actions = [...window.document.querySelectorAll("#app header button")].map(
            (b) => b.getAttribute("aria-label") ?? b.textContent.trim(),
        );
        expect(actions).toEqual(["Undo", "Redo", "New", "Import", "Export", "Settings", "Show code"]);
        await window.happyDOM.close();
    });
});
