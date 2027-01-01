<script setup lang="ts">
import { nextTick, useId, useTemplateRef } from "vue";
import IconButton from "../../IconButton.vue";
import TextRows from "../TextRows.vue";
import { newOption, type OptionDraft } from "../draft";

// single: at most one option is the default.
const props = defineProps<{ single: boolean; cultures: string[]; errors: (property: string) => string[] }>();
const options = defineModel<OptionDraft[]>({ required: true });

const id = useId();
const list = useTemplateRef("list");

async function add() {
    options.value.push(newOption(props.cultures));
    await nextTick();
    const values = list.value!.querySelectorAll<HTMLInputElement>("[data-value]");
    values[values.length - 1]!.focus();
}

function focus(selector: string) {
    list.value!.querySelector<HTMLElement>(selector)?.focus();
}

// The rows change under the pressed button. Without this, keyboard users lose their place.
async function move(index: number, offset: -1 | 1) {
    const [option] = options.value.splice(index, 1);
    options.value.splice(index + offset, 0, option!);
    await nextTick();
    const [wanted, other] = offset < 0 ? ["up", "down"] : ["down", "up"];
    const button = (action: string) => `[data-row="${option!.row}"] [data-action="${action}"]:not(:disabled)`;
    focus(list.value!.querySelector(button(wanted!)) ? button(wanted!) : button(other!));
}

async function remove(index: number) {
    options.value.splice(index, 1);
    await nextTick();
    const next = options.value[Math.min(index, options.value.length - 1)];
    focus(next ? `[data-row="${next.row}"] [data-value]` : "[data-add]");
}

function setDefault(option: OptionDraft, event: Event) {
    const checked = (event.target as HTMLInputElement).checked;
    if (checked && props.single) {
        options.value.forEach((other) => (other.isDefault = false));
    }
    option.isDefault = checked;
}

const rowErrors = (index: number) => [
    ...props.errors(`options.${index}.value`),
    ...props.errors(`options.${index}.label`),
];
const listErrors = () => [...props.errors("options"), ...props.errors("default")];
</script>

<template>
    <div ref="list" class="options" role="group" aria-label="Options">
        <p class="options-title">Options <span class="required" aria-hidden="true">*</span></p>
        <p class="hint">
            Each option needs a unique value without spaces at the ends, and a label that the window shows. "Default"
            chooses the option when the window opens for the first time.
        </p>
        <template v-for="(option, index) in options" :key="option.row">
            <div class="option" :data-row="option.row">
                <input
                    v-model="option.value"
                    data-value
                    placeholder="Value"
                    aria-required="true"
                    :aria-label="`Option ${index + 1} value`"
                    :aria-describedby="rowErrors(index).length ? `${id}-${option.row}` : undefined"
                />
                <TextRows
                    v-model="option.label"
                    :label="`Option ${index + 1} label`"
                    :describedby="rowErrors(index).length ? `${id}-${option.row}` : undefined"
                    required
                    compact
                />
                <label>
                    <input
                        type="checkbox"
                        :checked="option.isDefault"
                        :aria-label="`Option ${index + 1} default`"
                        @change="setDefault(option, $event)"
                    />
                    Default
                </label>
                <IconButton
                    icon="arrow_up"
                    data-action="up"
                    :label="`Move option ${index + 1} up`"
                    :disabled="index === 0"
                    @click="move(index, -1)"
                />
                <IconButton
                    icon="arrow_down"
                    data-action="down"
                    :label="`Move option ${index + 1} down`"
                    :disabled="index === options.length - 1"
                    @click="move(index, 1)"
                />
                <IconButton icon="delete" :label="`Remove option ${index + 1}`" @click="remove(index)" />
            </div>
            <div v-if="rowErrors(index).length" :id="`${id}-${option.row}`" class="error">
                <p v-for="message in rowErrors(index)" :key="message">{{ message }}</p>
            </div>
        </template>
        <div v-if="listErrors().length" class="error">
            <p v-for="message in listErrors()" :key="message">{{ message }}</p>
        </div>
        <button type="button" data-add @click="add">Add option</button>
    </div>
</template>
