<script setup lang="ts">
import type { Group } from "../../model/types";
import { usePreview, useText } from "./context";
import NodeList from "./NodeList.vue";
import NodeTools from "./NodeTools.vue";

defineProps<{ group: Group; parentId?: string }>();
const preview = usePreview();
const text = useText();
</script>

<template>
    <div
        class="group"
        :class="{
            dragged: preview.drag.dragged.value === group.id,
            invalid: preview.problem(group.id),
            'drop-target': preview.drag.isTarget(group.id),
        }"
        :data-id="group.id"
        :data-parent="parentId ?? ''"
        :title="preview.problem(group.id)"
    >
        <div class="group-head" @dragover="preview.drag.overItem($event, group, parentId, preview.isOpen(group))">
            <button
                type="button"
                class="group-toggle"
                :aria-expanded="preview.isOpen(group)"
                @click="preview.toggle(group)"
            >
                <span>{{ text(group.title) }}</span>
                <span v-if="group.help" class="help">{{ text(group.help) }}</span>
            </button>
            <input
                v-if="group.switch"
                type="checkbox"
                role="switch"
                class="toggle"
                :aria-label="`Switch of ${text(group.title)}`"
                :checked="group.switch.defaultOn"
                disabled
            />
            <span class="chevron" aria-hidden="true">{{ preview.isOpen(group) ? "˄" : "˅" }}</span>
        </div>
        <span v-if="preview.problem(group.id)" class="sr-only">{{ preview.problem(group.id) }}</span>
        <NodeTools :node="group" />
        <div
            v-if="preview.isOpen(group)"
            class="group-body"
            :class="{ off: group.switch && !group.switch.defaultOn }"
            @dragover="preview.drag.overList($event, group.id)"
        >
            <NodeList :parent-id="group.id" :add-label="`Add to ${text(group.title)}`" />
        </div>
    </div>
</template>
