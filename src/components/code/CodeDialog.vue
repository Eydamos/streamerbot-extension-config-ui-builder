<script setup lang="ts">
import { computed, ref, useTemplateRef } from "vue";
import { generateAction } from "../../codegen/generate";
import type { Config } from "../../model/types";
import { type Problem, validateConfig } from "../../validation/validateConfig";
import IconButton from "../IconButton.vue";
import ModalDialog from "../ModalDialog.vue";
import { copyText } from "./copyText";

const props = defineProps<{ config: Config }>();
const emit = defineEmits<{ close: []; settings: []; node: [id: string]; show: [id: string] }>();

const source = useTemplateRef("source");
const status = ref<"" | "copied" | "failed">("");
const problems = computed(() => validateConfig(props.config));
const code = computed(() => (problems.value.length ? "" : generateAction(props.config)));

// An empty page or group gets its content in the preview, not in its dialog.
function open(problem: Problem) {
    if (problem.code === "PageEmpty" || problem.code === "GroupEmpty") {
        emit("show", problem.nodeId!);
    } else {
        emit("node", problem.nodeId!);
    }
}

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
                <button v-if="problem.nodeId" type="button" class="link" @click="open(problem)">
                    {{ problem.message }}
                </button>
                <button v-else-if="problem.property" type="button" class="link" @click="emit('settings')">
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
