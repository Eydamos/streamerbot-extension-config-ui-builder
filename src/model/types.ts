/** The key is the normalized language code. 'en' is required. */
export type LocalizedText = Record<string, string>;

export interface Config {
    author: string;
    name: string;
    title?: LocalizedText;
    version?: string;
    requireLibrary?: string;
    /** Languages besides 'en' that the dialogs offer, also before any text uses them. */
    languages?: string[];
    children: ConfigNode[];
}

// Not "Node", which is a DOM type.
export type ConfigNode = Page | Group | Field;
export type Field = TextField | BoolField | NumberField | ChoiceField | MultiChoiceField | RangeField | DurationField;
export type FieldKind = Field["kind"];

interface NodeBase {
    /** Internal only, not part of the code. */
    id: string;
    key: string;
}

export interface Page extends NodeBase {
    kind: "page";
    title: LocalizedText;
    subtitle?: LocalizedText;
    icon?: string;
    children: ConfigNode[];
}

export interface Group extends NodeBase {
    kind: "group";
    title: LocalizedText;
    help?: LocalizedText;
    expanded: boolean;
    switch?: { key: string; defaultOn: boolean };
    children: Field[];
}

interface FieldBase extends NodeBase {
    label: LocalizedText;
    help?: LocalizedText;
}

interface ValueField extends FieldBase {
    optional: boolean;
}

export interface TextField extends ValueField {
    kind: "text";
    default?: string;
    multiline?: number;
}

export interface BoolField extends FieldBase {
    kind: "bool";
    default: boolean;
    asCheckbox: boolean;
}

/** Numbers stay strings, so that long and decimal stay exact. */
export interface NumberField extends ValueField {
    kind: "integer" | "decimal";
    default?: string;
    min?: string;
    max?: string;
    step?: string;
    noSlider: boolean;
}

export interface Option {
    value: string;
    label: LocalizedText;
}

export interface ChoiceField extends ValueField {
    kind: "choice";
    options: Option[];
    default?: string;
}

export interface MultiChoiceField extends ValueField {
    kind: "multiChoice";
    options: Option[];
    /** Empty means no default. */
    default: string[];
    minSelected?: number;
    maxSelected?: number;
    asList: boolean;
}

/** time: HH:mm, date: yyyy-MM-dd, dateTime: yyyy-MM-ddTHH:mm */
export interface RangeField extends ValueField {
    kind: "time" | "date" | "dateTime";
    default?: string;
    min?: string;
    max?: string;
}

/** Whole seconds. */
export interface DurationField extends ValueField {
    kind: "duration";
    default?: number;
    min?: number;
    max?: number;
    allowDays: boolean;
}
