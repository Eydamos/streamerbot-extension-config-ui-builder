import { ref, shallowRef } from "vue";
import { canPlace, childrenOf, findNode, parentOf } from "../../model/edit";
import type { Config, ConfigNode } from "../../model/types";

/** index counts the other nodes of the parent. on: the element that takes the node at its end. */
interface Target {
    parentId: string | undefined;
    index: number;
    on?: string;
}

export interface Entry {
    node: ConfigNode;
    /** The copy that shows where the dragged node would land in another container. */
    ghost: boolean;
}

export function useDrag(
    config: () => Config,
    relocate: (id: string, parentId: string | undefined, index: number) => void,
    insert: (node: ConfigNode, parentId: string | undefined, index: number) => void,
) {
    const dragged = ref<string>();
    // Set while a copy is placed: the copy, and the node it comes from.
    const copy = shallowRef<ConfigNode>();
    let from: string | undefined;
    const moving = () => copy.value ?? findNode(config(), dragged.value!)!;
    const fits = (parentId: string | undefined, index: number) => canPlace(config(), moving(), parentId, index);
    const target = ref<Target>({ parentId: undefined, index: 0 });

    const others = (parentId: string | undefined) =>
        childrenOf(config(), parentId).filter((node) => node.id !== dragged.value);

    // Where the dragged node is. A copy starts behind its original.
    function origin(): Target {
        const id = from ?? dragged.value!;
        const parentId = parentOf(config(), id)?.id;
        const index = childrenOf(config(), parentId).findIndex((node) => node.id === id);
        return { parentId, index: from ? index + 1 : index };
    }

    function place(node: ConfigNode, original: string) {
        copy.value = node;
        from = original;
        dragged.value = node.id;
        target.value = origin();
    }

    function start(event: DragEvent, id: string) {
        const element = (event.target as HTMLElement).closest<HTMLElement>("[data-id]")!;
        // Firefox starts a drag only with data. The own type keeps it out of text inputs.
        event.dataTransfer?.setData("text/x-node", id);
        event.dataTransfer?.setDragImage(element, element.offsetWidth, 0);
        end();
        dragged.value = id;
        target.value = origin();
    }

    // Without preventDefault the browser allows no drop. A refused event goes on to the outer container.
    function accept(event: DragEvent, next: Target) {
        if (fits(next.parentId, next.index)) {
            event.preventDefault();
            event.stopPropagation();
            target.value = next;
        }
    }

    // The place is the number of other nodes above the pointer. So the space above the first one counts as first place.
    function overList(event: DragEvent, parentId?: string) {
        if (dragged.value === undefined) {
            return;
        }
        const items = (event.currentTarget as HTMLElement).querySelectorAll<HTMLElement>(
            `[data-id][data-parent="${parentId ?? ""}"]`,
        );
        const index = [...items].filter((item) => {
            const { top, height } = item.getBoundingClientRect();
            return item.dataset.id !== dragged.value && top + height / 2 < event.clientY;
        }).length;
        accept(event, { parentId, index });
    }

    // What no list and no entry took. The drop goes to the place that the preview shows.
    function overWindow(event: DragEvent, isList: boolean) {
        if (dragged.value === undefined) {
            return;
        }
        if (isList) {
            overList(event);
        }
        event.preventDefault();
    }

    // A group head, a navigation entry or a card. The middle takes the node in, the edges sort beside it.
    function overItem(event: DragEvent, node: ConfigNode, parentId?: string, open = false) {
        if (dragged.value === undefined) {
            return;
        }
        if (dragged.value === node.id) {
            event.preventDefault();
            event.stopPropagation();
            return;
        }
        const { top, height } = (event.currentTarget as HTMLElement).getBoundingClientRect();
        const ratio = (event.clientY - top) / height;
        // The body of an open group is below its head. So its lower edge is the first place inside. A node that
        // the group cannot take goes to the outer list, which sorts by the whole group and does not jump.
        if (open) {
            if (!fits(node.id, 0)) {
                return;
            }
            if (ratio >= 0.75) {
                accept(event, { parentId: node.id, index: 0 });
                return;
            }
        }
        const position = others(parentId).findIndex((other) => other.id === node.id);
        const end = "children" in node ? others(node.id).length : 0;
        const beside = fits(parentId, position);
        if (fits(node.id, end) && ((ratio > 0.25 && ratio < 0.75) || !beside)) {
            accept(event, { parentId: node.id, index: end, on: node.id });
        } else {
            accept(event, { parentId, index: position + (ratio < 0.5 ? 0 : 1) });
        }
    }

    // Also fires between the children of the window.
    function leave(event: DragEvent) {
        const window = event.currentTarget as HTMLElement;
        if (dragged.value !== undefined && !window.contains(event.relatedTarget as Node | null)) {
            target.value = origin();
        }
    }

    function end() {
        dragged.value = undefined;
        copy.value = undefined;
        from = undefined;
    }

    function drop() {
        if (dragged.value === undefined) {
            return;
        }
        const { parentId, index } = target.value;
        if (copy.value) {
            insert(copy.value, parentId, index);
        } else if (parentId !== origin().parentId || index !== origin().index) {
            relocate(dragged.value, parentId, index);
        }
        end();
    }

    /** The nodes of a container in the order on screen: during a drag the node is already at its new place. */
    function list(parentId?: string): Entry[] {
        const entries = childrenOf(config(), parentId).map((node) => ({ node, ghost: false }));
        const { parentId: landing, index, on } = target.value;
        // An append target is only highlighted, so that nothing moves away from under the pointer.
        if (dragged.value === undefined || on !== undefined || landing !== parentId) {
            return entries;
        }
        const at = entries.findIndex((entry) => entry.node.id === dragged.value);
        const entry = at >= 0 ? entries.splice(at, 1)[0]! : { node: moving(), ghost: true };
        entries.splice(index, 0, entry);
        return entries;
    }

    const isTarget = (id: string) => dragged.value !== undefined && target.value.on === id;

    return { dragged, copy, place, start, overList, overWindow, overItem, leave, end, drop, list, isTarget };
}
