import { fromRows, type TextRow, toRows } from "../../model/localized";
import type { Field, FieldKind } from "../../model/types";

export const KIND_NAMES: Record<FieldKind, string> = {
    text: "Text",
    integer: "Integer",
    decimal: "Decimal",
    bool: "Toggle",
    choice: "Choice",
    multiChoice: "Multi choice",
    time: "Time",
    date: "Date",
    dateTime: "Date and time",
    duration: "Duration",
};

export type Bound = "default" | "min" | "max";

export interface OptionDraft {
    /** Identifies the row, because the value can change. */
    row: number;
    value: string;
    label: TextRow[];
    isDefault: boolean;
}

export type DurationDraft = Record<"d" | "h" | "m" | "s", string>;

/** The inputs of the field dialog: text and checkboxes only, as the user typed them. */
export interface Draft {
    kind?: FieldKind;
    key: string;
    label: TextRow[];
    help: TextRow[];
    /** The languages of the config, which each new text offers. */
    cultures: string[];
    optional: boolean;
    /** Default of text, number, time and date fields. */
    default: string;
    min: string;
    max: string;
    step: string;
    lines: string;
    defaultOn: boolean;
    asCheckbox: boolean;
    noSlider: boolean;
    asList: boolean;
    allowDays: boolean;
    options: OptionDraft[];
    minSelected: string;
    maxSelected: string;
    durations: Record<Bound, DurationDraft>;
    /** Inputs that hold a half typed number or date, for which the browser gives no value. */
    bad: Record<string, boolean>;
}

let rows = 0;

export const newOption = (cultures: string[] = []): OptionDraft => ({
    row: ++rows,
    value: "",
    label: toRows(undefined, cultures),
    isDefault: false,
});

const UNITS = { d: 86400, h: 3600, m: 60, s: 1 };

function durationDraft(seconds: number | undefined, allowDays: boolean): DurationDraft {
    if (seconds === undefined) {
        return { d: "", h: "", m: "", s: "" };
    }
    const days = allowDays ? Math.floor(seconds / UNITS.d) : 0;
    const rest = seconds - days * UNITS.d;
    return {
        d: allowDays ? String(days) : "",
        h: String(Math.floor(rest / UNITS.h)),
        m: String(Math.floor(rest / UNITS.m) % 60),
        s: String(rest % 60),
    };
}

// All parts empty means not set. Anything but digits gives NaN, which the validation reports.
function seconds(parts: DurationDraft, allowDays: boolean): number | undefined {
    const entries = Object.entries(UNITS)
        .filter(([unit]) => unit !== "d" || allowDays)
        .map(([unit, size]) => [parts[unit as keyof DurationDraft].trim(), size] as const);
    if (entries.every(([text]) => !text)) {
        return undefined;
    }
    return entries.reduce((sum, [text, size]) => sum + (/^\d*$/.test(text) ? Number(text) * size : NaN), 0);
}

