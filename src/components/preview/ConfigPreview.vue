<script setup lang="ts">
import { computed, nextTick, provide, ref, useId, useTemplateRef, watch } from "vue";
import { copyNode } from "../../model/duplicate";
import { childrenOf, findNode, parentOf } from "../../model/edit";
import { resolveText, usedCultures } from "../../model/localized";
import type { Config, ConfigNode, Group, Page } from "../../model/types";
import { validateConfig } from "../../validation/validateConfig";
import IconButton from "../IconButton.vue";
import { CULTURE, PREVIEW } from "./context";
import LanguageDialog from "./LanguageDialog.vue";
import NodeList from "./NodeList.vue";
import PageContent from "./PageContent.vue";
import PageNav from "./PageNav.vue";
import { useCopyPaste } from "./useCopyPaste";
import { useDrag } from "./useDrag";

// page: the chosen page. opened: which groups the user or a new group opened or closed.
const props = defineProps<{ config: Config; page?: string; opened?: Record<string, boolean> }>();
const emit = defineEmits<{
    add: [parentId: string | undefined];
    addPage: [parentId: string | undefined];
    migrate: [];
    edit: [id: string];
    remove: [id: string];
    duplicate: [id: string];
    insert: [node: ConfigNode, parentId: string | undefined, index: number];
    move: [id: string, offset: number];
    relocate: [id: string, parentId: string | undefined, index: number];
    "update:page": [id: string];
    addLanguage: [culture: string];
    removeLanguage: [culture: string];
}>();

const root = useTemplateRef("root");

// A subpage shows in the navigation and as a card. The focus stays on the side of the pressed button.
const side = () => (document.activeElement?.closest(".window-body") ? ".window-body " : "");

function focus(selector: string, within: string) {
    const find = (query: string) => root.value!.querySelector<HTMLElement>(query);
    (find(within + selector) ?? find(selector))?.focus();
}

const action = (id: string, name: string) =>
    `[data-id="${id}"] > .field-actions [data-action="${name}"]:not(:disabled)`;

// The list changes under the pressed button. Without this, keyboard users lose their place.
async function shift(id: string, offset: -1 | 1) {
    const within = side();
    emit("move", id, offset);
    await nextTick();
    const [wanted, other] = offset < 0 ? ["up", "down"] : ["down", "up"];
    focus(root.value!.querySelector(action(id, wanted!)) ? action(id, wanted!) : action(id, other!), within);
}

async function remove(id: string) {
    const parentId = parentOf(props.config, id)?.id;
    const index = childrenOf(props.config, parentId).findIndex((node) => node.id === id);
    const within = side();
    const shown = selected.value?.id;
    emit("remove", id);
    await nextTick();
    // The question before a deletion can be answered with no.
    if (findNode(props.config, id)) {
        return;
    }
    const siblings = childrenOf(props.config, parentId);
    const next = siblings[Math.min(index, siblings.length - 1)];
    // When the chosen page is gone, show a page next to it and not the first one.
    if (shown && !findNode(props.config, shown)) {
        const near = next ?? (parentId ? findNode(props.config, parentId) : undefined);
        if (near?.kind === "page") {
            select(near.id);
            await nextTick();
        }
    }
    focus(next ? action(next.id, "edit") : `[data-add="${parentId ?? ""}"]`, within);
}

async function duplicate(id: string) {
    const parentId = parentOf(props.config, id)?.id;
    const within = side();
    emit("duplicate", id);
    await nextTick();
    const siblings = childrenOf(props.config, parentId);
    const copy = siblings[siblings.findIndex((node) => node.id === id) + 1]!;
    if (copy.kind === "page") {
        select(copy.id);
        await nextTick();
    }
    focus(action(copy.id, "edit"), within);
}

// Which groups are open. The parent adds what a new or changed group, or a link to one, asks for.
const opened = ref<Record<string, boolean>>({ ...props.opened });
watch(
    () => props.opened,
    (asked) => Object.assign(opened.value, asked),
);
const isOpen = (group: Group) => opened.value[group.id] ?? group.expanded;

