import { LIBRARY_VERSION } from "./library";
import type { Config, ConfigNode, Group, Page } from "./types";

const MAX_PAGE_DEPTH = 2;

export function newConfig(): Config {
    return { author: "", name: "", version: "1.0.0", requireLibrary: LIBRARY_VERSION, children: [] };
}

// A parentId of undefined means the top level.

export function findNode(config: Config, id: string): ConfigNode | undefined {
    return path(config.children, id)?.at(-1);
}

export function parentOf(config: Config, id: string): Page | Group | undefined {
    return path(config.children, id)?.at(-2) as Page | Group | undefined;
}

export function childrenOf(config: Config, parentId?: string): ConfigNode[] {
    return parentId === undefined ? config.children : (findNode(config, parentId) as Page).children;
}

export function saveNode(config: Config, node: ConfigNode, parentId?: string): void {
    if (findNode(config, node.id)) {
        const siblings = childrenOf(config, parentOf(config, node.id)?.id);
        siblings.splice(indexOf(siblings, node.id), 1, node);
    } else {
        childrenOf(config, parentId).push(node);
    }
}

/** Moves everything on the top level into the page, which then is the only node there. */
export function migrateIntoPage(config: Config, page: Page): void {
    page.children = config.children;
    config.children = [page];
}

export function removeNode(config: Config, id: string): void {
    if (findNode(config, id)) {
        const siblings = childrenOf(config, parentOf(config, id)?.id);
        siblings.splice(indexOf(siblings, id), 1);
    }
}

export function shiftNode(config: Config, id: string, offset: number): void {
    if (!findNode(config, id)) {
        return;
    }
    const siblings = childrenOf(config, parentOf(config, id)?.id);
    const index = indexOf(siblings, id);
    const target = index + offset;
    if (target >= 0 && target < siblings.length) {
        const [node] = siblings.splice(index, 1);
        siblings.splice(target, 0, node!);
    }
}

/** What a new node in this container can be. */
export function allowedKinds(config: Config, parentId?: string) {
    if (parentId !== undefined && findNode(config, parentId)!.kind === "group") {
        return { fields: true, group: false, page: false };
    }
    const children = childrenOf(config, parentId);
    const hasPages = children.some((node) => node.kind === "page");
    const depth = parentId === undefined ? 0 : path(config.children, parentId)!.length;
    // A container holds either pages or fields and groups, so the first of one kind rules out the other.
    return { fields: !hasPages, group: !hasPages, page: depth < MAX_PAGE_DEPTH && hasPages === !!children.length };
}

/** index counts the other nodes of the target, without the moved one. */
export function canMove(config: Config, id: string, parentId: string | undefined, index: number): boolean {
    const node = findNode(config, id);
    return !!node && canPlace(config, node, parentId, index);
}

/** Like canMove, also for a node that is not in the config yet. */
export function canPlace(config: Config, node: ConfigNode, parentId: string | undefined, index: number): boolean {
    const { id } = node;
    const parents = parentId === undefined ? [] : path(config.children, parentId);
    if (!parents || parents.some((parent) => parent.id === id)) {
        return false;
    }
    const parent = parents.at(-1);
    if (parent && parent.kind !== "page" && parent.kind !== "group") {
        return false;
    }
    if (parent?.kind === "group" && (node.kind === "group" || node.kind === "page")) {
        return false;
    }
    if (node.kind === "page") {
        const height = node.children.some((child) => child.kind === "page") ? 2 : 1;
        if (parents.length + height > MAX_PAGE_DEPTH) {
            return false;
        }
    }
    const others = childrenOf(config, parentId).filter((other) => other.id !== id);
    const mixed = others.some((other) => (other.kind === "page") !== (node.kind === "page"));
    return !mixed && index >= 0 && index <= others.length;
}

export function moveNode(config: Config, id: string, parentId: string | undefined, index: number): void {
    if (!canMove(config, id, parentId, index)) {
        return;
    }
    const node = findNode(config, id)!;
    const target = childrenOf(config, parentId);
    removeNode(config, id);
    insertInto(target, node, parentId, index);
}

export function insertNode(config: Config, node: ConfigNode, parentId: string | undefined, index: number): void {
    insertInto(childrenOf(config, parentId), node, parentId, index);
}

function insertInto(target: ConfigNode[], node: ConfigNode, parentId: string | undefined, index: number) {
    target.splice(index, 0, node);
    // Only a page inside another page can have a subtitle.
    if (node.kind === "page" && parentId === undefined) {
        delete node.subtitle;
    }
}

const indexOf = (nodes: ConfigNode[], id: string) => nodes.findIndex((node) => node.id === id);

// The nodes from the top down to the one with this id.
function path(nodes: ConfigNode[], id: string): ConfigNode[] | undefined {
    for (const node of nodes) {
        if (node.id === id) {
            return [node];
        }
        const below = "children" in node ? path(node.children, id) : undefined;
        if (below) {
            return [node, ...below];
        }
    }
    return undefined;
}
