import type { Field, FieldKind, NumberField } from "./types";

// The type-specific properties, in the order of the dialog.
const NAMES = {
    optional: "Optional",
    default: "Default",
    min: "Minimum",
    max: "Maximum",
    step: "Step",
    multiline: "Lines",
    options: "Options",
    minSelected: "Minimum of chosen options",
    maxSelected: "Maximum of chosen options",
    asList: "Show as list",
    asCheckbox: "Show as checkbox",
    noSlider: "No slider",
    allowDays: "Allow days",
};

// Types that share their values.
const FAMILIES: FieldKind[][] = [
    ["integer", "decimal"],
    ["choice", "multiChoice"],
    ["date", "dateTime"],
];

export const sharesValues = (a: FieldKind, b: FieldKind) =>
    a === b || FAMILIES.some((family) => family.includes(a) && family.includes(b));

/** Keeps what fits the new type, and tells in notes what gets lost or changes. */
export function changeType(field: Field, kind: FieldKind): { field: Field; notes: string[] } {
    if (field.kind === kind) {
        return { field, notes: [] };
    }
    const result = convert(field, kind);
    const before = field as unknown as Record<string, unknown>;
    const after = result as unknown as Record<string, unknown>;
    const isSet = (value: unknown) =>
        value !== undefined && value !== false && !(Array.isArray(value) && !value.length);
    const notes = Object.entries(NAMES)
        .filter(([property]) => isSet(before[property]))
        .flatMap(([property, name]) => {
            if (!isSet(after[property])) {
                return [`${name} is removed.`];
            }
            return JSON.stringify(before[property]) === JSON.stringify(after[property]) ? [] : [`${name} changes.`];
        });
    return { field: result, notes };
}

// "2.0" is whole and becomes "2", "2.5" has no integer value.
const whole = (value: string | undefined) => (value === undefined ? undefined : /^(-?\d+)(\.0*)?$/.exec(value)?.[1]);

function convert(field: Field, kind: FieldKind): Field {
    const { id, key, label, help } = field;
    const base = { id, key, label, help };
    const optional = field.kind !== "bool" && field.optional;
    switch (kind) {
        case "bool":
            return { ...base, kind, default: false, asCheckbox: false };
        case "text":
            return { ...base, kind, optional };
        case "integer":
        case "decimal": {
            if (field.kind !== "integer" && field.kind !== "decimal") {
                return { ...base, kind, optional, noSlider: false };
            }
            const numbers: NumberField = { ...field, kind };
            if (kind === "integer") {
                for (const property of ["default", "min", "max", "step"] as const) {
                    numbers[property] = whole(numbers[property]);
                }
            }
            return numbers;
        }
        case "choice": {
            const multi = field.kind === "multiChoice" ? field : undefined;
            const single = multi?.default.length === 1 ? multi.default[0] : undefined;
            return { ...base, kind, optional, options: multi?.options ?? [], default: single };
        }
        case "multiChoice": {
            const choice = field.kind === "choice" ? field : undefined;
            const values = choice?.default === undefined ? [] : [choice.default];
            return { ...base, kind, optional, options: choice?.options ?? [], default: values, asList: false };
        }
        case "time":
        case "date":
        case "dateTime": {
            const adapt = (value: string | undefined) => {
                if (field.kind === "date" && kind === "dateTime") {
                    return value === undefined ? undefined : `${value}T00:00`;
                }
                return field.kind === "dateTime" && kind === "date" ? value?.slice(0, 10) : undefined;
            };
            const source = field.kind === "date" || field.kind === "dateTime" ? field : undefined;
            const [start, min, max] = [source?.default, source?.min, source?.max].map(adapt);
            return { ...base, kind, optional, default: start, min, max };
        }
        case "duration":
            return { ...base, kind, optional, allowDays: false };
    }
}
