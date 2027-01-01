<script setup lang="ts">
import { computed, ref, useTemplateRef } from "vue";
import FormField from "./editor/FormField.vue";
import { vFocus } from "./focus";
import IconButton from "./IconButton.vue";
import ModalDialog from "./ModalDialog.vue";

// error: why the text that was given last cannot be imported.
const props = defineProps<{ error?: string }>();
const emit = defineEmits<{ text: [text: string]; close: [] }>();

const input = useTemplateRef("input");
const file = ref<File>();
const pasted = ref("");
// Where the last text came from, and what went wrong before a text could be given.
const source = ref<"file" | "text">("text");
const problem = ref("");
const errors = (from: "file" | "text") => {
    const message = source.value === from ? problem.value || props.error : "";
    return message ? [message] : [];
};
const chosen = computed(() => !!file.value);

function choose() {
    file.value = input.value!.files![0];
}

function discard() {
    input.value!.value = "";
    file.value = undefined;
    // The button goes away with the file.
    input.value!.focus();
}

async function submit() {
    problem.value = "";
    source.value = chosen.value ? "file" : "text";
    let text = pasted.value;
    if (file.value) {
        try {
            text = await file.value.text();
        } catch {
            // The file can be moved or locked after the choice.
            problem.value = "This file cannot be imported. It could not be read.";
            return;
        }
    } else if (!text.trim()) {
        problem.value = "Paste the schema or choose a file.";
        return;
    }
    // trim also takes away a byte order mark, which JSON does not allow.
    emit("text", text.trim());
}
</script>

<template>
    <ModalDialog title="Import" @close="emit('close')">
        <form novalidate @submit.prevent="submit">
            <FormField
                v-slot="{ id, describedby }"
                label="File"
                hint="An exported file. A chosen file wins over the text below."
                :errors="errors('file')"
            >
                <div class="text-row">
                    <input
                        :id="id"
                        ref="input"
                        type="file"
                        accept=".json,application/json"
                        :aria-describedby="describedby"
                        @change="choose"
                    />
                    <IconButton v-if="chosen" icon="delete" label="Remove the file" @click="discard" />
                </div>
            </FormField>
            <span class="or">or</span>
            <FormField
                v-slot="{ id, describedby }"
                label="Schema"
                hint="The content of the global variable <name>_schema."
                :errors="errors('text')"
            >
                <textarea
                    :id="id"
                    v-model="pasted"
                    v-focus
                    autofocus
                    rows="10"
                    spellcheck="false"
                    :aria-describedby="describedby"
                ></textarea>
            </FormField>
            <footer>
                <button type="submit" class="primary">Import</button>
                <button type="button" @click="emit('close')">Cancel</button>
            </footer>
        </form>
    </ModalDialog>
</template>
