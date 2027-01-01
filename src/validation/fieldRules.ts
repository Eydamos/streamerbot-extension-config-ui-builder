import type {
    DurationField,
    Field,
    LocalizedText,
    MultiChoiceField,
    NumberField,
    Option,
    RangeField,
} from "../model/types";
import { compareDecimal, isDecimalDifference, isOnStep, MAX_DECIMAL } from "./decimal";

type Report = (code: string, message: string, property: string) => void;
type CheckText = (text: LocalizedText | undefined, what: string, property: string) => void;

const MAX_INT = 2147483647;
const MIN_LONG = -9223372036854775808n;
const MAX_LONG = 9223372036854775807n;
const MAX_PLACES = 28;
// TimeSpan.MaxValue in whole seconds.
const MAX_SECONDS = 922337203685;

export function checkField(field: Field, report: Report, checkText: CheckText): void {
    checkText(field.label, "label", "label");
    checkText(field.help, "help text", "help");
    switch (field.kind) {
        case "text": {
            if (field.default && !field.default.trim()) {
                report("TextDefaultEmpty", "The default text must not be empty or only spaces.", "default");
            }
            const lines = field.multiline;
            if (lines !== undefined && !(Number.isInteger(lines) && lines >= 1 && lines <= MAX_INT)) {
                report("MultilineInvalid", `Lines must be a whole number from 1 to ${MAX_INT}.`, "multiline");
            }
            break;
        }
        case "integer":
        case "decimal":
            checkNumber(field, report);
            break;
        case "choice":
            checkOptions(field.options, report, checkText);
            if (field.default !== undefined) {
                checkKnown([field.default], field.options, report);
            }
            break;
        case "multiChoice":
            checkOptions(field.options, report, checkText);
            checkSelection(field, report);
            break;
        case "time":
        case "date":
        case "dateTime":
            checkMoment(field, report);
            break;
        case "duration":
            checkDuration(field, report);
            break;
    }
}

const BOUNDS = ["default", "min", "max"] as const;

// Values with a wrong format are reported and then left out of the range check.
function checkRange<T>(
    values: Partial<Record<"default" | "min" | "max", T>>,
    compare: (a: T, b: T) => number,
    report: Report,
) {
    const { default: start, min, max } = values;
    if (min !== undefined && max !== undefined && compare(min, max) > 0) {
        report("RangeInvalid", "The minimum is greater than the maximum.", "max");
    }
    const below = start !== undefined && min !== undefined && compare(start, min) < 0;
    const above = start !== undefined && max !== undefined && compare(start, max) > 0;
    if (below || above) {
        report("DefaultOutOfRange", "The default is outside the range of the minimum and the maximum.", "default");
    }
}

function isNumber(value: string, kind: NumberField["kind"]): boolean {
    if (kind === "integer") {
        return /^-?\d+$/.test(value) && BigInt(value) >= MIN_LONG && BigInt(value) <= MAX_LONG;
    }
    const match = /^-?(\d+)(?:\.(\d+))?$/.exec(value);
    const fraction = match?.[2] ?? "";
    return !!match && fraction.length <= MAX_PLACES && BigInt(match[1] + fraction) <= MAX_DECIMAL;
}

function checkNumber(field: NumberField, report: Report) {
    const valid: Partial<Record<"default" | "min" | "max" | "step", string>> = {};
    for (const property of [...BOUNDS, "step"] as const) {
        const value = field[property];
        if (value === undefined) {
            continue;
        }
        if (isNumber(value, field.kind)) {
            valid[property] = value;
        } else {
            const what = field.kind === "integer" ? "a whole number" : "a decimal number";
            report("ValueInvalid", `The value is not ${what} in the allowed range.`, property);
        }
    }
    checkRange(valid, compareDecimal, report);
    if (valid.step === undefined) {
        return;
    }
    if (compareDecimal(valid.step, "0") <= 0) {
        report("StepInvalid", "The step must be greater than 0.", "step");
    } else if (valid.default !== undefined && !isDecimalDifference(valid.default, valid.min ?? "0")) {
        report("DefaultOffStepGrid", "The default is too far from the minimum to check the step.", "default");
    } else if (valid.default !== undefined && !isOnStep(valid.default, valid.min, valid.step)) {
        report(
            "DefaultOffStepGrid",
            "The default does not fit the step. It has to be the minimum (or 0) plus a whole number of steps.",
            "default",
        );
    }
}

