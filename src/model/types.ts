/** The key is the normalized language code. 'en' is required. */
export type LocalizedText = Record<string, string>;

export interface Config {
    author: string;
    name: string;
    title?: LocalizedText;
    version?: string;
    requireLibrary?: string;
    children: ConfigNode[];
}

// Not "Node", which is a DOM type.
export type ConfigNode = Page | Group | Field;
export type Field = TextField | BoolField;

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

export interface TextField extends FieldBase {
    kind: "text";
    optional: boolean;
    default?: string;
    multiline?: number;
}

export interface BoolField extends FieldBase {
    kind: "bool";
    default: boolean;
    asCheckbox: boolean;
}
