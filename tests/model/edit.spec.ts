import { describe, expect, it } from "vitest";
import { migrateIntoPage, newConfig, removeNode, saveNode, shiftNode } from "../../src/model/edit";
import type { Page } from "../../src/model/types";
import { bool, config, group, page, text } from "../validation/builders";

const keys = (c: ReturnType<typeof config>) => c.children.map((node) => node.key);

describe("editing the config", () => {
    it("starts empty with the default versions", () => {
        expect(newConfig()).toEqual({ author: "", name: "", version: "1.0.0", requireLibrary: "0.5.1", children: [] });
    });

    it("appends a new field and replaces an existing one in place", () => {
        const c = config([text("a"), text("b")]);
        saveNode(c, bool("c"));
        saveNode(c, text("x", { id: "a" }));
        expect(keys(c)).toEqual(["x", "b", "c"]);
    });

    it("moves among siblings and stops at the ends", () => {
        const c = config([text("a"), text("b")]);
        shiftNode(c, "a", -1);
        shiftNode(c, "b", 1);
        shiftNode(c, "unknown", 1);
        expect(keys(c)).toEqual(["a", "b"]);
        shiftNode(c, "b", -1);
        expect(keys(c)).toEqual(["b", "a"]);
    });

    it("moves a node over several places", () => {
        const c = config([text("a"), text("b"), text("c")]);
        shiftNode(c, "a", 2);
        expect(keys(c)).toEqual(["b", "c", "a"]);
        shiftNode(c, "a", -2);
        expect(keys(c)).toEqual(["a", "b", "c"]);
    });

    it("moves everything into the new page", () => {
        const c = config([text("a"), group("g", [text("b")])]);
        migrateIntoPage(c, page("p", []));
        expect(keys(c)).toEqual(["p"]);
        expect((c.children[0] as Page).children.map((node) => node.key)).toEqual(["a", "g"]);
    });

    it("removes by id", () => {
        const c = config([text("a"), text("b")]);
        removeNode(c, "a");
        removeNode(c, "unknown");
        expect(keys(c)).toEqual(["b"]);
    });
});
