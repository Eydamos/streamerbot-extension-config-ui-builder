<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";
import CodeDialog from "./components/code/CodeDialog.vue";
import FieldDialog from "./components/editor/FieldDialog.vue";
import GroupDialog from "./components/editor/GroupDialog.vue";
import PageDialog from "./components/editor/PageDialog.vue";
import SettingsDialog from "./components/editor/SettingsDialog.vue";
import IconButton from "./components/IconButton.vue";
import ImportDialog from "./components/ImportDialog.vue";
import ConfigPreview from "./components/preview/ConfigPreview.vue";
import { duplicateNode } from "./model/duplicate";
import {
    allowedKinds,
    findNode,
    insertNode,
    migrateIntoPage,
    moveNode,
    newConfig,
    parentOf,
    removeNode,
    saveNode,
    shiftNode,
} from "./model/edit";
import { createHistory } from "./model/history";
import { LIBRARY_VERSION } from "./model/library";
import { removeCulture } from "./model/localized";
import type { Config, Field, Group, Page } from "./model/types";
import { loadConfig, storeConfig } from "./storage/browserStore";
import { download } from "./storage/download";
import { readSchema } from "./storage/readSchema";
import { fileName, writeSchema } from "./storage/writeSchema";
import { validateConfig } from "./validation/validateConfig";

type OpenDialog =
    | { name: "code" }
    | { name: "import"; firstRun?: boolean; error?: string }
    | { name: "settings"; firstRun?: boolean }
    | { name: "field"; field?: Field; parentId?: string }
    | { name: "group"; group?: Group; parentId?: string }
    | { name: "page"; page?: Page; parentId?: string; migrate?: boolean };

const stored = loadConfig();
const config = reactive<Config>(stored.config ?? newConfig());
const notSaved = ref(!!stored.unavailable);
// A config without author or name starts with its settings, because both are required.
const open = ref<OpenDialog | undefined>(
    config.author && config.name ? undefined : { name: "settings", firstRun: true },
);
// What the preview shows: the chosen page, and the groups to open because they are new or linked to.
const page = ref<string>();
const opened = ref<Record<string, boolean>>({});

const history = createHistory();
const can = reactive({ undo: false, redo: false });

function add(parentId?: string) {
    const { fields, group } = allowedKinds(config, parentId);
    open.value = fields || group ? { name: "field", parentId } : { name: "page", parentId };
}

function addContainer(kind: "group" | "page") {
    const { parentId } = open.value as { parentId?: string };
    open.value = { name: kind, parentId };
}

function edit(id: string) {
    const node = findNode(config, id)!;
    if (node.kind === "page") {
        open.value = { name: "page", page: node };
    } else if (node.kind === "group") {
        open.value = { name: "group", group: node };
    } else {
        open.value = { name: "field", field: node };
    }
}

// Brings a page or group into view, so that its plus can be used.
function show(id: string) {
    const node = findNode(config, id)!;
    if (node.kind === "page") {
        page.value = id;
    } else {
        page.value = parentOf(config, id)?.id ?? page.value;
        opened.value = { [id]: true };
    }
    open.value = undefined;
}

function storeField(field: Field) {
    saveNode(config, field, (open.value as { parentId?: string }).parentId);
    open.value = undefined;
}

function storeGroup(group: Group) {
    const isNew = !findNode(config, group.id);
    saveNode(config, group, (open.value as { parentId?: string }).parentId);
    // A new group is open. After a change the group shows as the window would.
    opened.value = { [group.id]: isNew || group.expanded };
    open.value = undefined;
}

async function storePage(saved: Page) {
    const { parentId, migrate } = open.value as { parentId?: string; migrate?: boolean };
    const isNew = !findNode(config, saved.id);
    if (migrate) {
        migrateIntoPage(config, saved);
    } else {
        saveNode(config, saved, parentId);
    }
    if (isNew) {
        page.value = saved.id;
    }
    open.value = undefined;
    // The button that opened the dialog is gone.
    if (migrate) {
        await nextTick();
        document.querySelector<HTMLElement>(".nav-item.selected .nav-button")?.focus();
    }
}

function remove(id: string) {
    const node = findNode(config, id)!;
    if (!("children" in node) || !node.children.length || window.confirm("Delete it with everything in it?")) {
        removeNode(config, id);
    }
}

function relocate(id: string, parentId: string | undefined, index: number) {
    const node = findNode(config, id)!;
    const losesSubtitle = node.kind === "page" && node.subtitle && parentId === undefined && parentOf(config, id);
    if (!losesSubtitle || window.confirm("A page on the top level has no subtitle. Move it and remove the subtitle?")) {
        moveNode(config, id, parentId, index);
    }
}

function addLanguage(culture: string) {
    config.languages = [...(config.languages ?? []), culture];
}

function removeLanguage(culture: string) {
    if (window.confirm(`Delete the language '${culture}' and all its texts?`)) {
        removeCulture(config, culture);
    }
}

function applySettings(settings: Partial<Config>) {
    Object.assign(config, settings);
    open.value = undefined;
}

// Object.assign alone keeps what only the old config has, such as a title, and the old order of the keys.
function fill(next: Config) {
    Object.keys(config).forEach((key) => Reflect.deleteProperty(config, key));
    Object.assign(config, next);
}

function replaceConfig(next: Config) {
    fill(next);
    page.value = undefined;
    opened.value = {};
}

function startNew() {
    if (window.confirm("Discard the current config?")) {
        replaceConfig(newConfig());
        open.value = { name: "settings", firstRun: true };
    }
}

// Both keep the exact digits of numbers with JSON functions that older browsers do not have.
function browserCanExchange() {
    const can = "rawJSON" in JSON;
    if (!can) {
        window.alert("Import and Export need a newer browser: Chrome or Edge 114, Firefox 135, or later.");
    }
    return can;
}

