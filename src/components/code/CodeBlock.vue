<script setup lang="ts">
import { ref, useTemplateRef } from "vue";
import IconButton from "../IconButton.vue";
import { copyText } from "./copyText";

const props = defineProps<{ code: string; wrap?: boolean }>();

const source = useTemplateRef("source");
const status = ref<"" | "copied" | "failed">("");

async function copy() {
    // Removes the message first, so that the fade starts again on each click.
    status.value = "";
    status.value = (await copyText(props.code, source.value!)) ? "copied" : "failed";
}
</script>

<template>
    <div class="code-block">
        <pre ref="source" tabindex="0" :class="{ wrap }">{{ code }}</pre>
        <IconButton icon="clipboard" label="Copy" @click="copy" />
    </div>
    <p role="status">
        <span v-if="status === 'copied'" class="copied" @animationend="status = ''">Copied</span>
        <template v-else-if="status === 'failed'">Press Ctrl+C to copy</template>
    </p>
</template>
