<script setup lang="ts">
import type { Draft } from "../draft";
import FormField from "../FormField.vue";
import OptionList from "./OptionList.vue";

const draft = defineModel<Draft>({ required: true });
defineProps<{ errors: (property: string) => string[] }>();

const limits = [
    { property: "minSelected", label: "Minimum selected", hint: "Fewest options to choose. Empty: no limit." },
    { property: "maxSelected", label: "Maximum selected", hint: "Most options to choose. Empty: no limit." },
] as const;
</script>

<template>
    <OptionList v-model="draft.options" :single="draft.kind === 'choice'" :cultures="draft.cultures" :errors="errors" />
    <template v-if="draft.kind === 'multiChoice'">
        <FormField
            v-for="limit in limits"
            :key="limit.property"
            v-slot="{ id, describedby }"
            :label="limit.label"
            :hint="limit.hint"
            :errors="errors(limit.property)"
        >
            <input
                :id="id"
                type="number"
                min="0"
                step="1"
                :value="draft[limit.property]"
                :data-property="limit.property"
                :aria-describedby="describedby"
                @input="draft[limit.property] = ($event.target as HTMLInputElement).value"
            />
        </FormField>
        <FormField
            v-slot="{ id, describedby }"
            label="Show as list"
            hint="Checkboxes instead of a dropdown."
            check
            :errors="[]"
        >
            <input :id="id" v-model="draft.asList" type="checkbox" :aria-describedby="describedby" />
        </FormField>
    </template>
</template>
