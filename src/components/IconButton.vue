<script setup lang="ts">
// icon is a file name in public/assets/icons without the size suffix.
import { iconSource } from "./icons";

defineProps<{ icon: string; label: string }>();
</script>

<template>
    <button type="button" class="icon-button" :aria-label="label" :title="label">
        <img :src="iconSource(icon)" alt="" />
    </button>
</template>
