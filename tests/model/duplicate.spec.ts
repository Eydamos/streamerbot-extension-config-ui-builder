import { describe, expect, it } from "vitest";
import { copyNode, duplicateNode } from "../../src/model/duplicate";
import type { Config, Group, Page, TextField } from "../../src/model/types";
import { validateConfig } from "../../src/validation/validateConfig";
import { choice, config, group, page, text } from "../validation/builders";

const keys = (all: Config) => all.children.map((node) => node.key);

describe("duplicateNode", () => {
    it("puts the copy behind the original, with the next free key and a new id", () => {
        const all = config([text("sound"), text("other")]);
        const id = duplicateNode(all, "sound")!;
        expect(keys(all)).toEqual(["sound", "sound_2", "other"]);
        expect(all.children[1]!.id).toBe(id);
        expect(id).not.toBe("sound");
        duplicateNode(all, id);
        duplicateNode(all, "sound");
        expect(keys(all)).toEqual(["sound", "sound_4", "sound_2", "sound_3", "other"]);
    });

    const label = (all: Config, index: number) => (all.children[index] as TextField).label;

    it("adds the number of the key to the label in every language", () => {
        const all = config([text("sound", { label: { en: "Sound", de: "Ton" } })]);
        const second = duplicateNode(all, "sound")!;
        expect(label(all, 1)).toEqual({ en: "Sound (2)", de: "Ton (2)" });
        duplicateNode(all, second);
        expect(label(all, 2)).toEqual({ en: "Sound (3)", de: "Ton (3)" });
    });

    it("keeps a number in the label that is not from the key", () => {
        const all = config([text("top", { label: { en: "Top (10)" } })]);
        duplicateNode(all, "top");
        expect(label(all, 1)).toEqual({ en: "Top (10) (2)" });
    });

    it("numbers the title of a group, but nothing inside it", () => {
        const all = config([group("sounds", [text("inner")])]);
        duplicateNode(all, "sounds");
        const copy = all.children[1] as Group;
        expect([copy.title, copy.children[0]!.label]).toEqual([{ en: "sounds (2)" }, { en: "inner" }]);
    });

    it("gives new keys and ids to a group, its switch and its fields", () => {
        const field = text("inner");
        const all = config([group("sounds", [field], { switch: { key: "sounds_on", defaultOn: true } })]);
        duplicateNode(all, "sounds");
        const copy = all.children[1] as Group;
        expect([copy.key, copy.switch!.key, copy.children[0]!.key]).toEqual(["sounds_2", "sounds_on_2", "inner_2"]);
        expect(copy.children[0]!.id).not.toBe(field.id);
        expect(validateConfig(all)).toEqual([]);
    });

    it("copies a subpage on its level", () => {
        const all = config([page("top", [page("sub", [text("a")])])]);
        duplicateNode(all, "sub");
        expect((all.children[0] as Page).children.map((node) => node.key)).toEqual(["sub", "sub_2"]);
    });

    it("cuts a long key, so that the copy stays valid", () => {
        const all = config([text("a".repeat(64))]);
        duplicateNode(all, "a".repeat(64));
        expect(all.children[1]!.key).toBe(`${"a".repeat(62)}_2`);
        expect(validateConfig(all)).toEqual([]);
    });

    it("counts on from a number only while it is short", () => {
        const all = config([text("a_99999999999999999999")]);
        duplicateNode(all, "a_99999999999999999999");
        expect(all.children[1]!.key).toBe("a_99999999999999999999_2");
    });

    it("keeps the original when the copy changes", () => {
        const all = config([choice("pick")]);
        const before = JSON.stringify(all.children[0]);
        const copy = copyNode(all, "pick") as ReturnType<typeof choice>;
        copy.options[0]!.label.en = "changed";
        expect(JSON.stringify(all.children[0])).toBe(before);
        expect(all.children).toHaveLength(1);
    });

    it("does nothing for an unknown node", () => {
        const all = config([]);
        expect(duplicateNode(all, "x")).toBeUndefined();
        expect(copyNode(all, "x")).toBeUndefined();
    });
});
