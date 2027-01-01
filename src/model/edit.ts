import { LIBRARY_VERSION } from "./library";
import type { Config, Field } from "./types";

export function newConfig(): Config {
    return { author: "", name: "", version: "1.0.0", requireLibrary: LIBRARY_VERSION, children: [] };
}

export function saveField(config: Config, field: Field): void {
    const index = indexOf(config, field.id);
    config.children.splice(index < 0 ? config.children.length : index, 1, field);
}

export function removeNode(config: Config, id: string): void {
    const index = indexOf(config, id);
    if (index >= 0) {
        config.children.splice(index, 1);
    }
}

export function moveNode(config: Config, id: string, offset: number): void {
    const index = indexOf(config, id);
    const target = index + offset;
    if (index >= 0 && target >= 0 && target < config.children.length) {
        const [node] = config.children.splice(index, 1);
        config.children.splice(target, 0, node!);
    }
}

// shortcut: only the top level, search the whole tree when step 5 adds groups and pages.
function indexOf(config: Config, id: string): number {
    return config.children.findIndex((node) => node.id === id);
}
