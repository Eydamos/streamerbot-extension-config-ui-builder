<script setup lang="ts">
import { reactive, ref } from "vue";
import { parentOf } from "../../model/edit";
import { withEnglish, withOptionalEnglish } from "../../model/localized";
import type { Config, Page } from "../../model/types";
import { validateElement } from "../../validation/validateConfig";
import { vFocus } from "../focus";
import ModalDialog from "../ModalDialog.vue";
import FormField from "./FormField.vue";
import IconPicker from "./IconPicker.vue";

// parentId is the page that a new page goes into.
const props = defineProps<{ config: Config; page?: Page; parentId?: string }>();
const emit = defineEmits<{ save: [page: Page]; close: [] }>();

const original = props.page;
// Only a page inside another page can have a subtitle.
const below = original ? !!parentOf(props.config, original.id) : props.parentId !== undefined;
const draft = reactive({
    key: original?.key ?? "",
    title: original?.title.en ?? "",
    subtitle: original?.subtitle?.en ?? "",
    icon: original?.icon ?? "",
});
const problems = ref(original ? validateElement(original, props.config) : []);

const errors = (property: string) =>
    problems.value.filter((problem) => problem.property === property).map((problem) => problem.message);

function save() {
    const page: Page = {
        kind: "page",
        id: original?.id ?? crypto.randomUUID(),
        key: draft.key,
        title: withEnglish(original?.title, draft.title),
        subtitle: below ? withOptionalEnglish(original?.subtitle, draft.subtitle) : undefined,
        icon: draft.icon || undefined,
        children: original?.children ?? [],
    };
    problems.value = validateElement(page, props.config);
    if (!problems.value.length) {
        emit("save", page);
    }
}
</script>

<template>
    <ModalDialog :title="original ? 'Edit page' : 'Add page'" @close="emit('close')">
        <form novalidate @submit.prevent="save">
            <FormField
                v-slot="{ id, describedby }"
                label="Key"
                hint="Name of the page, unique in the config. Starts with a lowercase letter, then only lowercase letters, numbers and _. At most 64 characters."
                required
                :errors="errors('key')"
            >
                <input
                    :id="id"
                    v-model="draft.key"
                    v-focus
                    autofocus
                    aria-required="true"
                    :aria-describedby="describedby"
                />
            </FormField>
            <FormField
                v-slot="{ id, describedby }"
                label="Title"
                hint="Name of the page in the navigation and above its content."
                required
                :errors="errors('title')"
            >
                <input :id="id" v-model="draft.title" aria-required="true" :aria-describedby="describedby" />
            </FormField>
            <FormField
                v-if="below"
                v-slot="{ id, describedby }"
                label="Subtitle"
                hint="Second line on the card of the page."
                :errors="errors('subtitle')"
            >
                <input :id="id" v-model="draft.subtitle" :aria-describedby="describedby" />
            </FormField>
            <IconPicker v-model="draft.icon" />
            <footer>
                <button type="submit" class="primary">Save</button>
                <button type="button" @click="emit('close')">Cancel</button>
            </footer>
        </form>
    </ModalDialog>
</template>
