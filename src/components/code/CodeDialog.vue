<script setup lang="ts">
import { computed } from "vue";
import { generateAction } from "../../codegen/generate";
import type { Config } from "../../model/types";
import { type Problem, validateConfig } from "../../validation/validateConfig";
import ModalDialog from "../ModalDialog.vue";
import CodeBlock from "./CodeBlock.vue";

const props = defineProps<{ config: Config }>();
const emit = defineEmits<{ close: []; settings: []; node: [id: string]; show: [id: string] }>();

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
        <CodeBlock v-else :code="code" />
    </ModalDialog>
</template>
