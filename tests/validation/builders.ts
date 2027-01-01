import type {
    BoolField,
    ChoiceField,
    Config,
    ConfigNode,
    DurationField,
    Field,
    Group,
    MultiChoiceField,
    NumberField,
    Option,
    Page,
    RangeField,
    TextField,
} from "../../src/model/types";

export const config = (children: ConfigNode[], extra: Partial<Config> = {}): Config => ({
    author: "anna",
    name: "example",
    children,
    ...extra,
});

export const page = (key: string, children: ConfigNode[], extra: Partial<Page> = {}): Page => ({
    kind: "page",
    id: key,
    key,
    title: { en: key },
    children,
    ...extra,
});

export const group = (key: string, children: Field[], extra: Partial<Group> = {}): Group => ({
    kind: "group",
    id: key,
    key,
    title: { en: key },
    expanded: false,
    children,
    ...extra,
});

export const text = (key: string, extra: Partial<TextField> = {}): TextField => ({
    kind: "text",
    id: key,
    key,
    label: { en: key },
    optional: false,
    ...extra,
});

export const bool = (key: string, extra: Partial<BoolField> = {}): BoolField => ({
    kind: "bool",
    id: key,
    key,
    label: { en: key },
    default: false,
    asCheckbox: false,
    ...extra,
});

const base = (key: string) => ({ id: key, key, label: { en: key }, optional: false });

export const option = (value: string, label = value.toUpperCase()): Option => ({ value, label: { en: label } });

export const numberField = (key: string, extra: Partial<NumberField> = {}): NumberField => ({
    ...base(key),
    kind: "integer",
    noSlider: false,
    ...extra,
});

export const choice = (key: string, extra: Partial<ChoiceField> = {}): ChoiceField => ({
    ...base(key),
    kind: "choice",
    options: [option("a"), option("b")],
    ...extra,
});

export const multiChoice = (key: string, extra: Partial<MultiChoiceField> = {}): MultiChoiceField => ({
    ...base(key),
    kind: "multiChoice",
    options: [option("a"), option("b")],
    default: [],
    asList: false,
    ...extra,
});

export const range = (key: string, extra: Partial<RangeField> = {}): RangeField => ({
    ...base(key),
    kind: "date",
    ...extra,
});

export const duration = (key: string, extra: Partial<DurationField> = {}): DurationField => ({
    ...base(key),
    kind: "duration",
    allowDays: false,
    ...extra,
});
