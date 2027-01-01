<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from "vue";
import type { Config, Field } from "../../model/types";
import IconButton from "../IconButton.vue";
import FieldPreview from "./FieldPreview.vue";

const props = defineProps<{ config: Config }>();
const emit = defineEmits<{ add: []; edit: [id: string]; remove: [id: string]; move: [id: string, offset: number] }>();

const body = useTemplateRef("body");

function focus(selector: string) {
    body.value!.querySelector<HTMLElement>(selector)?.focus();
}

// The list changes under the pressed button. Without this, keyboard users lose their place.
async function move(id: string, offset: -1 | 1) {
    emit("move", id, offset);
    await nextTick();
    const [wanted, other] = offset < 0 ? ["up", "down"] : ["down", "up"];
    const button = (action: string) => `[data-id="${id}"] [data-action="${action}"]:not(:disabled)`;
    focus(body.value!.querySelector(button(wanted!)) ? button(wanted!) : button(other!));
}

async function remove(index: number) {
    emit("remove", fields.value[index]!.id);
    await nextTick();
    const next = fields.value[Math.min(index, fields.value.length - 1)];
    focus(next ? `[data-id="${next.id}"] [data-action="edit"]` : ".add");
}

// The dragged field and the place where it would land.
const dragged = ref<string>();
const target = ref(0);

function startDrag(event: DragEvent, id: string) {
    const field = (event.target as HTMLElement).closest<HTMLElement>(".field")!;
    // Firefox starts a drag only with data. The own type keeps it out of text inputs.
    event.dataTransfer?.setData("text/x-field", id);
    event.dataTransfer?.setDragImage(field, field.offsetWidth, 0);
    dragged.value = id;
    target.value = fields.value.findIndex((field) => field.id === id);
}

// The place is the number of other fields above the pointer. So the space above the first field counts as first place.
function dragOver(event: DragEvent) {
    if (dragged.value === undefined) {
        return;
    }
    event.preventDefault();
    const others = [...body.value!.querySelectorAll<HTMLElement>(".field")].filter(
        (element) => element.dataset.id !== dragged.value,
    );
    target.value = others.filter((element) => {
        const { top, height } = element.getBoundingClientRect();
        return top + height / 2 < event.clientY;
    }).length;
}

function endDrag() {
    dragged.value = undefined;
}

function dragLeave(event: DragEvent) {
    // Also fires between the children of the window.
    if (!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null)) {
        target.value = fields.value.findIndex((field) => field.id === dragged.value);
    }
}

function drop() {
    const index = fields.value.findIndex((field) => field.id === dragged.value);
    if (index >= 0 && index !== target.value) {
        emit("move", dragged.value!, target.value - index);
    }
    endDrag();
}

// The order on screen: during a drag the field is already at its new place.
const shown = computed(() => {
    const list = [...fields.value];
    const index = list.findIndex((field) => field.id === dragged.value);
    if (index >= 0) {
        list.splice(target.value, 0, ...list.splice(index, 1));
    }
    return list;
});

// shortcut: only fields on the top level, step 5 adds groups and pages.
const fields = computed(() => props.config.children as Field[]);

const title = computed(
    () =>
        props.config.title?.en ||
        props.config.name
            .split("_")
            .filter(Boolean)
            .map((word) => word[0]!.toUpperCase() + word.slice(1))
            .join(" ") ||
        "Untitled",
);
</script>

<template>
    <section class="window" aria-label="Preview" @dragover="dragOver" @dragleave="dragLeave" @drop.prevent="drop">
        <p class="window-title">{{ title }}</p>
        <div ref="body" class="window-body">
            <div
                v-for="(field, index) in shown"
                :key="field.id"
                class="field"
                :class="{ dragged: dragged === field.id }"
                :data-id="field.id"
            >
                <FieldPreview :field="field" />
                <div class="field-actions">
                    <!-- For the mouse. Keyboards and screen readers use the arrows. -->
                    <span
                        class="drag"
                        draggable="true"
                        aria-hidden="true"
                        title="Drag to move"
                        @dragstart="startDrag($event, field.id)"
                        @dragend="endDrag"
                    >
                        <img :src="`./assets/icons/more_vertical_20_regular.svg`" alt="" draggable="false" />
                    </span>
                    <IconButton
                        class="move"
                        icon="arrow_up"
                        :label="`Move ${field.label.en} up`"
                        :disabled="index === 0"
                        data-action="up"
                        @click="move(field.id, -1)"
                    />
                    <IconButton
                        class="move"
                        icon="arrow_down"
                        :label="`Move ${field.label.en} down`"
                        :disabled="index === fields.length - 1"
                        data-action="down"
                        @click="move(field.id, 1)"
                    />
                    <IconButton
                        data-action="edit"
                        icon="edit"
                        :label="`Edit ${field.label.en}`"
                        @click="$emit('edit', field.id)"
                    />
                    <IconButton icon="delete" :label="`Delete ${field.label.en}`" @click="remove(index)" />
                </div>
            </div>
            <IconButton
                icon="add"
                label="Add field"
                class="add"
                :class="{ big: !fields.length }"
                @click="$emit('add')"
            />
        </div>
        <footer>
            <button type="button" class="primary" disabled>Save</button>
            <button type="button" disabled>Cancel</button>
        </footer>
    </section>
</template>
