import type { BoolField, Config, ConfigNode, Field, Group, Page, TextField } from "../../src/model/types";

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
