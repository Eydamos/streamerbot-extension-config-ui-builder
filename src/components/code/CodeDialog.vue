<script setup lang="ts">
import { computed, ref, useTemplateRef } from "vue";
import { generateAction } from "../../codegen/generate";
import type { Config } from "../../model/types";
import { validateConfig } from "../../validation/validateConfig";
import IconButton from "../IconButton.vue";
import ModalDialog from "../ModalDialog.vue";
import { copyText } from "./copyText";

const props = defineProps<{ config: Config }>();
const emit = defineEmits<{ close: []; settings: [] }>();

const source = useTemplateRef("source");
const status = ref<"" | "copied" | "failed">("");
const problems = computed(() => validateConfig(props.config));
const code = computed(() => (problems.value.length ? "" : generateAction(props.config)));

async function copy() {
    // Removes the message first, so that the fade starts again on each click.
    status.value = "";
    status.value = (await copyText(code.value, source.value!)) ? "copied" : "failed";
}
</script>

<template>
    <ModalDialog title="C# code" @close="emit('close')">
        <ul v-if="problems.length">
            <li v-for="(problem, index) in problems" :key="index">
                <button v-if="problem.property && !problem.nodeId" type="button" class="link" @click="emit('settings')">
                    {{ problem.message }}
                </button>
                <template v-else>{{ problem.message }}</template>
            </li>
        </ul>
        <div v-else class="code-block">
            <pre ref="source" tabindex="0">{{ code }}</pre>
            <IconButton icon="clipboard" label="Copy" @click="copy" />
        </div>
        <p role="status">
            <span v-if="status === 'copied'" class="copied" @animationend="status = ''">Copied</span>
            <template v-else-if="status === 'failed'">Press Ctrl+C to copy</template>
        </p>
    </ModalDialog>
</template>
