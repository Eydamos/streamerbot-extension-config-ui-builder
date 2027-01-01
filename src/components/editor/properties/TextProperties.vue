<script setup lang="ts">
import type { Draft } from "../draft";
import FormField from "../FormField.vue";

const draft = defineModel<Draft>({ required: true });
defineProps<{ errors: (property: string) => string[] }>();

// v-model would turn the text of a number input into a number.
function readLines(event: Event) {
    const element = event.target as HTMLInputElement;
    draft.value.lines = element.value;
}
</script>

<template>
    <FormField
        v-slot="{ id, describedby }"
        label="Default"
        hint="Text that the field starts with. Not only spaces. Spaces at both ends are removed."
        :errors="errors('default')"
    >
        <textarea v-if="Number(draft.lines) > 1" :id="id" v-model="draft.default" :aria-describedby="describedby" />
        <input v-else :id="id" v-model="draft.default" :aria-describedby="describedby" />
    </FormField>
    <FormField
        v-slot="{ id, describedby }"
        label="Lines"
        hint="Height of the input. A whole number from 1. More than 1 gives a text box with several lines."
        :errors="errors('multiline')"
    >
        <input
            :id="id"
            type="number"
            data-property="lines"
            min="1"
            step="1"
            :value="draft.lines"
            :aria-describedby="describedby"
            @input="readLines"
        />
    </FormField>
</template>
