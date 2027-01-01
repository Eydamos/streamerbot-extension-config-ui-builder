import { childrenOf, findNode, parentOf } from "./edit";
import type { Config, ConfigNode } from "./types";
import { MAX_KEY_LENGTH } from "../validation/validateConfig";

/** A copy that is not in the config yet, with new ids and keys that nothing in the config has. */
export function copyNode(config: Config, id: string): ConfigNode | undefined {
    const node = findNode(config, id);
    if (!node) {
        return undefined;
    }
    const taken = new Set<string>();
    const collect = (nodes: ConfigNode[]) =>
        nodes.forEach((other) => {
            taken.add(other.key);
            if (other.kind === "group" && other.switch) {
                taken.add(other.switch.key);
            }
            if ("children" in other) {
                collect(other.children);
            }
        });
    collect(config.children);
    // A node is plain data. structuredClone does not take the proxy of Vue.
    const copy = JSON.parse(JSON.stringify(node)) as ConfigNode;
    renew(copy, taken);
    number(copy, node.key);
    return copy;
}

/** Puts a copy behind the original and gives its id. */
export function duplicateNode(config: Config, id: string): string | undefined {
    const copy = copyNode(config, id);
    if (!copy) {
        return undefined;
    }
    const siblings = childrenOf(config, parentOf(config, id)?.id);
    siblings.splice(siblings.findIndex((node) => node.id === id) + 1, 0, copy);
    return copy.id;
}

// "Sound" with the key sound_2 becomes "Sound (2)". Its copy is "Sound (3)" and not "Sound (2) (3)".
function number(copy: ConfigNode, originalKey: string) {
    const numberOf = (key: string) => /_(\d+)$/.exec(key)?.[1];
    const old = ` (${numberOf(originalKey)})`;
    const text = "label" in copy ? copy.label : copy.title;
    for (const [culture, value] of Object.entries(text)) {
        const plain = value.endsWith(old) ? value.slice(0, -old.length) : value;
        text[culture] = `${plain} (${numberOf(copy.key)})`;
    }
}

function renew(node: ConfigNode, taken: Set<string>) {
    node.id = crypto.randomUUID();
    node.key = freeKey(node.key, taken);
    if (node.kind === "group" && node.switch) {
        node.switch.key = freeKey(node.switch.key, taken);
    }
    if ("children" in node) {
        node.children.forEach((child) => renew(child, taken));
    }
}

// sound becomes sound_2, sound_2 becomes sound_3. A long number is part of the name.
function freeKey(key: string, taken: Set<string>): string {
    const [, stem, number] = /^(.*?)(?:_(\d{1,6}))?$/s.exec(key)!;
    for (let next = number ? Number(number) + 1 : 2; ; next++) {
        const suffix = `_${next}`;
        const free = stem!.slice(0, MAX_KEY_LENGTH - suffix.length) + suffix;
        if (!taken.has(free)) {
            taken.add(free);
            return free;
        }
    }
}
