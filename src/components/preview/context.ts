import { inject, type InjectionKey } from "vue";
import type { Config, Group } from "../../model/types";
import type { useDrag } from "./useDrag";

/** What the parts of the preview share. The preview owns it, the changes of the config happen outside. */
export interface PreviewContext {
    config: () => Config;
    drag: ReturnType<typeof useDrag>;
    add: (parentId?: string) => void;
    addPage: (parentId?: string) => void;
    edit: (id: string) => void;
    remove: (id: string) => void;
    shift: (id: string, offset: -1 | 1) => void;
    isOpen: (group: Group) => boolean;
    toggle: (group: Group) => void;
    select: (pageId: string) => void;
    /** The problems of one node as one text. */
    problem: (id: string) => string | undefined;
}

export const PREVIEW: InjectionKey<PreviewContext> = Symbol("preview");

export const usePreview = () => inject(PREVIEW)!;
