<script setup lang="ts">
import { computed, useId, type Component } from "vue";
import type { Field, FieldKind } from "../../model/types";
import ChoicePreview from "./fields/ChoicePreview.vue";
import NumberPreview from "./fields/NumberPreview.vue";
import TextPreview from "./fields/TextPreview.vue";
import TimePreview from "./fields/TimePreview.vue";
import { iconSource } from "../icons";
import { useText } from "./context";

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
const text = useText();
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
            {{ text(field.label) }} <span v-if="!field.optional" class="required">*</span>
        </label>
        <div class="input-row">
            <component :is="CONTROLS[field.kind]" :id="id" :field="field" />
            <span v-if="clearable" class="clear" aria-hidden="true">
                <img :src="iconSource('dismiss')" alt="" />
            </span>
        </div>
        <p v-if="field.help" class="help">{{ text(field.help) }}</p>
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
            <label class="field-label" :for="id">{{ text(field.label) }}</label>
            <p v-if="field.help" class="help">{{ text(field.help) }}</p>
        </div>
    </div>
</template>
