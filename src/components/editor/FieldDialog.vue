<script setup lang="ts">
import { computed, ref } from "vue";
import { withEnglish, withOptionalEnglish } from "../../model/localized";
import type { Config, Field } from "../../model/types";
import { validateElement } from "../../validation/validateConfig";
import { vFocus } from "../focus";
import ModalDialog from "../ModalDialog.vue";
import FormField from "./FormField.vue";

const props = defineProps<{ config: Config; field?: Field }>();
const emit = defineEmits<{ save: [field: Field]; close: [] }>();

// The dialog works on copies, so that "Cancel" changes nothing.
const original = props.field;
const text = original?.kind === "text" ? original : undefined;
const bool = original?.kind === "bool" ? original : undefined;

const kind = ref(original?.kind);
const key = ref(original?.key ?? "");
const label = ref(original?.label.en ?? "");
const help = ref(original?.help?.en ?? "");
const optional = ref(text?.optional ?? false);
const defaultText = ref(text?.default ?? "");
const lines = ref(text?.multiline?.toString() ?? "");
// A number input has no value for text that is no number, so this is kept apart.
const badLines = ref(false);
const multiline = computed(() => (badLines.value ? NaN : lines.value ? Number(lines.value) : undefined));
const defaultOn = ref(bool?.default ?? false);
const asCheckbox = ref(bool?.asCheckbox ?? false);
const problems = ref(original ? validateElement(original, props.config) : []);

const errors = (property: string) =>
    problems.value.filter((problem) => problem.property === property).map((problem) => problem.message);

function build(): Field {
    const base = {
        id: original?.id ?? crypto.randomUUID(),
        key: key.value,
        label: withEnglish(original?.label, label.value),
        help: withOptionalEnglish(original?.help, help.value),
    };
    if (kind.value === "bool") {
        return { ...base, kind: "bool", default: defaultOn.value, asCheckbox: asCheckbox.value };
    }
    // A single-line input does not show line breaks, so they must not stay in the value.
    const value = multiline.value! > 1 ? defaultText.value : defaultText.value.replace(/[\r\n]/g, "");
    return { ...base, kind: "text", optional: optional.value, default: value || undefined, multiline: multiline.value };
}

function readLines(event: Event) {
    const element = event.target as HTMLInputElement;
    lines.value = element.value;
    badLines.value = element.validity.badInput;
}

function save() {
    const field = build();
    problems.value = validateElement(field, props.config);
    if (!problems.value.length) {
        emit("save", field);
    }
}
</script>

<template>
    <ModalDialog :title="original ? 'Edit field' : 'Add field'" @close="emit('close')">
        <div v-if="!kind" class="choices">
            <button v-focus type="button" autofocus @click="kind = 'text'">Text</button>
            <button type="button" @click="kind = 'bool'">Toggle</button>
        </div>
        <form v-else novalidate @submit.prevent="save">
            <FormField
                v-slot="{ id, describedby }"
                label="Key"
                hint="Name of the stored value, unique in the config. Starts with a lowercase letter, then only lowercase letters, numbers and _. At most 64 characters."
                required
                :errors="errors('key')"
            >
                <input :id="id" v-model="key" v-focus autofocus aria-required="true" :aria-describedby="describedby" />
            </FormField>
            <FormField
                v-slot="{ id, describedby }"
                label="Label"
                hint="Text above the input in the config window."
                required
                :errors="errors('label')"
            >
                <input :id="id" v-model="label" aria-required="true" :aria-describedby="describedby" />
            </FormField>
            <FormField
                v-slot="{ id, describedby }"
                label="Help"
                hint="Explanation below the input in the config window."
                :errors="errors('help')"
            >
                <textarea :id="id" v-model="help" rows="2" :aria-describedby="describedby" />
            </FormField>
            <template v-if="kind === 'text'">
                <FormField
                    v-slot="{ id, describedby }"
                    label="Optional"
                    hint="The user can leave this field empty. Without it the field is required."
                    check
                    :errors="[]"
                >
                    <input :id="id" v-model="optional" type="checkbox" :aria-describedby="describedby" />
                </FormField>
                <FormField
                    v-slot="{ id, describedby }"
                    label="Default"
                    hint="Text that the field starts with. Not only spaces. Spaces at both ends are removed."
                    :errors="errors('default')"
                >
                    <textarea v-if="multiline! > 1" :id="id" v-model="defaultText" :aria-describedby="describedby" />
                    <input v-else :id="id" v-model="defaultText" :aria-describedby="describedby" />
                </FormField>
                <FormField
                    v-slot="{ id, describedby }"
                    label="Lines"
                    hint="Height of the input. A whole number from 1. More than 1 gives a text box with several lines."
                    :errors="errors('multiline')"
                >
                    <input
                        :id="id"
                        type="number"
                        min="1"
                        step="1"
                        :value="lines"
                        :aria-describedby="describedby"
                        @input="readLines"
                    />
                </FormField>
            </template>
            <template v-else>
                <FormField
                    v-slot="{ id, describedby }"
                    label="On by default"
                    hint="The toggle is on when the window opens for the first time."
                    check
                    :errors="[]"
                >
                    <input :id="id" v-model="defaultOn" type="checkbox" :aria-describedby="describedby" />
                </FormField>
                <FormField
                    v-slot="{ id, describedby }"
                    label="Show as checkbox"
                    hint="A checkbox before the label instead of a switch on the right."
                    check
                    :errors="[]"
                >
                    <input :id="id" v-model="asCheckbox" type="checkbox" :aria-describedby="describedby" />
                </FormField>
            </template>
            <footer>
                <button type="submit" class="primary">Save</button>
                <button type="button" @click="emit('close')">Cancel</button>
            </footer>
        </form>
    </ModalDialog>
</template>
