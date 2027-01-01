<script setup lang="ts">
import type { NumberField } from "../../../model/types";

defineProps<{ field: NumberField; id: string }>();
</script>

<template>
    <input :id="id" class="number-box" :value="field.default" readonly tabindex="-1" />
    <input
        v-if="field.min !== undefined && field.max !== undefined && !field.noSlider"
        class="slider"
        type="range"
        aria-hidden="true"
        :min="field.min"
        :max="field.max"
        step="any"
        :value="field.default ?? field.min"
        disabled
        tabindex="-1"
    />
</template>
