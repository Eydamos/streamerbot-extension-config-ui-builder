<script setup lang="ts">
import { ref } from "vue";
import CodeDialog from "./components/code/CodeDialog.vue";
import { EXAMPLE_CONFIG } from "./model/example";
import { LIBRARY_VERSION } from "./model/library";

const showCode = ref(false);
</script>

<template>
    <header class="app-header">
        <h1>Config UI Builder (library {{ LIBRARY_VERSION }})</h1>
        <button type="button" @click="showCode = true">Show code</button>
    </header>
    <CodeDialog v-if="showCode" :config="EXAMPLE_CONFIG" @close="showCode = false" />
</template>
