<script setup lang="ts">
import { computed, ref, useTemplateRef, type Component } from "vue";
import { changeType, sharesValues } from "../../model/changeType";
import type { allowedKinds } from "../../model/edit";
import { usedCultures } from "../../model/localized";
import type { Config, Field, FieldKind } from "../../model/types";
import { validateElement } from "../../validation/validateConfig";
import { vFocus } from "../focus";
import ModalDialog from "../ModalDialog.vue";
import { KIND_NAMES, toDraft, toField } from "./draft";
import FormField from "./FormField.vue";
import TextRows from "./TextRows.vue";
import { errorsOf } from "./errorsOf";
import { typeMemory } from "./typeMemory";
import BoolProperties from "./properties/BoolProperties.vue";
import ChoiceProperties from "./properties/ChoiceProperties.vue";
import DurationProperties from "./properties/DurationProperties.vue";
import NumberProperties from "./properties/NumberProperties.vue";
import RangeProperties from "./properties/RangeProperties.vue";
import TextProperties from "./properties/TextProperties.vue";

// allowed: what the container of a new element can hold.
const props = defineProps<{ config: Config; field?: Field; allowed?: ReturnType<typeof allowedKinds> }>();
const emit = defineEmits<{ save: [field: Field]; container: [kind: "group" | "page"]; close: [] }>();

const { fields = true, group = true, page = true } = props.allowed ?? {};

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
const cultures = usedCultures(props.config);
const draft = ref(toDraft(original, cultures));
const notes = ref<string[]>([]);
const problems = ref(original ? validateElement(original, props.config) : []);
const properties = computed(() => PROPERTIES[draft.value.kind!]);
// A new element where a page and a field both fit starts with that question.
const pageOrField = ref(!original && fields && page);

const form = useTemplateRef("form");

const errors = errorsOf(problems);
const memory = typeMemory(draft.value);

// What was typed goes along where it fits. A type that shares no values with the current one starts from the saved
// field, and the way back to a type shows what it had.
function switchType(event: Event) {
    const value = (event.target as HTMLSelectElement).value;
    if (value === "group") {
        emit("container", "group");
        return;
    }
    const kind = value as FieldKind;
    const before = draft.value.kind;
    if (!before) {
        draft.value.kind = kind;
        memory.start(draft.value);
        return;
    }
    draft.value.bad = {};
    const typed = toField(draft.value, original);
    const fromTyped = !original || sharesValues(typed.kind, kind);
    const changed = changeType(fromTyped ? typed : original, kind);
    const next = toDraft(changed.field, cultures);
    // The rows are kept as they are, also unfinished ones.
    const isChoice = (type: FieldKind) => type === "choice" || type === "multiChoice";
    if (fromTyped && isChoice(before) && isChoice(kind)) {
        const single = kind === "multiChoice" || draft.value.options.filter((option) => option.isDefault).length === 1;
        next.options = draft.value.options.map((option) => ({ ...option, isDefault: single && option.isDefault }));
    }
    const { key, label, help, optional } = draft.value;
    const shown = memory.switch(draft.value, next);
    notes.value = shown.restored ? [] : [...new Set([...changed.notes, ...changeType(typed, kind).notes])];
    draft.value = { ...shown.draft, key, label, help, optional };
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
    if (!draft.value.kind) {
        return;
    }
    readBadInputs();
    const field = toField(draft.value, original);
    problems.value = validateElement(field, props.config);
    if (!problems.value.length) {
        emit("save", field);
    }
}
</script>

<template>
    <ModalDialog :title="original ? 'Edit field' : 'Add element'" @close="emit('close')">
        <div v-if="pageOrField" class="choices">
            <button v-focus autofocus type="button" @click="emit('container', 'page')">Page</button>
            <button type="button" @click="pageOrField = false">Field</button>
        </div>
        <form v-else ref="form" novalidate @submit.prevent="save">
            <FormField
                v-slot="{ id, describedby }"
                label="Type"
                :hint="original ? 'Another type keeps what fits it.' : 'What the config window shows here.'"
                :errors="[]"
            >
                <select
                    :id="id"
                    v-focus="!original"
                    :autofocus="!original"
                    :value="draft.kind ?? ''"
                    :aria-describedby="describedby"
                    @change="switchType"
                >
                    <option v-if="!draft.kind" value="" disabled>Choose a type</option>
                    <option v-for="kind in fields ? kinds : []" :key="kind" :value="kind">
                        {{ KIND_NAMES[kind] }}
                    </option>
                    <option v-if="group && !draft.kind" value="group">Group</option>
                </select>
            </FormField>
            <!-- Stays in the page, so that screen readers announce the notes. -->
            <div role="status">
                <ul v-if="notes.length" class="notes">
                    <li v-for="note in notes" :key="note">{{ note }}</li>
                </ul>
            </div>
            <template v-if="draft.kind">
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
                <TextRows
                    v-model="draft.label"
                    label="Label"
                    hint="Text above the input in the config window."
                    required
                    :errors="errors('label')"
                />
                <TextRows
                    v-model="draft.help"
                    label="Help"
                    hint="Explanation below the input in the config window."
                    multiline
                    :errors="errors('help')"
                />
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
            </template>
        </form>
    </ModalDialog>
</template>
