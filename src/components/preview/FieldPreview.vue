<script setup lang="ts">
import { useId } from "vue";
import type { Field } from "../../model/types";

defineProps<{ field: Field }>();

const id = useId();
</script>

<!-- Shows the state right after the window opens. Nothing can be changed here. -->
<template>
    <div v-if="field.kind === 'text'">
        <label class="field-label" :for="id">
            {{ field.label.en }} <span v-if="!field.optional" class="required">*</span>
        </label>
        <div class="input-row">
            <textarea
                v-if="field.multiline"
                :id="id"
                :rows="field.multiline"
                :value="field.default"
                readonly
                tabindex="-1"
            />
            <input v-else :id="id" :value="field.default" readonly tabindex="-1" />
            <span v-if="field.optional && field.default" class="clear" aria-hidden="true">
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