// The chosen page as long as it exists, else the first one.
const chosen = ref(props.page);
const selected = computed(() => {
    const found = props.page && props.page !== chosen.value ? props.page : chosen.value;
    const node = found === undefined ? undefined : findNode(props.config, found);
    return node?.kind === "page" ? node : (props.config.children.find((child) => child.kind === "page") as Page);
});

function select(id: string) {
    chosen.value = id;
    emit("update:page", id);
}

const problems = computed(() => {
    const byNode = new Map<string, string>();
    for (const { nodeId, message } of validateConfig(props.config)) {
        if (nodeId) {
            byNode.set(nodeId, [byNode.get(nodeId), message].filter(Boolean).join("\n"));
        }
    }
    return byNode;
});

const drag = useDrag(
    () => props.config,
    (id, parentId, index) => emit("relocate", id, parentId, index),
    (node, parentId, index) => {
        emit("insert", node, parentId, index);
        if (node.kind === "page") {
            select(node.id);
        }
    },
);

useCopyPaste(root, drag, (id) => copyNode(props.config, id));

provide(PREVIEW, {
    config: () => props.config,
    drag,
    add: (parentId) => emit("add", parentId),
    addPage: (parentId) => emit("addPage", parentId),
    edit: (id) => emit("edit", id),
    remove,
    duplicate,
    shift,
    isOpen,
    toggle: (group) => (opened.value[group.id] = !isOpen(group)),
    select,
    problem: (id) => problems.value.get(id),
});

const languages = computed(() => usedCultures(props.config));
const languageId = useId();
const culture = ref("en");
const adding = ref(false);
const languageSelect = useTemplateRef("languageSelect");
provide(CULTURE, culture);

// A language that the config no longer has gives English again.
watch(languages, (all) => {
    if (!all.includes(culture.value)) {
        culture.value = "en";
    }
});

function addLanguage(added: string) {
    emit("addLanguage", added);
    culture.value = added;
    adding.value = false;
}

// The button is disabled for English, so the focus moves to the choice.
async function removeLanguage() {
    emit("removeLanguage", culture.value);
    await nextTick();
    if (culture.value === "en") {
        languageSelect.value!.focus();
    }
}

const title = computed(
    () =>
        resolveText(props.config.title, culture.value) ||
        props.config.name
            .split("_")
            .filter(Boolean)
            .map((word) => word[0]!.toUpperCase() + word.slice(1))
            .join(" ") ||
        "Untitled",
);
</script>

<template>
    <div class="preview-language">
        <label :for="languageId">Preview language</label>
        <select :id="languageId" ref="languageSelect" v-model="culture">
            <option v-for="code in ['en', ...languages]" :key="code" :value="code">{{ code }}</option>
        </select>
        <IconButton icon="add" label="Add a language" @click="adding = true" />
        <IconButton
            icon="delete"
            :label="`Delete the language ${culture}`"
            :disabled="culture === 'en'"
            @click="removeLanguage"
        />
    </div>
    <LanguageDialog v-if="adding" :used="languages" @add="addLanguage" @close="adding = false" />
    <section
        ref="root"
        class="window"
        aria-label="Preview"
        @dragover="drag.overWindow($event, !selected)"
        @dragleave="drag.leave"
        @drop.prevent="drag.drop()"
    >
        <div class="window-head">
            <p class="window-title">{{ title }}</p>
            <IconButton
                v-if="!selected && config.children.length"
                icon="document_add"
                label="Migrate config into page"
                @click="emit('migrate')"
            />
        </div>
        <div v-if="selected" class="pages">
            <PageNav :selected="selected" />
            <PageContent :page="selected" />
        </div>
        <div v-else class="window-body">
            <NodeList add-label="Add field" />
        </div>
        <footer>
            <button type="button" class="primary" disabled>Save</button>
            <button type="button" disabled>Cancel</button>
        </footer>
    </section>
</template>
