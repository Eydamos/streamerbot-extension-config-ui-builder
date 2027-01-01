import { inject, type InjectionKey, ref, type Ref } from "vue";
import { resolveText } from "../../model/localized";
import type { Config, Group, LocalizedText } from "../../model/types";
import type { useDrag } from "./useDrag";

/** What the parts of the preview share. The preview owns it, the changes of the config happen outside. */
export interface PreviewContext {
    config: () => Config;
    drag: ReturnType<typeof useDrag>;
    add: (parentId?: string) => void;
    addPage: (parentId?: string) => void;
    edit: (id: string) => void;
    remove: (id: string) => void;
    duplicate: (id: string) => void;
    shift: (id: string, offset: -1 | 1) => void;
    isOpen: (group: Group) => boolean;
    toggle: (group: Group) => void;
    select: (pageId: string) => void;
    /** The problems of one node as one text. */
    problem: (id: string) => string | undefined;
}

/** The language the preview shows. */
export const CULTURE: InjectionKey<Readonly<Ref<string>>> = Symbol("culture");

export const useCulture = () => inject(CULTURE, ref("en"));

/** Resolves a text of the config in the preview language. */
export function useText() {
    const culture = useCulture();
    return (text: LocalizedText | undefined) => resolveText(text, culture.value);
}

export const PREVIEW: InjectionKey<PreviewContext> = Symbol("preview");

export const usePreview = () => inject(PREVIEW)!;
