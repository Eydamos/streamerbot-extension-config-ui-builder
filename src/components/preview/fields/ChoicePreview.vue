<script setup lang="ts">
import { computed } from "vue";
import type { ChoiceField, MultiChoiceField } from "../../../model/types";

const props = defineProps<{ field: ChoiceField | MultiChoiceField; id: string }>();

const SEARCH_FROM = 8;

const shown = computed(() => {
    const { field } = props;
    if (field.kind === "multiChoice") {
        return field.default.length ? `${field.default.length} selected` : "";
    }
    return field.options.find((option) => option.value === field.default)?.label.en ?? "";
});
</script>

<template>
    <div v-if="field.kind === 'multiChoice' && field.asList" class="option-list">
        <input
            v-if="field.options.length >= SEARCH_FROM"
            :id="id"
            placeholder="Search"
            aria-label="Search"
            readonly
            tabindex="-1"
        />
        <label v-for="option in field.options" :key="option.value">
            <input type="checkbox" :checked="field.default.includes(option.value)" disabled />
            {{ option.label.en }}
        </label>
    </div>
    <span v-else class="dropdown">
        <input :id="id" :value="shown" readonly tabindex="-1" />
    </span>
</template>