export function toDraft(field?: Field, cultures: string[] = []): Draft {
    const draft: Draft = {
        kind: field?.kind,
        key: field?.key ?? "",
        label: toRows(field?.label, cultures),
        help: toRows(field?.help, cultures),
        cultures,
        optional: false,
        default: "",
        min: "",
        max: "",
        step: "",
        lines: "",
        defaultOn: false,
        asCheckbox: false,
        noSlider: false,
        asList: false,
        allowDays: false,
        options: [],
        minSelected: "",
        maxSelected: "",
        durations: {
            default: durationDraft(undefined, false),
            min: durationDraft(undefined, false),
            max: durationDraft(undefined, false),
        },
        bad: {},
    };
    if (!field) {
        return draft;
    }
    if (field.kind === "bool") {
        return { ...draft, defaultOn: field.default, asCheckbox: field.asCheckbox };
    }
    draft.optional = field.optional;
    switch (field.kind) {
        case "text":
            return { ...draft, default: field.default ?? "", lines: field.multiline?.toString() ?? "" };
        case "integer":
        case "decimal": {
            const { step = "", noSlider } = field;
            return {
                ...draft,
                default: field.default ?? "",
                min: field.min ?? "",
                max: field.max ?? "",
                step,
                noSlider,
            };
        }
        case "time":
        case "date":
        case "dateTime":
            return { ...draft, default: field.default ?? "", min: field.min ?? "", max: field.max ?? "" };
        case "duration": {
            const parts = (value: number | undefined) => durationDraft(value, field.allowDays);
            const durations = { default: parts(field.default), min: parts(field.min), max: parts(field.max) };
            return { ...draft, allowDays: field.allowDays, durations };
        }
        case "choice":
        case "multiChoice": {
            const defaults: (string | undefined)[] = field.kind === "choice" ? [field.default] : field.default;
            const options = field.options.map(({ value, label }) => ({
                ...newOption(),
                value,
                label: toRows(label, cultures),
                isDefault: defaults.includes(value),
            }));
            if (field.kind === "choice") {
                return { ...draft, options };
            }
            const minSelected = field.minSelected?.toString() ?? "";
            const maxSelected = field.maxSelected?.toString() ?? "";
            return { ...draft, options, minSelected, maxSelected, asList: field.asList };
        }
    }
}

/** original keeps the id and the other languages. */
export function toField(draft: Draft, original?: Field): Field {
    const base = {
        id: original?.id ?? crypto.randomUUID(),
        key: draft.key,
        label: fromRows(draft.label) ?? {},
        help: fromRows(draft.help),
    };
    const kind = draft.kind!;
    if (kind === "bool") {
        return { ...base, kind, default: draft.defaultOn, asCheckbox: draft.asCheckbox };
    }
    const common = { ...base, optional: draft.optional };
    // A half typed input must not count as empty.
    const typed = (property: Bound | "step") => (draft.bad[property] ? "invalid" : draft[property] || undefined);
    const count = (property: "minSelected" | "maxSelected") => {
        const text = draft[property].trim();
        return draft.bad[property] ? NaN : text ? Number(text) : undefined;
    };
    const options = draft.options.map(({ value, label }) => ({ value, label: fromRows(label) ?? {} }));
    const chosen = draft.options.filter((option) => option.isDefault).map((option) => option.value);
    switch (kind) {
        case "text": {
            const lines = draft.lines.trim() ? Number(draft.lines) : undefined;
            // One line is a text without lines. The library refuses 1.
            const multiline = draft.bad.lines ? NaN : lines === 1 ? undefined : lines;
            // A single-line input does not show line breaks, so they must not stay in the value.
            const value = multiline ? draft.default : draft.default.replace(/[\r\n]/g, "");
            return { ...common, kind, default: value || undefined, multiline };
        }
        case "integer":
        case "decimal": {
            const number = (property: Bound | "step") =>
                draft.bad[property] ? "invalid" : draft[property].trim().replace(",", ".") || undefined;
            const [start, min, max, step] = (["default", "min", "max", "step"] as const).map(number);
            return { ...common, kind, default: start, min, max, step, noSlider: draft.noSlider };
        }
        case "time":
        case "date":
        case "dateTime":
            return { ...common, kind, default: typed("default"), min: typed("min"), max: typed("max") };
        case "duration": {
            const [start, min, max] = (["default", "min", "max"] as const).map((name) => {
                const bad = Object.keys(UNITS).some((unit) => draft.bad[`${name}.${unit}`]);
                return bad ? NaN : seconds(draft.durations[name], draft.allowDays);
            });
            return { ...common, kind, default: start, min, max, allowDays: draft.allowDays };
        }
        case "choice":
            return { ...common, kind, options, default: chosen[0] };
        case "multiChoice":
            return {
                ...common,
                kind,
                options,
                default: chosen,
                minSelected: count("minSelected"),
                maxSelected: count("maxSelected"),
                asList: draft.asList,
            };
    }
}
