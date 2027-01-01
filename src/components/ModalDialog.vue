<script setup lang="ts">
import { onBeforeUnmount, onMounted, useId, useTemplateRef } from "vue";
import IconButton from "./IconButton.vue";

// locked: the dialog cannot be left, there is no close button and Esc does nothing.
const props = defineProps<{ title: string; locked?: boolean }>();
const emit = defineEmits<{ close: [] }>();

const dialog = useTemplateRef("dialog");
const titleId = useId();

onMounted(() => dialog.value!.showModal());
// Closing an open modal gives the focus back to the element that opened it. The parent removes the dialog
// already, so this close must not reach it. It could close the dialog that follows.
let removing = false;
onBeforeUnmount(() => {
    removing = true;
    dialog.value!.close();
});

function closed() {
    if (removing) {
        return;
    }
    if (props.locked) {
        // A browser closes the dialog on a second Esc, even when "cancel" was stopped.
        dialog.value!.showModal();
    } else {
        emit("close");
    }
}
</script>

<template>
    <dialog ref="dialog" :aria-labelledby="titleId" @cancel="locked && $event.preventDefault()" @close="closed">
        <header>
            <h2 :id="titleId">{{ title }}</h2>
            <IconButton v-if="!locked" icon="dismiss" label="Close" @click="dialog!.close()" />
        </header>
        <slot />
    </dialog>
</template>
