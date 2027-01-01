<script setup lang="ts">
import { useId } from "vue";
import { iconSource, PAGE_ICONS } from "../icons";

// The Wpf.Ui name, or empty for no icon. A name without a file, from an import, stays until another one is chosen.
const icon = defineModel<string>({ required: true });
const name = useId();
</script>

<template>
    <fieldset class="icon-picker">
        <legend>Icon</legend>
        <label title="None">
            <input v-model="icon" type="radio" :name="name" value="" aria-label="None" />
            None
        </label>
        <label v-for="(file, symbol) in PAGE_ICONS" :key="symbol" :title="symbol">
            <input v-model="icon" type="radio" :name="name" :value="symbol" :aria-label="symbol" />
            <img :src="iconSource(file)" alt="" />
        </label>
        <p class="hint">Shown next to the page in the navigation of the window.</p>
    </fieldset>
</template>
