<script setup lang="ts">
import { computed } from "vue";
import { normalizeCulture } from "../../../model/culture";
import type { DurationField, RangeField } from "../../../model/types";
import { toDraft } from "../../editor/draft";
import { useCulture } from "../context";

const props = defineProps<{ field: RangeField | DurationField; id: string }>();

// The window shows dates in the format of its language.
const culture = useCulture();
const date = computed(() => {
    const { field } = props;
    if ((field.kind !== "date" && field.kind !== "dateTime") || !field.default) {
        return "";
    }
    const day = new Date(`${field.default.slice(0, 10)}T00:00:00Z`);
    return new Intl.DateTimeFormat(normalizeCulture(culture.value) ?? "en", { timeZone: "UTC" }).format(day);
});

const boxes = computed(() => {
    const { field } = props;
    if (field.kind === "date") {
        return [];
    }
    if (field.kind === "duration") {
        const parts = toDraft(field).durations.default;
        const all = [
            { caption: "Days", value: parts.d },
            { caption: "Hours", value: parts.h },
            { caption: "Minutes", value: parts.m },
            { caption: "Seconds", value: parts.s },
        ];
        return field.allowDays ? all : all.slice(1);
    }
    const time = field.kind === "time" ? field.default : field.default?.slice(11);
    const [hours, minutes] = time?.split(":").map((part) => String(Number(part))) ?? ["", ""];
    return [
        { caption: "Hours", value: hours },
        { caption: "Minutes", value: minutes },
    ];
});
</script>

<template>
    <input
        v-if="field.kind === 'date' || field.kind === 'dateTime'"
        :id="id"
        class="date-box"
        :value="date"
        readonly
        tabindex="-1"
    />
    <label v-for="(box, index) in boxes" :key="box.caption" class="time-box">
        <input
            :id="index === 0 && field.kind !== 'dateTime' ? id : undefined"
            :value="box.value"
            readonly
            tabindex="-1"
        />
        {{ box.caption }}
    </label>
</template>
