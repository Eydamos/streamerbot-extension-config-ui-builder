import { describe, expect, it } from "vitest";
import {
    allowedKinds,
    canMove,
    findNode,
    moveNode,
    parentOf,
    removeNode,
    saveNode,
    shiftNode,
} from "../../src/model/edit";
import type { Config, ConfigNode, Page } from "../../src/model/types";
import { config, group, page, text } from "../validation/builders";

// p1 > (a, g > b), p2 > q > c
const nested = () => config([page("p1", [text("a"), group("g", [text("b")])]), page("p2", [page("q", [text("c")])])]);
const shape = (nodes: ConfigNode[]): unknown[] =>
    nodes.map((node) => ("children" in node ? [node.key, shape(node.children)] : node.key));

describe("the config tree", () => {
    it("finds nodes and their parents on every level", () => {
        const c = nested();
        expect(findNode(c, "c")?.key).toBe("c");
        expect(parentOf(c, "c")?.key).toBe("q");
        expect(parentOf(c, "b")?.key).toBe("g");
        expect(parentOf(c, "p1")).toBeUndefined();
        expect(findNode(c, "x")).toBeUndefined();
    });

    it("saves into a container, replaces in place, removes and shifts anywhere", () => {
        const c = nested();
        saveNode(c, text("d"), "g");
        saveNode(c, text("e", { id: "a" }));
        expect(shape((findNode(c, "p1") as Page).children)).toEqual(["e", ["g", ["b", "d"]]]);
        shiftNode(c, "d", -1);
        shiftNode(c, "d", -1);
        shiftNode(c, "x", 1);
        removeNode(c, "c");
        removeNode(c, "x");
        expect(shape(c.children)).toEqual([
            ["p1", ["e", ["g", ["d", "b"]]]],
            ["p2", [["q", []]]],
        ]);
    });

    it("offers only what a container can hold", () => {
        const all = { fields: true, group: true, page: true };
        const pagesOnly = { fields: false, group: false, page: true };
        expect(allowedKinds(config([]))).toEqual(all);
        expect(allowedKinds(config([text("a")]))).toEqual({ ...all, page: false });
        expect(allowedKinds(config([group("g", [])]))).toEqual({ ...all, page: false });
        expect(allowedKinds(nested())).toEqual(pagesOnly);
        expect(allowedKinds(nested(), "p1")).toEqual({ ...all, page: false });
        expect(allowedKinds(nested(), "p2")).toEqual(pagesOnly);
        expect(allowedKinds(nested(), "q")).toEqual({ fields: true, group: true, page: false });
        expect(allowedKinds(nested(), "g")).toEqual({ fields: true, group: false, page: false });
    });

    it.each([
        ["into itself", "p1", "p1"],
        ["into its own child", "p2", "q"],
        ["a group into a group", "g", "h"],
        ["a page with pages below a page", "p2", "p3"],
        ["a page next to fields", "p3", "p1"],
        ["a field next to pages", "a", "p2"],
        ["a field next to the pages on the top", "a", undefined],
        ["a page into a group", "p3", "g"],
        ["into a field", "a", "b"],
        ["a page to level 3", "p3", "q"],
        ["an unknown node", "x", "p1"],
    ])("does not move %s", (_name, id, parent) => {
        const c: Config = nested();
        c.children.push(page("p3", []), page("p4", [group("h", [])]));
        const before = shape(c.children);
        expect(canMove(c, id, parent, 0)).toBe(false);
        moveNode(c, id, parent, 0);
        expect(shape(c.children)).toEqual(before);
    });

    it("moves between containers at the wanted place", () => {
        const c = nested();
        moveNode(c, "a", "g", 0);
        moveNode(c, "g", "q", 1);
        expect(shape(c.children)).toEqual([
            ["p1", []],
            ["p2", [["q", ["c", ["g", ["a", "b"]]]]]],
        ]);
        expect(canMove(c, "c", "p1", 1)).toBe(false);
        expect(canMove(c, "c", "p1", 0)).toBe(true);
    });

    it("drops the subtitle of a page that comes to the top", () => {
        const c = nested();
        (findNode(c, "q") as Page).subtitle = { en: "s" };
        moveNode(c, "q", "p2", 0);
        expect((findNode(c, "q") as Page).subtitle).toBeDefined();
        moveNode(c, "q", undefined, 0);
        expect(findNode(c, "q")).not.toHaveProperty("subtitle");
        expect(shape(c.children)[0]).toEqual(["q", ["c"]]);
    });
});
