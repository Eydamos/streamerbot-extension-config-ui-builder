import { onBeforeUnmount, onMounted, type Ref } from "vue";
import type { ConfigNode } from "../../model/types";
import type { useDrag } from "./useDrag";

const WRITABLE = "textarea:not([readonly]), input:not([readonly], [type=checkbox])";

/**
 * Ctrl+C remembers the node under the mouse, or else the focused one. Ctrl+V lets a copy of it follow the
 * mouse until a click places it. The clipboard of the system stays as it is.
 */
export function useCopyPaste(
    root: Readonly<Ref<HTMLElement | null>>,
    drag: ReturnType<typeof useDrag>,
    copyOf: (id: string) => ConfigNode | undefined,
) {
    let hovered: string | undefined;
    let remembered: string | undefined;

    const nodeOf = (element: EventTarget | null) =>
        element instanceof Element && root.value?.contains(element)
            ? element.closest<HTMLElement>("[data-id]")?.dataset.id
            : undefined;

    function keydown(event: KeyboardEvent) {
        if (event.key === "Escape" && drag.copy.value) {
            drag.end();
            return;
        }
        const target = event.target as Element;
        if (
            !(event.ctrlKey || event.metaKey) ||
            event.altKey ||
            event.shiftKey ||
            target.matches(WRITABLE) ||
            document.querySelector("dialog[open]")
        ) {
            return;
        }
        const key = event.key.toLowerCase();
        if (key === "c" && !window.getSelection()?.toString()) {
            remembered = hovered ?? nodeOf(document.activeElement) ?? remembered;
        } else if (key === "v" && remembered) {
            const copy = copyOf(remembered);
            if (copy) {
                event.preventDefault();
                drag.place(copy, remembered);
            }
        }
    }

    function mouseover(event: MouseEvent) {
        hovered = nodeOf(event.target);
    }

    // The handlers of a drag place the copy too, so the mouse speaks their language.
    function mousemove({ target, clientX, clientY }: MouseEvent) {
        if (drag.copy.value) {
            const over = new MouseEvent("dragover", { bubbles: true, cancelable: true, clientX, clientY });
            target!.dispatchEvent(over);
        }
    }

    // Before every other handler, so that the click which places the copy does nothing else.
    function click(event: MouseEvent) {
        if (!drag.copy.value) {
            return;
        }
        event.preventDefault();
        event.stopPropagation();
        if (root.value!.contains(event.target as Node)) {
            drag.drop();
        } else {
            drag.end();
        }
    }

    const listeners = Object.entries({ keydown, mouseover, mousemove, click } as unknown as Record<
        string,
        EventListener
    >);
    const each = (method: "addEventListener" | "removeEventListener") =>
        listeners.forEach(([type, listener]) => window[method](type, listener, true));

    onMounted(() => each("addEventListener"));
    onBeforeUnmount(() => each("removeEventListener"));
}
