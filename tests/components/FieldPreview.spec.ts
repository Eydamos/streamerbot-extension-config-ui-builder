import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import FieldPreview from "../../src/components/preview/FieldPreview.vue";
import type { Field } from "../../src/model/types";
import { choice, duration, multiChoice, numberField, option, range, text } from "../validation/builders";

const show = (field: Field) => mount(FieldPreview, { props: { field } });
const values = (field: Field) =>
    show(field)
        .findAll<HTMLInputElement>("input:not([type=range]):not([type=checkbox])")
        .map((input) => input.element.value);

describe("FieldPreview", () => {
    it("shows a slider only with both limits and without noSlider", () => {
        const slider = (extra: object) => show(numberField("a", extra)).find('input[type="range"]');
        expect(slider({ min: "0" }).exists()).toBe(false);
        expect(slider({ min: "0", max: "10", noSlider: true }).exists()).toBe(false);
        const shown = slider({ min: "0", max: "10", default: "5" });
        expect((shown.element as HTMLInputElement).value).toBe("5");
        expect(shown.attributes()).toMatchObject({ disabled: "", tabindex: "-1" });
        expect(values(numberField("a", { default: "7" }))).toEqual(["7"]);
    });

    it("shows the label of the chosen option, or nothing", () => {
        expect(values(choice("a", { default: "b" }))).toEqual(["B"]);
        expect(values(choice("a"))).toEqual([""]);
    });

    it("shows how many options of a multi choice are chosen", () => {
        expect(values(multiChoice("a", { default: ["a", "b"] }))).toEqual(["2 selected"]);
        expect(values(multiChoice("a"))).toEqual([""]);
    });

    it("shows a multi choice as list, with a search from 8 options", () => {
        const list = show(multiChoice("a", { asList: true, default: ["b"] }));
        const boxes = list.findAll<HTMLInputElement>('input[type="checkbox"]');
        expect(boxes.map((box) => [box.element.checked, box.element.disabled])).toEqual([
            [false, true],
            [true, true],
        ]);
        expect(list.find('input[placeholder="Search"]').exists()).toBe(false);
        const many = Array.from({ length: 8 }, (_, index) => option(`o${index}`));
        expect(
            show(multiChoice("a", { asList: true, options: many }))
                .find('[placeholder="Search"]')
                .exists(),
        ).toBe(true);
    });

    it("shows dates and times like the window", () => {
        expect(values(range("a", { default: "2027-01-05" }))).toEqual(["1/5/2027"]);
        expect(values(range("a", { kind: "time", default: "08:05" }))).toEqual(["8", "5"]);
        expect(values(range("a", { kind: "dateTime", default: "2026-12-24T18:30" }))).toEqual([
            "12/24/2026",
            "18",
            "30",
        ]);
        expect(values(range("a", { kind: "dateTime" }))).toEqual(["", "", ""]);
    });

    it("shows a duration in boxes, with days on demand", () => {
        expect(values(duration("a", { default: 3661 }))).toEqual(["1", "1", "1"]);
        expect(values(duration("a", { allowDays: true }))).toEqual(["", "", "", ""]);
        expect(show(duration("a", { allowDays: true })).text()).toContain("Days");
    });

    it("has the star, the help and the clear button for every type", () => {
        const required = show(choice("a", { help: { en: "Pick one" } }));
        expect(required.find(".required").exists()).toBe(true);
        expect(required.get(".help").text()).toBe("Pick one");
        expect(
            show(duration("a", { optional: true, default: 0 }))
                .find(".clear")
                .exists(),
        ).toBe(true);
        expect(
            show(multiChoice("a", { optional: true }))
                .find(".clear")
                .exists(),
        ).toBe(false);
    });

    it("limits the height of a very long text box", () => {
        expect(
            show(text("a", { multiline: 1000000 }))
                .get("textarea")
                .attributes("rows"),
        ).toBe("20");
    });
});
