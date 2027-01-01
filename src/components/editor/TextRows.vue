<script setup lang="ts">
import { computed, useId, useTemplateRef } from "vue";
import type { TextRow } from "../../model/localized";
import IconButton from "../IconButton.vue";

// compact: no visible label and hint. The parent shows the errors and names them with describedby.
const props = defineProps<{
    label: string;
    hint?: string;
    errors?: string[];
    required?: boolean;
    multiline?: boolean;
    compact?: boolean;
    describedby?: string;
}>();
const rows = defineModel<TextRow[]>({ required: true });

const id = useId();
const hintId = `${id}-hint`;
const errorId = `${id}-error`;
const described = computed(() => {
    if (props.compact) {
        return props.describedby;
    }
    return props.errors?.length ? `${hintId} ${errorId}` : hintId;
});
const name = (culture: string) => (culture === "en" ? props.label : `${props.label} (${culture})`);

const root = useTemplateRef("root");

// The language belongs to the config, so the input stays and only its text goes.
function clear(row: TextRow) {
    row.value = "";
    root.value!.querySelector<HTMLElement>(`[data-culture="${row.culture}"]`)!.focus();
}
</script>

<template>
    <div ref="root" class="form-field text-rows">
        <template v-for="row in rows" :key="row.culture">
            <label v-if="!compact" :for="`${id}-${row.culture}`">
                {{ name(row.culture) }}
                <span v-if="required && row.culture === 'en'" class="required" aria-hidden="true">*</span>
            </label>
            <div class="text-row">
                <!-- The inputs of an option have no visible label, so the code stands beside them. -->
                <span v-if="compact && rows.length > 1" class="culture" aria-hidden="true">{{ row.culture }}</span>
                <component
                    :is="multiline ? 'textarea' : 'input'"
                    :id="`${id}-${row.culture}`"
                    :value="row.value"
                    :rows="multiline ? 2 : undefined"
                    :data-culture="row.culture"
                    :placeholder="compact ? name(row.culture) : undefined"
                    :aria-label="compact ? name(row.culture) : undefined"
                    :aria-required="required && row.culture === 'en' ? 'true' : undefined"
                    :aria-describedby="described"
                    @input="row.value = ($event.target as HTMLInputElement).value"
                />
                <IconButton
                    v-if="row.culture !== 'en'"
                    icon="delete"
                    :label="`Clear ${name(row.culture)}`"
                    @click="clear(row)"
                />
            </div>
        </template>
        <p v-if="!compact" :id="hintId" class="hint">{{ hint }}</p>
        <div v-if="errors?.length" :id="errorId" class="error">
            <p v-for="message in errors" :key="message">{{ message }}</p>
        </div>
    </div>
</template>
