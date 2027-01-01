<script setup lang="ts">
import type { TextField } from "../../../model/types";

defineProps<{ field: TextField; id: string }>();

// Keeps a huge number from pushing everything else out of reach.
const MAX_ROWS = 20;
</script>

<template>
    <textarea
        v-if="field.multiline"
        :id="id"
        :rows="Math.min(field.multiline, MAX_ROWS)"
        :value="field.default"
        readonly
        tabindex="-1"
    />
    <input v-else :id="id" :value="field.default" readonly tabindex="-1" />
</template>