export function isDate(value: string): boolean {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) {
        return false;
    }
    const [year, month, day] = match.slice(1).map(Number) as [number, number, number];
    const date = new Date(0);
    // Date.UTC reads the years 0 to 99 as 1900 to 1999.
    date.setUTCFullYear(year, month - 1, day);
    return year >= 1 && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export const isTime = (value: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

const FORMATS: Record<RangeField["kind"], [what: string, valid: (value: string) => boolean]> = {
    time: ["a time from 00:00 to 23:59", isTime],
    date: ["a date", isDate],
    dateTime: [
        "a date with a time",
        (value) => isDate(value.slice(0, 10)) && /^.{10}T/.test(value) && isTime(value.slice(11)),
    ],
};

function checkMoment(field: RangeField, report: Report) {
    const [what, isValid] = FORMATS[field.kind];
    const valid: Partial<Record<"default" | "min" | "max", string>> = {};
    for (const property of BOUNDS) {
        const value = field[property];
        if (value === undefined) {
            continue;
        }
        if (isValid(value)) {
            valid[property] = value;
        } else {
            report("ValueInvalid", `The value is not ${what}.`, property);
        }
    }
    // All formats have a fixed width, so the text order is the time order.
    checkRange(valid, (a, b) => (a === b ? 0 : a < b ? -1 : 1), report);
}

function checkDuration(field: DurationField, report: Report) {
    const valid: Partial<Record<"default" | "min" | "max", number>> = {};
    for (const property of BOUNDS) {
        const value = field[property];
        if (value === undefined) {
            continue;
        }
        if (value < 0) {
            report("DurationNegative", "A duration must not be negative.", property);
        } else if (!Number.isInteger(value) || value > MAX_SECONDS) {
            report("ValueInvalid", "A duration is a whole number of seconds that is not too large.", property);
        } else {
            valid[property] = value;
        }
    }
    checkRange(valid, (a, b) => a - b, report);
}

function checkOptions(options: Option[], report: Report, checkText: CheckText) {
    if (!options.length) {
        report("OptionsMissing", "The field needs at least one option.", "options");
    }
    const seen = new Set<string>();
    const reported = new Set<string>();
    options.forEach(({ value, label }, index) => {
        checkText(label, `label of the option '${value}'`, `options.${index}.label`);
        // char.IsWhiteSpace of C# also counts U+0085.
        if (!value || /^[\s\u0085]|[\s\u0085]$/.test(value)) {
            report(
                "OptionValueInvalid",
                `The option value '${value}' must not be empty and must not start or end with a space.`,
                `options.${index}.value`,
            );
        }
        if (seen.has(value) && !reported.has(value)) {
            reported.add(value);
            report(
                "OptionValueDuplicate",
                `The option value '${value}' is used more than once.`,
                `options.${index}.value`,
            );
        }
        seen.add(value);
    });
}

function checkKnown(values: string[], options: Option[], report: Report) {
    for (const value of new Set(values)) {
        if (!options.some((option) => option.value === value)) {
            report("DefaultNotAnOption", `The default '${value}' is not one of the options.`, "default");
        }
    }
}

function checkSelection(field: MultiChoiceField, report: Report) {
    const { minSelected: min, maxSelected: max, options } = field;
    const invalid = (message: string, property: string) => report("SelectionRangeInvalid", message, property);
    for (const [property, count] of [
        ["minSelected", min],
        ["maxSelected", max],
    ] as const) {
        if (count !== undefined && !(Number.isInteger(count) && count >= 0 && count <= options.length)) {
            invalid("This must be a whole number from 0 to the number of options.", property);
        }
    }
    if (min !== undefined && max !== undefined && min > max) {
        invalid("The minimum of chosen options is greater than the maximum.", "maxSelected");
    }
    if (!field.optional && min === 0) {
        report("SelectionMinZeroOnRequired", "A required choice cannot have the minimum 0.", "minSelected");
    }
    if (!field.default.length) {
        return;
    }
    checkKnown(field.default, options, report);
    if (new Set(field.default).size !== field.default.length) {
        report("SelectionDefaultDuplicate", "The default lists an option more than once.", "default");
    }
    const lowest = min ?? (field.optional ? 0 : 1);
    if (field.default.length < lowest || (max !== undefined && field.default.length > max)) {
        report("SelectionDefaultOutOfRange", "The default does not fit the minimum and maximum of options.", "default");
    }
}
