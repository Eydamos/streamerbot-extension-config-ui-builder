<script setup lang="ts">
import { computed } from "vue";
import type { Draft } from "../draft";
import FormField from "../FormField.vue";

const draft = defineModel<Draft>({ required: true });
defineProps<{ errors: (property: string) => string[] }>();

const type = computed(() => (draft.value.kind === "dateTime" ? "datetime-local" : draft.value.kind));
const inputs = [
    { property: "default", label: "Default", hint: "Value that the field starts with. Between minimum and maximum." },
    { property: "min", label: "Minimum", hint: "Earliest allowed value. Empty: no limit." },
    { property: "max", label: "Maximum", hint: "Latest allowed value. Empty: no limit." },
] as const;
</script>

<template>
    <FormField
        v-for="input in inputs"
        :key="input.property"
        v-slot="{ id, describedby }"
        :label="input.label"
        :hint="input.hint"
        :errors="errors(input.property)"
    >
        <input
            :id="id"
            v-model="draft[input.property]"
            :type="type"
            :data-property="input.property"
            :aria-describedby="describedby"
        />
    </FormField>
</template>
