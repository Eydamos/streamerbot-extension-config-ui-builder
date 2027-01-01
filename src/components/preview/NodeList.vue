<script setup lang="ts">
import { computed } from "vue";
import { findNode, parentOf } from "../../model/edit";
import type { Field } from "../../model/types";
import IconButton from "../IconButton.vue";
import { usePreview, useText } from "./context";
import FieldPreview from "./FieldPreview.vue";
import GroupPreview from "./GroupPreview.vue";
import NodeTools from "./NodeTools.vue";

// The fields and groups of the top level, of a page or of a group. addLabel names the plus button.
const props = defineProps<{ parentId?: string; addLabel: string }>();
const preview = usePreview();
const text = useText();

const entries = computed(() => preview.drag.list(props.parentId));

// A page on the second level can only take fields and groups, so its plus does not ask for attention.
const subpage = computed(() => {
    const id = props.parentId;
    return !!id && findNode(preview.config(), id)!.kind === "page" && !!parentOf(preview.config(), id);
});
</script>

<template>
    <template v-for="{ node, ghost } in entries" :key="ghost ? 'ghost' : node.id">
        <div v-if="ghost" class="field dragged" data-ghost :data-parent="parentId ?? ''">
            <p v-if="node.kind === 'group' || node.kind === 'page'" class="group-ghost">{{ text(node.title) }}</p>
            <FieldPreview v-else :field="node as Field" />
        </div>
        <GroupPreview v-else-if="node.kind === 'group'" :group="node" :parent-id="parentId" />
        <div
            v-else
            class="field"
            :class="{ dragged: preview.drag.dragged.value === node.id, invalid: preview.problem(node.id) }"
            :data-id="node.id"
            :data-parent="parentId ?? ''"
            :title="preview.problem(node.id)"
        >
            <FieldPreview :field="node as Field" />
            <span v-if="preview.problem(node.id)" class="sr-only">{{ preview.problem(node.id) }}</span>
            <NodeTools :node="node" />
        </div>
    </template>
    <IconButton
        icon="add"
        :label="addLabel"
        class="add"
        :class="{ big: !entries.length && !subpage }"
        :data-add="parentId ?? ''"
        @click="preview.add(parentId)"
    />
</template>
