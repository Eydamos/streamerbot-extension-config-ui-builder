<script setup lang="ts">
import type { Draft } from "../draft";
import FormField from "../FormField.vue";

const draft = defineModel<Draft>({ required: true });
defineProps<{ errors: (property: string) => string[] }>();

const inputs = [
    { property: "default", label: "Default", hint: "Value that the field starts with. Between minimum and maximum." },
    { property: "min", label: "Minimum", hint: "Smallest allowed value. Empty: no limit." },
    { property: "max", label: "Maximum", hint: "Largest allowed value. With a minimum, the window shows a slider." },
    {
        property: "step",
        label: "Step",
        hint: "Distance between two values, greater than 0. The default is the minimum (or 0) plus whole steps.",
    },
] as const;

// v-model would turn the text into a number, which rounds long and decimal values.
function read(property: (typeof inputs)[number]["property"], event: Event) {
    draft.value[property] = (event.target as HTMLInputElement).value;
}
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
            type="number"
            :step="draft.kind === 'integer' ? 1 : 'any'"
            :value="draft[input.property]"
            :data-property="input.property"
            :aria-describedby="describedby"
            @input="read(input.property, $event)"
        />
    </FormField>
    <FormField
        v-slot="{ id, describedby }"
        label="No slider"
        hint="Only the number box, also with a minimum and a maximum."
        check
        :errors="[]"
    >
        <input :id="id" v-model="draft.noSlider" type="checkbox" :aria-describedby="describedby" />
    </FormField>
</template>
