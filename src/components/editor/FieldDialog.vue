<script setup lang="ts">
import { computed, ref, useTemplateRef, type Component } from "vue";
import { changeType, sharesValues } from "../../model/changeType";
import type { Config, Field, FieldKind } from "../../model/types";
import { validateElement } from "../../validation/validateConfig";
import { vFocus } from "../focus";
import ModalDialog from "../ModalDialog.vue";
import { KIND_NAMES, toDraft, toField } from "./draft";
import FormField from "./FormField.vue";
import BoolProperties from "./properties/BoolProperties.vue";
import ChoiceProperties from "./properties/ChoiceProperties.vue";
import DurationProperties from "./properties/DurationProperties.vue";
import NumberProperties from "./properties/NumberProperties.vue";
import RangeProperties from "./properties/RangeProperties.vue";
import TextProperties from "./properties/TextProperties.vue";

const props = defineProps<{ config: Config; field?: Field }>();
const emit = defineEmits<{ save: [field: Field]; close: [] }>();

const PROPERTIES: Record<FieldKind, Component> = {
    text: TextProperties,
    integer: NumberProperties,
    decimal: NumberProperties,
    bool: BoolProperties,
    choice: ChoiceProperties,
    multiChoice: ChoiceProperties,
    time: RangeProperties,
    date: RangeProperties,
    dateTime: RangeProperties,
    duration: DurationProperties,
};
const kinds = Object.keys(KIND_NAMES) as FieldKind[];

// The dialog works on a draft, so that "Cancel" changes nothing.
const original = props.field;
const draft = ref(toDraft(original));
const notes = ref<string[]>([]);
const problems = ref(original ? validateElement(original, props.config) : []);
const properties = computed(() => PROPERTIES[draft.value.kind!]);

const form = useTemplateRef("form");

const errors = (property: string) =>
    problems.value.filter((problem) => problem.property === property).map((problem) => problem.message);

// What was typed goes along where it fits. The saved type, or a type that shares no values with the current one,
// starts from the saved field again.
function switchType(event: Event) {
    const kind = (event.target as HTMLSelectElement).value as FieldKind;
    draft.value.bad = {};
    const typed = toField(draft.value, original);
    const fromTyped = kind !== original!.kind && sharesValues(typed.kind, kind);
    const changed = changeType(fromTyped ? typed : original!, kind);
    const next = toDraft(changed.field);
    // The rows are kept as they are, also unfinished ones.
    if (fromTyped && (kind === "choice" || kind === "multiChoice")) {
        const single = kind === "multiChoice" || draft.value.options.filter((option) => option.isDefault).length === 1;
        next.options = draft.value.options.map((option) => ({ ...option, isDefault: single && option.isDefault }));
    }
    const { key, label, help, optional } = draft.value;
    notes.value = [...new Set([...changed.notes, ...changeType(typed, kind).notes])];
    draft.value = { ...next, key, label, help, optional };
    problems.value = [];
}

// A half typed number or date has no value and can come without any event, so the inputs are asked now.
function readBadInputs() {
    draft.value.bad = {};
    for (const input of form.value!.querySelectorAll<HTMLInputElement>("[data-property]")) {
        draft.value.bad[input.dataset.property!] = input.validity.badInput;
    }
}

function save() {
    readBadInputs();
    const field = toField(draft.value, original);
    problems.value = validateElement(field, props.config);
    if (!problems.value.length) {
        emit("save", field);
    }
}
</script>

<template>
    <ModalDialog :title="original ? 'Edit field' : 'Add field'" @close="emit('close')">
        <div v-if="!draft.kind" class="choices">
            <button
                v-for="(kind, index) in kinds"
                :key="kind"
                v-focus="index === 0"
                :autofocus="index === 0"
                type="button"
                @click="draft.kind = kind"
            >
                {{ KIND_NAMES[kind] }}
            </button>
        </div>
        <form v-else ref="form" novalidate @submit.prevent="save">
            <FormField
                v-if="original"
                v-slot="{ id, describedby }"
                label="Type"
                hint="Another type keeps what fits it."
                :errors="[]"
            >
                <select :id="id" :value="draft.kind" :aria-describedby="describedby" @change="switchType">
                    <option v-for="kind in kinds" :key="kind" :value="kind">{{ KIND_NAMES[kind] }}</option>
                </select>
            </FormField>
            <!-- Stays in the page, so that screen readers announce the notes. -->
            <div role="status">
                <ul v-if="notes.length" class="notes">
                    <li v-for="note in notes" :key="note">{{ note }}</li>
                </ul>
            </div>
            <FormField
                v-slot="{ id, describedby }"
                label="Key"
                hint="Name of the stored value, unique in the config. Starts with a lowercase letter, then only lowercase letters, numbers and _. At most 64 characters."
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
                label="Label"
                hint="Text above the input in the config window."
                required
                :errors="errors('label')"
            >
                <input :id="id" v-model="draft.label" aria-required="true" :aria-describedby="describedby" />
            </FormField>
            <FormField
                v-slot="{ id, describedby }"
                label="Help"
                hint="Explanation below the input in the config window."
                :errors="errors('help')"
            >
                <textarea :id="id" v-model="draft.help" rows="2" :aria-describedby="describedby" />
            </FormField>
            <FormField
                v-if="draft.kind !== 'bool'"
                v-slot="{ id, describedby }"
                label="Optional"
                hint="The user can leave this field empty. Without it the field is required."
                check
                :errors="[]"
            >
                <input :id="id" v-model="draft.optional" type="checkbox" :aria-describedby="describedby" />
            </FormField>
            <component :is="properties" :key="draft.kind" v-model="draft" :errors="errors" />
            <footer>
                <button type="submit" class="primary">Save</button>
                <button type="button" @click="emit('close')">Cancel</button>
            </footer>
        </form>
    </ModalDialog>
</template>
