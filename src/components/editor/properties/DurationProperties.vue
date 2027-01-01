<script setup lang="ts">
import { computed, useId } from "vue";
import type { Draft } from "../draft";
import FormField from "../FormField.vue";

const draft = defineModel<Draft>({ required: true });
defineProps<{ errors: (property: string) => string[] }>();

const id = useId();
const inputs = [
    { property: "default", label: "Default" },
    { property: "min", label: "Minimum" },
    { property: "max", label: "Maximum" },
] as const;
const units = computed(() =>
    (
        [
            ["d", "days"],
            ["h", "hours"],
            ["m", "minutes"],
            ["s", "seconds"],
        ] as const
    ).filter(([unit]) => unit !== "d" || draft.value.allowDays),
);

type Part = { property: "default" | "min" | "max"; unit: "d" | "h" | "m" | "s" };

// v-model would turn the text into a number.
function read({ property, unit }: Part, event: Event) {
    draft.value.durations[property][unit] = (event.target as HTMLInputElement).value;
}

// Hidden days would still count, so they move into the hours.
function toggleDays(event: Event) {
    if ((event.target as HTMLInputElement).checked) {
        return;
    }
    for (const { property } of inputs) {
        const parts = draft.value.durations[property];
        if (/^\d+$/.test(parts.d)) {
            parts.h = String(Number(parts.h) + Number(parts.d) * 24);
        }
        parts.d = "";
    }
}
</script>

<template>
    <FormField
        v-slot="{ id: checkId, describedby }"
        label="Allow days"
        hint="The window also asks for days."
        check
        :errors="[]"
    >
        <input
            :id="checkId"
            v-model="draft.allowDays"
            type="checkbox"
            @change="toggleDays"
            :aria-describedby="describedby"
        />
    </FormField>
    <fieldset v-for="input in inputs" :key="input.property" class="duration">
        <legend>{{ input.label }}</legend>
        <label v-for="[unit, name] in units" :key="unit">
            <input
                type="number"
                min="0"
                step="1"
                :value="draft.durations[input.property][unit]"
                :data-property="`${input.property}.${unit}`"
                :aria-label="`${input.label} ${name}`"
                :aria-describedby="`${id}-${input.property}`"
                @input="read({ property: input.property, unit }, $event)"
            />
            {{ unit }}
        </label>
        <div :id="`${id}-${input.property}`" class="duration-text">
            <p class="hint">Whole numbers. All empty: not set.</p>
            <div v-if="errors(input.property).length" class="error">
                <p v-for="message in errors(input.property)" :key="message">{{ message }}</p>
            </div>
        </div>
    </fieldset>
</template>
