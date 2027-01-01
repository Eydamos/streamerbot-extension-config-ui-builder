import { readFileSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import vue from "@vitejs/plugin-vue";
import * as prettier from "prettier";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

const VUE_FILE = "js/vendor/vue.runtime.global.prod.js";
// The license has to travel with every copy of the page.
const LICENSE_FILE = "LICENSE";

// file:// blocks ES modules, so the page loads Vue and the app as classic scripts.
function classicScripts(): Plugin {
    return {
        name: "classic-scripts",
        apply: "build",
        generateBundle() {
            const source = fileURLToPath(
                new URL("./node_modules/vue/dist/vue.runtime.global.prod.js", import.meta.url),
            );
            this.emitFile({ type: "asset", fileName: VUE_FILE, source: readFileSync(source, "utf8") });
            const license = fileURLToPath(new URL(`./${LICENSE_FILE}`, import.meta.url));
            this.emitFile({ type: "asset", fileName: LICENSE_FILE, source: readFileSync(license, "utf8") });
        },
        transformIndexHtml: {
            order: "post",
            handler: (html) =>
                html
                    .replace(
                        /<script type="module" crossorigin/g,
                        `<script defer src="./${VUE_FILE}"></script>\n        <script defer`,
                    )
                    .replace(/ crossorigin/g, ""),
        },
        // The release is meant to be read, so our output gets the same format as the sources.
        async writeBundle({ dir }, bundle) {
            const options = await prettier.resolveConfig(fileURLToPath(import.meta.url), { editorconfig: true });
            for (const name of Object.keys(bundle).filter((file) => file !== VUE_FILE && file !== LICENSE_FILE)) {
                const filepath = join(dir!, name);
                const source = await readFile(filepath, "utf8");
                await writeFile(filepath, await prettier.format(source, { ...options, filepath }));
            }
        },
    };
}

export default defineConfig({
    base: "./",
    plugins: [vue(), classicScripts()],
    build: {
        minify: false,
        cssMinify: false,
        cssCodeSplit: false,
        modulePreload: false,
        rolldownOptions: {
            external: ["vue"],
            output: {
                format: "iife",
                globals: { vue: "Vue" },
                entryFileNames: "js/app.js",
                assetFileNames: (asset) =>
                    asset.names.some((name) => name.endsWith(".css")) ? "css/app.css" : "assets/[name][extname]",
            },
        },
    },
    test: {
        environment: "happy-dom",
        setupFiles: "tests/setup.ts",
        coverage: {
            provider: "v8",
            include: ["src/**/*.{ts,vue}"],
            thresholds: { lines: 90, branches: 90 },
        },
    },
});
