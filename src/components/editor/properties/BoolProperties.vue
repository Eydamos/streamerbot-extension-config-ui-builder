<script setup lang="ts">
import type { Draft } from "../draft";
import FormField from "../FormField.vue";

const draft = defineModel<Draft>({ required: true });
defineProps<{ errors: (property: string) => string[] }>();
</script>

<template>
    <FormField
        v-slot="{ id, describedby }"
        label="On by default"
        hint="The toggle is on when the window opens for the first time."
        check
        :errors="[]"
    >
        <input :id="id" v-model="draft.defaultOn" type="checkbox" :aria-describedby="describedby" />
    </FormField>
    <FormField
        v-slot="{ id, describedby }"
        label="Show as checkbox"
        hint="A checkbox before the label instead of a switch on the right."
        check
        :errors="[]"
    >
        <input :id="id" v-model="draft.asCheckbox" type="checkbox" :aria-describedby="describedby" />
    </FormField>
</template>
