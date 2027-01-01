<script setup lang="ts">
import { reactive, ref } from "vue";
import CodeDialog from "./components/code/CodeDialog.vue";
import FieldDialog from "./components/editor/FieldDialog.vue";
import SettingsDialog from "./components/editor/SettingsDialog.vue";
import ConfigPreview from "./components/preview/ConfigPreview.vue";
import { moveNode, newConfig, removeNode, saveField } from "./model/edit";
import { LIBRARY_VERSION } from "./model/library";
import type { Config, Field } from "./model/types";

type OpenDialog = { name: "code" } | { name: "settings"; firstRun?: boolean } | { name: "field"; field?: Field };

const config = reactive<Config>(newConfig());
// A new config starts with its settings, because author and name are required.
const open = ref<OpenDialog | undefined>({ name: "settings", firstRun: true });

function edit(id: string) {
    open.value = { name: "field", field: config.children.find((node) => node.id === id) as Field };
}

function storeField(field: Field) {
    saveField(config, field);
    open.value = undefined;
}

function applySettings(settings: Partial<Config>) {
    Object.assign(config, settings);
    open.value = undefined;
}

function startNew() {
    if (window.confirm("Discard the current config?")) {
        // Object.assign keeps the title, which a new config does not have.
        delete config.title;
        Object.assign(config, newConfig());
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
            :config="config"
            @add="open = { name: 'field' }"
            @edit="edit"
            @remove="removeNode(config, $event)"
            @move="(id, offset) => moveNode(config, id, offset)"
        />
    </main>
    <CodeDialog
        v-if="open?.name === 'code'"
        :config="config"
        @settings="open = { name: 'settings' }"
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
        @save="storeField"
        @close="open = undefined"
    />
</template>
