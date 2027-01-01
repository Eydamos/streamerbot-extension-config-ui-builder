<script setup lang="ts">
import { useTemplateRef } from "vue";

const emit = defineEmits<{ file: [text: string] }>();
const input = useTemplateRef("input");

async function read() {
    const [file] = input.value!.files!;
    if (!file) {
        return;
    }
    let text: string;
    try {
        text = await file.text();
    } catch {
        // The file can be moved or locked after the choice.
        window.alert("This file cannot be imported. It could not be read.");
        return;
    } finally {
        // Without this, the same file gives no change the next time.
        input.value!.value = "";
    }
    emit("file", text);
}
</script>

<template>
    <button type="button" @click="input!.click()">Import</button>
    <input ref="input" type="file" accept=".json,application/json" hidden @change="read" />
</template>
