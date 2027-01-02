<script setup lang="ts">
import { computed } from "vue";
import type { Config } from "../../model/types";
import { download } from "../../storage/download";
import { fileName, writeSchema } from "../../storage/writeSchema";
import ModalDialog from "../ModalDialog.vue";
import CodeBlock from "./CodeBlock.vue";

const props = defineProps<{ config: Config }>();
const emit = defineEmits<{ close: [] }>();

const schema = computed(() => writeSchema(props.config));
</script>

<template>
    <ModalDialog title="Export" @close="emit('close')">
        <CodeBlock :code="schema" wrap />
        <footer>
            <button type="button" @click="download(fileName(config), schema)">Export file</button>
        </footer>
    </ModalDialog>
</template>
