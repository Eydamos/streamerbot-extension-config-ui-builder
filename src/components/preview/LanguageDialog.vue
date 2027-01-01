<script setup lang="ts">
import { ref } from "vue";
import { normalizeCulture } from "../../model/culture";
import FormField from "../editor/FormField.vue";
import { vFocus } from "../focus";
import ModalDialog from "../ModalDialog.vue";

// used: the languages the config has already, besides 'en'.
const props = defineProps<{ used: string[] }>();
const emit = defineEmits<{ add: [culture: string]; close: [] }>();

const code = ref("");
const error = ref("");

function save() {
    const typed = code.value.trim();
    const culture = normalizeCulture(typed);
    if (!culture) {
        error.value = `'${typed}' is not a language code such as de or de-CH.`;
    } else if (culture === "en" || props.used.includes(culture)) {
        error.value = `The config has '${culture}' already.`;
    } else {
        emit("add", culture);
    }
}
</script>

<template>
    <ModalDialog title="Add language" @close="emit('close')">
        <form novalidate @submit.prevent="save">
            <FormField
                v-slot="{ id, describedby }"
                label="Language code"
                hint="A language such as de, or a language with a region such as de-CH."
                required
                :errors="error ? [error] : []"
            >
                <input :id="id" v-model="code" v-focus autofocus aria-required="true" :aria-describedby="describedby" />
            </FormField>
            <footer>
                <button type="submit" class="primary">Add</button>
                <button type="button" @click="emit('close')">Cancel</button>
            </footer>
        </form>
    </ModalDialog>
</template>
