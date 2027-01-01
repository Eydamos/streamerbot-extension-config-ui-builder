<script setup lang="ts">
import { ref } from "vue";
import { fromRows, toRows, usedCultures } from "../../model/localized";
import type { Config } from "../../model/types";
import { validateSettings } from "../../validation/validateConfig";
import { vFocus } from "../focus";
import ImportButton from "../ImportButton.vue";
import ModalDialog from "../ModalDialog.vue";
import FormField from "./FormField.vue";
import TextRows from "./TextRows.vue";

type Settings = Pick<Config, "author" | "name" | "title" | "version" | "requireLibrary">;

// firstRun: the config has no author and name yet, so the dialog cannot be left.
const props = defineProps<{ config: Config; firstRun?: boolean }>();
const emit = defineEmits<{ save: [settings: Settings]; close: []; import: [text: string] }>();

const values = ref({
    author: props.config.author,
    name: props.config.name,
    title: toRows(props.config.title, usedCultures(props.config)),
    version: props.config.version ?? "",
    requireLibrary: props.config.requireLibrary ?? "",
});
const inputs = [
    {
        property: "author",
        label: "Author",
        required: true,
        hint: "Your name, part of the name of the stored data. Starts with a lowercase letter, then only lowercase letters, numbers and _. At most 64 characters.",
    },
    {
        property: "name",
        label: "Name",
        required: true,
        hint: "Internal name of the config. Same rules as Author, and it must not end with _schema or _backup.",
    },
    {
        property: "title",
        label: "Title",
        required: false,
        hint: "Heading of the config window. Empty: the window shows the name.",
    },
    {
        property: "version",
        label: "Version",
        required: false,
        hint: "Version of your config with three numbers, for example 1.0.0. Empty: 1.0.0.",
    },
    {
        property: "requireLibrary",
        label: "Required library",
        required: false,
        hint: "Oldest library version that may open the window, for example 0.5.0. Empty: no check.",
    },
] as const;
// A new config is empty on purpose, so the problems appear only after "Save".
const problems = ref(props.config.author || props.config.name ? validateSettings(props.config) : []);

const errors = (property: string) =>
    problems.value.filter((problem) => problem.property === property).map((problem) => problem.message);

function save() {
    const settings: Settings = { ...values.value, title: fromRows(values.value.title) };
    problems.value = validateSettings({ ...props.config, ...settings });
    if (!problems.value.length) {
        emit("save", settings);
    }
}
</script>

<template>
    <ModalDialog title="Settings" :locked="firstRun" @close="emit('close')">
        <form novalidate @submit.prevent="save">
            <template v-for="(input, index) in inputs" :key="input.property">
                <TextRows
                    v-if="input.property === 'title'"
                    v-model="values.title"
                    :label="input.label"
                    :hint="input.hint"
                    :errors="errors('title')"
                />
                <FormField
                    v-else
                    v-slot="{ id, describedby }"
                    :label="input.label"
                    :hint="input.hint"
                    :required="input.required"
                    :errors="errors(input.property)"
                >
                    <!-- The first input gets the focus. -->
                    <input
                        v-if="index === 0"
                        :id="id"
                        v-model="values[input.property]"
                        v-focus
                        autofocus
                        :aria-required="input.required"
                        :aria-describedby="describedby"
                    />
                    <input
                        v-else
                        :id="id"
                        v-model="values[input.property]"
                        :aria-required="input.required"
                        :aria-describedby="describedby"
                    />
                </FormField>
            </template>
            <footer>
                <button type="submit" class="primary">Save</button>
                <button v-if="!firstRun" type="button" @click="emit('close')">Cancel</button>
                <ImportButton v-if="firstRun" @file="emit('import', $event)" />
            </footer>
        </form>
    </ModalDialog>
</template>
