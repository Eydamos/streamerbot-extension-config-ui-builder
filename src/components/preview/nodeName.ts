import type { ConfigNode, LocalizedText } from "../../model/types";

export const nodeName = (node: ConfigNode, text: (value: LocalizedText) => string) =>
    text(node.kind === "page" || node.kind === "group" ? node.title : node.label) || node.key;
