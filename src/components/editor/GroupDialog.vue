<script setup lang="ts">
import { reactive, ref } from "vue";
import { withEnglish, withOptionalEnglish } from "../../model/localized";
import type { Config, Group } from "../../model/types";
import { validateElement } from "../../validation/validateConfig";
import { vFocus } from "../focus";
import ModalDialog from "../ModalDialog.vue";
import FormField from "./FormField.vue";

const props = defineProps<{ config: Config; group?: Group }>();
const emit = defineEmits<{ save: [group: Group]; close: [] }>();

const original = props.group;
const draft = reactive({
    key: original?.key ?? "",
    title: original?.title.en ?? "",
    help: original?.help?.en ?? "",
    expanded: original?.expanded ?? false,
    hasSwitch: !!original?.switch,
    switchKey: original?.switch?.key ?? "",
    defaultOn: original?.switch?.defaultOn ?? false,
});
const problems = ref(original ? validateElement(original, props.config) : []);

const errors = (property: string) =>
    problems.value.filter((problem) => problem.property === property).map((problem) => problem.message);

function save() {
    const group: Group = {
        kind: "group",
        id: original?.id ?? crypto.randomUUID(),
        key: draft.key,
        title: withEnglish(original?.title, draft.title),
        help: withOptionalEnglish(original?.help, draft.help),
        expanded: draft.expanded,
        switch: draft.hasSwitch ? { key: draft.switchKey, defaultOn: draft.defaultOn } : undefined,
        children: original?.children ?? [],
    };
    problems.value = validateElement(group, props.config);
    if (!problems.value.length) {
        emit("save", group);
    }
}
</script>

<template>
    <ModalDialog :title="original ? 'Edit group' : 'Add group'" @close="emit('close')">
        <form novalidate @submit.prevent="save">
            <FormField
                v-slot="{ id, describedby }"
                label="Key"
                hint="Name of the group, unique in the config. Starts with a lowercase letter, then only lowercase letters, numbers and _. At most 64 characters."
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
                hint="Heading of the group."
                required
                :errors="errors('title')"
            >
                <input :id="id" v-model="draft.title" aria-required="true" :aria-describedby="describedby" />
            </FormField>
            <FormField
                v-slot="{ id, describedby }"
                label="Help"
                hint="Explanation below the title of the group."
                :errors="errors('help')"
            >
                <textarea :id="id" v-model="draft.help" rows="2" :aria-describedby="describedby" />
            </FormField>
            <FormField
                v-slot="{ id, describedby }"
                label="Expanded"
                hint="The group is open when the window opens."
                check
                :errors="[]"
            >
                <input :id="id" v-model="draft.expanded" type="checkbox" :aria-describedby="describedby" />
            </FormField>
            <FormField
                v-slot="{ id, describedby }"
                label="Switch"
                hint="A switch in the head of the group turns its fields on and off."
                check
                :errors="[]"
            >
                <input :id="id" v-model="draft.hasSwitch" type="checkbox" :aria-describedby="describedby" />
            </FormField>
            <template v-if="draft.hasSwitch">
                <FormField
                    v-slot="{ id, describedby }"
                    label="Switch key"
                    hint="Name of the stored value of the switch. Same rules as Key, and unique in the config."
                    required
                    :errors="errors('switch.key')"
                >
                    <input :id="id" v-model="draft.switchKey" aria-required="true" :aria-describedby="describedby" />
                </FormField>
                <FormField
                    v-slot="{ id, describedby }"
                    label="On by default"
                    hint="The switch is on when the window opens for the first time."
                    check
                    :errors="[]"
                >
                    <input :id="id" v-model="draft.defaultOn" type="checkbox" :aria-describedby="describedby" />
                </FormField>
            </template>
            <footer>
                <button type="submit" class="primary">Save</button>
                <button type="button" @click="emit('close')">Cancel</button>
            </footer>
        </form>
    </ModalDialog>
</template>
