import { sharesValues } from "../../model/changeType";
import type { FieldKind } from "../../model/types";
import type { Draft } from "./draft";

// The inputs that depend on the type. The others stay as they are over each switch.
const SPECIFIC = [
    "default",
    "min",
    "max",
    "step",
    "lines",
    "defaultOn",
    "asCheckbox",
    "noSlider",
    "asList",
    "allowDays",
    "options",
    "minSelected",
    "maxSelected",
    "durations",
] as const;

// A draft is plain data. structuredClone does not take the proxy of Vue.
const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/**
 * Remembers what each type showed, so that the way back to a type loses nothing. What was typed since then under a
 * type that shares its values is newer and stays.
 */
export function typeMemory(start: Draft) {
    const left = new Map<FieldKind, Draft>();
    let produced = copy(start);

    function change<K extends keyof Draft>(to: Draft, from: Draft, property: K) {
        to[property] = copy(from[property]);
    }

    return {
        /** current is left, next is what the conversion gives for the new type. Gives what the dialog shows. */
        switch(current: Draft, next: Draft): { draft: Draft; restored: boolean } {
            const before = current.kind!;
            const kind = next.kind!;
            const typed = SPECIFIC.filter((name) => JSON.stringify(current[name]) !== JSON.stringify(produced[name]));
            for (const [type, draft] of left) {
                if (sharesValues(type, before)) {
                    typed.forEach((name) => change(draft, current, name));
                }
            }
            left.set(before, copy(current));
            const kept = left.get(kind);
            const newer = sharesValues(before, kind) ? typed : [];
            if (kept) {
                SPECIFIC.filter((name) => !newer.includes(name)).forEach((name) => change(next, kept, name));
            }
            produced = copy(next);
            return { draft: next, restored: !!kept && !newer.length };
        },
        /** For the first type of a new field, which nothing was converted for. */
        start(draft: Draft) {
            produced = copy(draft);
        },
    };
}
