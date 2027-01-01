import type { VueWrapper } from "@vue/test-utils";

/** The input of the label with this text, by "for" or as a child of the label. */
export function input(wrapper: VueWrapper, label: string) {
    const found = wrapper.findAll("label").find((candidate) => candidate.text().replace(/\s*\*$/, "") === label);
    if (!found) {
        throw new Error(`No label "${label}"`);
    }
    const id = found.attributes("for");
    return id ? wrapper.get<HTMLInputElement>(`[id="${id}"]`) : found.get<HTMLInputElement>("input");
}

export function button(wrapper: VueWrapper, name: string) {
    const found = wrapper
        .findAll("button")
        .find((candidate) => (candidate.attributes("aria-label") ?? candidate.text()) === name);
    if (!found) {
        throw new Error(`No button "${name}"`);
    }
    return found;
}

/** Chooses what to add: the name of a field type, or "Group". */
export async function choose(wrapper: VueWrapper, name: string) {
    await wrapper
        .findAll("button")
        .find((candidate) => candidate.text() === "Field")
        ?.trigger("click");
    const select = input(wrapper, "Type");
    const option = select.findAll("option").find((candidate) => candidate.text() === name);
    await select.setValue(option!.attributes("value"));
}

/** The error messages that are linked to the input. */
export function errors(wrapper: VueWrapper, label: string): string {
    const ids = input(wrapper, label).attributes("aria-describedby")?.split(" ") ?? [];
    const id = ids.find((candidate) => candidate.endsWith("-error"));
    return id ? wrapper.get(`[id="${id}"]`).text() : "";
}

/** The texts that describe the input: its hint and its errors. */
export function description(wrapper: VueWrapper, label: string): string {
    const ids = input(wrapper, label).attributes("aria-describedby")?.split(" ") ?? [];
    return ids.map((id) => wrapper.get(`[id="${id}"]`).text()).join(" ");
}

export function isRequired(wrapper: VueWrapper, label: string): boolean {
    const id = input(wrapper, label).attributes("id");
    const marked = id ? wrapper.find(`label[for="${id}"] .required`).exists() : false;
    return marked && input(wrapper, label).attributes("aria-required") === "true";
}

/** Adds a text field through its dialog. */
export async function addText(app: VueWrapper, key: string, label: string) {
    await button(app, "Add field").trigger("click");
    await choose(app, "Text");
    await input(app, "Key").setValue(key);
    await input(app, "Label").setValue(label);
    await app.get("form").trigger("submit");
}