function closeImport() {
    const { firstRun } = open.value as { firstRun?: boolean };
    open.value = firstRun ? { name: "settings", firstRun } : undefined;
}

function importSchema(text: string) {
    if (!browserCanExchange()) {
        return;
    }
    const dialog = open.value as { error?: string };
    const result = readSchema(text);
    dialog.error = "error" in result ? `This cannot be imported. ${result.error}` : undefined;
    if ("error" in result) {
        return;
    }
    const hasContent = config.children.length || config.title || config.languages?.length;
    if (!hasContent || window.confirm("Replace the current config?")) {
        replaceConfig(result.config);
        open.value = undefined;
    }
}

function exportSchema() {
    if (!browserCanExchange()) {
        return;
    }
    // The code dialog lists the problems.
    if (validateConfig(config).length) {
        open.value = { name: "code" };
    } else {
        download(fileName(config), writeSchema(config));
    }
}

function updateCan() {
    can.undo = history.canUndo();
    can.redo = history.canRedo();
}

// A config without author or name is not a state to go back to.
function remember() {
    if (config.author && config.name) {
        history.record(JSON.stringify(config));
        updateCan();
    }
}

function travel(direction: "undo" | "redo") {
    const state = history[direction]();
    if (state) {
        fill(JSON.parse(state));
        updateCan();
    }
}

function shortcut(event: KeyboardEvent) {
    const key = event.key.toLowerCase();
    if (
        !(event.ctrlKey || event.metaKey) ||
        event.altKey ||
        (key !== "z" && key !== "y") ||
        // In a field that can be written, the browser undoes the typing.
        (event.target as Element).matches("input:not([readonly]), textarea:not([readonly]), select") ||
        document.querySelector("dialog[open]")
    ) {
        return;
    }
    event.preventDefault();
    travel(key === "y" || event.shiftKey ? "redo" : "undo");
}

remember();
watch(
    config,
    () => {
        notSaved.value = !storeConfig(config);
        remember();
    },
    { deep: true },
);

onMounted(() => window.addEventListener("keydown", shortcut));
onBeforeUnmount(() => window.removeEventListener("keydown", shortcut));

// An alert, because a notice on the page would be behind the first dialog.
onMounted(() => {
    if (stored.broken) {
        window.alert("The saved config could not be read. A copy stays in the browser storage. You start empty.");
    }
});
</script>

<template>
    <header class="app-header">
        <h1>Config UI Builder (library {{ LIBRARY_VERSION }})</h1>
        <div class="actions">
            <IconButton icon="arrow_undo" label="Undo" :disabled="!can.undo" @click="travel('undo')" />
            <IconButton icon="arrow_redo" label="Redo" :disabled="!can.redo" @click="travel('redo')" />
            <button type="button" @click="startNew">New</button>
            <button type="button" @click="open = { name: 'import' }">Import</button>
            <button type="button" @click="exportSchema">Export</button>
            <button type="button" @click="open = { name: 'settings' }">Settings</button>
            <button type="button" @click="open = { name: 'code' }">Show code</button>
        </div>
    </header>
    <p role="status" class="not-saved">
        {{ notSaved ? "The config is not saved in this browser. Use Export to keep it." : "" }}
    </p>
    <main>
        <ConfigPreview
            v-model:page="page"
            :config="config"
            :opened="opened"
            @add="add"
            @add-page="open = { name: 'page', parentId: $event }"
            @migrate="open = { name: 'page', migrate: true }"
            @edit="edit"
            @remove="remove"
            @duplicate="(id) => duplicateNode(config, id)"
            @insert="(node, parentId, index) => insertNode(config, node, parentId, index)"
            @move="(id, offset) => shiftNode(config, id, offset)"
            @relocate="relocate"
            @add-language="addLanguage"
            @remove-language="removeLanguage"
        />
    </main>
    <footer class="shortcuts">
        <ul>
            <li><kbd>Ctrl</kbd>+<kbd>C</kbd> copies the element under the mouse</li>
            <li><kbd>Ctrl</kbd>+<kbd>V</kbd> shows the copy, a click places it</li>
            <li><kbd>Ctrl</kbd>+<kbd>Z</kbd> undoes the last change</li>
            <li><kbd>Ctrl</kbd>+<kbd>Y</kbd> redoes it</li>
            <li><kbd>Esc</kbd> cancels</li>
        </ul>
    </footer>
    <CodeDialog
        v-if="open?.name === 'code'"
        :config="config"
        @settings="open = { name: 'settings' }"
        @node="edit"
        @show="show"
        @close="open = undefined"
    />
    <SettingsDialog
        v-else-if="open?.name === 'settings'"
        :config="config"
        :first-run="open.firstRun"
        @import="open = { name: 'import', firstRun: true }"
        @save="applySettings"
        @close="open = undefined"
    />
    <ImportDialog v-else-if="open?.name === 'import'" :error="open.error" @text="importSchema" @close="closeImport" />
    <FieldDialog
        v-else-if="open?.name === 'field'"
        :config="config"
        :field="open.field"
        :allowed="open.field ? undefined : allowedKinds(config, open.parentId)"
        @save="storeField"
        @container="addContainer"
        @close="open = undefined"
    />
    <GroupDialog
        v-else-if="open?.name === 'group'"
        :config="config"
        :group="open.group"
        @save="storeGroup"
        @close="open = undefined"
    />
    <PageDialog
        v-else-if="open?.name === 'page'"
        :config="config"
        :page="open.page"
        :parent-id="open.parentId"
        @save="storePage"
        @close="open = undefined"
    />
</template>
