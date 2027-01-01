<script setup lang="ts">
import { reactive, ref } from "vue";
import CodeDialog from "./components/code/CodeDialog.vue";
import FieldDialog from "./components/editor/FieldDialog.vue";
import GroupDialog from "./components/editor/GroupDialog.vue";
import PageDialog from "./components/editor/PageDialog.vue";
import SettingsDialog from "./components/editor/SettingsDialog.vue";
import ConfigPreview from "./components/preview/ConfigPreview.vue";
import { allowedKinds, findNode, moveNode, newConfig, parentOf, removeNode, saveNode, shiftNode } from "./model/edit";
import { LIBRARY_VERSION } from "./model/library";
import { removeCulture } from "./model/localized";
import type { Config, Field, Group, Page } from "./model/types";

type OpenDialog =
    | { name: "code" }
    | { name: "settings"; firstRun?: boolean }
    | { name: "field"; field?: Field; parentId?: string }
    | { name: "group"; group?: Group; parentId?: string }
    | { name: "page"; page?: Page; parentId?: string };

const config = reactive<Config>(newConfig());
// A new config starts with its settings, because author and name are required.
const open = ref<OpenDialog | undefined>({ name: "settings", firstRun: true });
// What the preview shows: the chosen page, and the groups to open because they are new or linked to.
const page = ref<string>();
const opened = ref<Record<string, boolean>>({});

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

function storePage(saved: Page) {
    const { parentId } = open.value as { parentId?: string };
    const isNew = !findNode(config, saved.id);
    saveNode(config, saved, parentId);
    if (isNew) {
        page.value = saved.id;
    }
    open.value = undefined;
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

function startNew() {
    if (window.confirm("Discard the current config?")) {
        // Object.assign keeps the title, which a new config does not have.
        delete config.title;
        delete config.languages;
        Object.assign(config, newConfig());
        page.value = undefined;
        opened.value = {};
        open.value = { name: "settings", firstRun: true };
    }
}
</script>

<template>
    <header class="app-header">
        <h1>Config UI Builder (library {{ LIBRARY_VERSION }})</h1>
        <div class="actions">
            <button type="button" @click="startNew">New</button>
            <button type="button" @click="open = { name: 'settings' }">Settings</button>
            <button type="button" @click="open = { name: 'code' }">Show code</button>
        </div>
    </header>
    <main>
        <ConfigPreview
            v-model:page="page"
            :config="config"
            :opened="opened"
            @add="add"
            @add-page="open = { name: 'page', parentId: $event }"
            @edit="edit"
            @remove="remove"
            @move="(id, offset) => shiftNode(config, id, offset)"
            @relocate="relocate"
            @add-language="addLanguage"
            @remove-language="removeLanguage"
        />
    </main>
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
        @save="applySettings"
        @close="open = undefined"
    />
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
