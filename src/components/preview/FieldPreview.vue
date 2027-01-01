<script setup lang="ts">
import { computed, useId, type Component } from "vue";
import type { Field, FieldKind } from "../../model/types";
import ChoicePreview from "./fields/ChoicePreview.vue";
import NumberPreview from "./fields/NumberPreview.vue";
import TextPreview from "./fields/TextPreview.vue";
import TimePreview from "./fields/TimePreview.vue";

const props = defineProps<{ field: Field }>();

const CONTROLS: Record<Exclude<FieldKind, "bool">, Component> = {
    text: TextPreview,
    integer: NumberPreview,
    decimal: NumberPreview,
    choice: ChoicePreview,
    multiChoice: ChoicePreview,
    time: TimePreview,
    date: TimePreview,
    dateTime: TimePreview,
    duration: TimePreview,
};

const id = useId();
// The window offers to clear an optional field that has a value.
const clearable = computed(() => {
    const { field } = props;
    if (field.kind === "bool" || !field.optional) {
        return false;
    }
    return field.kind === "multiChoice" ? field.default.length > 0 : field.default !== undefined;
});
</script>

<!-- Shows the state right after the window opens. Nothing can be changed here. -->
<template>
    <div v-if="field.kind !== 'bool'">
        <label class="field-label" :for="id">
            {{ field.label.en }} <span v-if="!field.optional" class="required">*</span>
        </label>
        <div class="input-row">
            <component :is="CONTROLS[field.kind]" :id="id" :field="field" />
            <span v-if="clearable" class="clear" aria-hidden="true">
                <img :src="`./assets/icons/dismiss_20_regular.svg`" alt="" />
            </span>
        </div>
        <p v-if="field.help" class="help">{{ field.help.en }}</p>
    </div>
    <div v-else class="bool" :class="{ checkbox: field.asCheckbox }">
        <input
            :id="id"
            type="checkbox"
            :role="field.asCheckbox ? undefined : 'switch'"
            :class="{ toggle: !field.asCheckbox }"
            :checked="field.default"
            disabled
        />
        <div>
            <label class="field-label" :for="id">{{ field.label.en }}</label>
            <p v-if="field.help" class="help">{{ field.help.en }}</p>
        </div>
    </div>
</template>
