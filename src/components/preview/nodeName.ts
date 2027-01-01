import type { ConfigNode } from "../../model/types";

export const nodeName = (node: ConfigNode) =>
    (node.kind === "page" || node.kind === "group" ? node.title : node.label).en ?? node.key;
