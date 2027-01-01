<script setup lang="ts">
// icon is a file name in public/assets/icons without the size suffix.
defineProps<{ icon: string; label: string }>();
</script>

<template>
    <button type="button" class="icon-button" :aria-label="label" :title="label">
        <img :src="`./assets/icons/${icon}_20_regular.svg`" alt="" />
    </button>
</template>
