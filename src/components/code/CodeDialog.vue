<script setup lang="ts">
import { computed, onMounted, ref, useTemplateRef } from "vue";
import { generateAction } from "../../codegen/generate";
import type { Config } from "../../model/types";
import { validateConfig } from "../../validation/validateConfig";
import { copyText } from "./copyText";

const props = defineProps<{ config: Config }>();
const emit = defineEmits<{ close: [] }>();

// Files from public/, as relative paths for file://.
const clipboardIcon = "./assets/icons/clipboard_20_regular.svg";
const dismissIcon = "./assets/icons/dismiss_20_regular.svg";

const dialog = useTemplateRef("dialog");
const source = useTemplateRef("source");
const status = ref<"" | "copied" | "failed">("");
const problems = computed(() => validateConfig(props.config));
const code = computed(() => (problems.value.length ? "" : generateAction(props.config)));

onMounted(() => dialog.value!.showModal());

async function copy() {
    // Removes the message first, so that the fade starts again on each click.
    status.value = "";
    status.value = (await copyText(code.value, source.value!)) ? "copied" : "failed";
}
</script>

<template>
    <dialog ref="dialog" aria-labelledby="code-dialog-title" @close="emit('close')">
        <header>
            <h2 id="code-dialog-title">C# code</h2>
            <button type="button" class="icon-button" aria-label="Close" title="Close" @click="dialog!.close()">
                <img :src="dismissIcon" alt="" />
            </button>
        </header>
        <ul v-if="problems.length">
            <li v-for="(problem, index) in problems" :key="index">{{ problem.message }}</li>
        </ul>
        <div v-else class="code-block">
            <pre ref="source" tabindex="0">{{ code }}</pre>
            <button type="button" class="icon-button" aria-label="Copy" title="Copy" @click="copy">
                <img :src="clipboardIcon" alt="" />
            </button>
        </div>
        <p role="status">
            <span v-if="status === 'copied'" class="copied" @animationend="status = ''">Copied</span>
            <template v-else-if="status === 'failed'">Press Ctrl+C to copy</template>
        </p>
    </dialog>
</template>
