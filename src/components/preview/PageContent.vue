<script setup lang="ts">
import { computed } from "vue";
import type { Page } from "../../model/types";
import { usePreview, useText } from "./context";
import NodeList from "./NodeList.vue";
import NodeTools from "./NodeTools.vue";

const props = defineProps<{ page: Page }>();
const preview = usePreview();
const text = useText();

// A page holds either pages, shown as cards, or fields and groups.
const hasPages = computed(() => props.page.children.some((node) => node.kind === "page"));
const cards = computed(() => preview.drag.list(props.page.id));
</script>

<template>
    <div class="window-body" @dragover="preview.drag.overList($event, page.id)">
        <h2 class="page-title">{{ text(page.title) }}</h2>
        <template v-if="hasPages">
            <div
                v-for="{ node, ghost } in cards"
                :key="ghost ? 'ghost' : node.id"
                class="card"
                :class="{
                    dragged: ghost || preview.drag.dragged.value === node.id,
                    invalid: preview.problem(node.id),
                    'drop-target': preview.drag.isTarget(node.id),
                }"
                :data-id="ghost ? undefined : node.id"
                :data-parent="page.id"
                :title="preview.problem(node.id)"
            >
                <button
                    type="button"
                    class="card-button"
                    @click="preview.select(node.id)"
                    @dragover="preview.drag.overItem($event, node, page.id)"
                >
                    <span>{{ text((node as Page).title) }}</span>
                    <span class="subtitle">{{ text((node as Page).subtitle) }}</span>
                </button>
                <span v-if="preview.problem(node.id)" class="sr-only">{{ preview.problem(node.id) }}</span>
                <NodeTools v-if="!ghost" :node="node" />
            </div>
            <button type="button" class="add-page" :data-add="page.id" @click="preview.addPage(page.id)">
                Add page below
            </button>
        </template>
        <NodeList v-else :parent-id="page.id" :add-label="`Add to ${text(page.title)}`" />
    </div>
</template>
