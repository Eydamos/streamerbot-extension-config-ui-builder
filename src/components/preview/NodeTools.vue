<script setup lang="ts">
import { computed } from "vue";
import { childrenOf, parentOf } from "../../model/edit";
import type { ConfigNode } from "../../model/types";
import IconButton from "../IconButton.vue";
import { iconSource } from "../icons";
import { usePreview, useText } from "./context";
import { nodeName } from "./nodeName";

const props = defineProps<{ node: ConfigNode }>();
const preview = usePreview();
const text = useText();

const siblings = computed(() => childrenOf(preview.config(), parentOf(preview.config(), props.node.id)?.id));
const index = computed(() => siblings.value.findIndex((node) => node.id === props.node.id));
const name = computed(() => nodeName(props.node, text));
</script>

<template>
    <div class="field-actions">
        <!-- For the mouse. Keyboards and screen readers use the arrows. -->
        <span
            class="drag"
            draggable="true"
            aria-hidden="true"
            title="Drag to move"
            @dragstart="preview.drag.start($event, node.id)"
            @dragend="preview.drag.end()"
        >
            <img :src="iconSource('more_vertical')" alt="" draggable="false" />
        </span>
        <IconButton
            class="move"
            icon="arrow_up"
            :label="`Move ${name} up`"
            :disabled="index === 0"
            data-action="up"
            @click="preview.shift(node.id, -1)"
        />
        <IconButton
            class="move"
            icon="arrow_down"
            :label="`Move ${name} down`"
            :disabled="index === siblings.length - 1"
            data-action="down"
            @click="preview.shift(node.id, 1)"
        />
        <IconButton data-action="edit" icon="edit" :label="`Edit ${name}`" @click="preview.edit(node.id)" />
        <IconButton icon="copy" :label="`Duplicate ${name}`" @click="preview.duplicate(node.id)" />
        <IconButton icon="delete" :label="`Delete ${name}`" @click="preview.remove(node.id)" />
    </div>
</template>
