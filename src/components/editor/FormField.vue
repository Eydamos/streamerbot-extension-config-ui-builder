<script setup lang="ts">
import { computed, useId } from "vue";

const props = defineProps<{ label: string; hint: string; errors: string[]; required?: boolean; check?: boolean }>();

const id = useId();
const hintId = `${id}-hint`;
const errorId = `${id}-error`;
const describedby = computed(() => (props.errors.length ? `${hintId} ${errorId}` : hintId));
</script>

<!-- check: a checkbox comes before its label. -->
<template>
    <div class="form-field" :class="{ check }">
        <slot v-if="check" :id="id" :describedby="describedby" />
        <label :for="id">{{ label }} <span v-if="required" class="required" aria-hidden="true">*</span></label>
        <slot v-if="!check" :id="id" :describedby="describedby" />
        <p :id="hintId" class="hint">{{ hint }}</p>
        <div v-if="errors.length" :id="errorId" class="error">
            <p v-for="message in errors" :key="message">{{ message }}</p>
        </div>
    </div>
</template>
