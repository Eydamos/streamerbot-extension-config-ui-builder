import { describe, expect, it } from "vitest";
import {
    dateTimeLiteral,
    decimalLiteral,
    durationLiteral,
    integerLiteral,
    stringLiteral,
} from "../../src/codegen/literal";
import { generateAction, generateDefinition } from "../../src/codegen/generate";
import { EXAMPLE_CONFIG } from "./exampleConfig";
import { validateConfig } from "../../src/validation/validateConfig";
import { bool, config, duration, group, multiChoice, page, range, text } from "../validation/builders";

describe("literals", () => {
    it.each([
        [integerLiteral("-007"), "-7"],
        [integerLiteral("-0"), "0"],
        [decimalLiteral("007.50"), "7.50m"],
        [decimalLiteral("-0.1"), "-0.1m"],
        [decimalLiteral("00"), "0m"],
        [dateTimeLiteral("2027-01-01T18:30"), "new DateTime(2027, 1, 1, 18, 30, 0)"],
        [durationLiteral(90061), "new TimeSpan(1, 1, 1, 1)"],
        [durationLiteral(86399), "new TimeSpan(23, 59, 59)"],
    ])("writes %s", (actual, expected) => {
        expect(actual).toBe(expected);
    });
});

describe("code generator", () => {
    it("imports System only for dates and time spans", () => {
        expect(generateAction(config([text("a")]))).not.toContain("using System;");
        expect(generateAction(config([duration("a", { default: 1 })]))).toMatch(/^using System;\r?\n/);
        expect(generateAction(config([range("a", { default: "2027-01-01" })]))).toContain("using System;");
        expect(generateAction(config([range("a", {})]))).not.toContain("using System;");
        expect(generateAction(config([text("a", { default: "new DateTime(" })]))).not.toContain("using System;");
    });

    it("omits an empty default of a multi choice", () => {
        expect(generateDefinition(config([multiChoice("a")]))).not.toContain(".Default(");
    });

    it("generates the example config", () => {
        expect(generateDefinition(EXAMPLE_CONFIG)).toBe(`ConfigBuilder
    .Create("anna", "example")
    .Title("Example")
    .Title("de", "Beispiel")
    .Version("1.0.0")
    .RequireLibrary("0.5.1")
    .Page("general", p => p
        .Title("General")
        .Title("de", "Allgemein")
        .Icon("Settings")
        .Text("channel", f => f
            .Label("Channel")
            .Help("Your channel name."))
        .Group("sounds", g => g
            .Title("Sounds")
            .Expanded()
            .Switch("sounds_enabled", defaultOn: true)
            .Bool("play_on_sub", f => f
                .Label("Play on sub")
                .Default(true))))
    .Page("texts", p => p
        .Title("Texts")
        .Text("greeting", f => f
            .Label("Greeting")
            .Optional()
            .Default("Say \\"hi\\"")
            .Multiline(3))
        .Bool("debug", f => f
            .Label("Debug")
            .AsCheckbox())
        .Integer("count", f => f
            .Label("count")
            .Default(7)
            .Min(-9223372036854775808)
            .Max(9223372036854775807))
        .Decimal("volume", f => f
            .Label("volume")
            .Default(0.5m)
            .Min(0m)
            .Max(1m)
            .Step(0.1m)
            .NoSlider())
        .Choice("mode", f => f
            .Label("mode")
            .Option("a", "First")
            .Option("b", o => o
                .Label("Second")
                .Label("de", "Zweite"))
            .Default("a"))
        .MultiChoice("sites", f => f
            .Label("sites")
            .Optional()
            .Option("a", "A")
            .Option("b", "B")
            .Default("a", "b")
            .MinSelected(1)
            .MaxSelected(2)
            .AsList())
        .Time("alarm", f => f
            .Label("alarm")
            .Default(new TimeSpan(18, 30, 0)))
        .Date("start", f => f
            .Label("start")
            .Default(new DateTime(2027, 1, 1))
            .Min(new DateTime(1, 1, 1)))
        .DateTime("meeting", f => f
            .Label("meeting")
            .Max(new DateTime(9999, 12, 31, 23, 59, 0)))
        .Duration("pause", f => f
            .Label("pause")
            .Default(new TimeSpan(1, 0, 0))
            .Min(new TimeSpan(0, 0, 0))
            .Max(new TimeSpan(1, 1, 1, 1))
            .AllowDays()))
    .Build()`);
    });

    it("wraps the definition in an action", () => {
        expect(generateAction(config([text("a")]))).toBe(`using ExtensionConfigUi.Api;
using ExtensionConfigUi.Api.Results;

public class CPHInline
{
    public bool Execute()
    {
        ConfigDefinition definition = ConfigBuilder
            .Create("anna", "example")
            .Text("a", f => f
                .Label("a"))
            .Build();

        ConfigUiResult result = ConfigUi.Show(definition, CPH);
        return result.IsSaved;
    }
}
`);
    });

    it("names nested page lambdas p and s, and sorts languages after en", () => {
        const label = { fr: "c", de_ch: "b", en: "a" };
        const sub = page("s1", [text("a", { label })], { subtitle: { en: "x" } });
        const code = generateDefinition(config([page("p1", [sub])]));
        expect(code).toContain('.Page("s1", s => s\n');
        expect(code).toContain('.Subtitle("x")');
        expect(code).toContain('.Label("a")\n                .Label("de-CH", "b")\n                .Label("fr", "c")');
    });

    it("omits unset values", () => {
        const sounds = group("g", [bool("a")], { switch: { key: "on", defaultOn: false } });
        const code = generateDefinition(config([sounds], { version: "", requireLibrary: undefined }));
        expect(code).toContain('.Switch("on")');
        expect(code).not.toMatch(/Version|RequireLibrary|Expanded|Default|AsCheckbox|Help/);
    });

    it("trims the text default and omits an empty one", () => {
        expect(generateDefinition(config([text("a", { default: " x " })]))).toContain('.Default("x")');
        expect(generateDefinition(config([text("a", { default: "" })]))).not.toContain("Default");
    });

    it("escapes string literals", () => {
        expect(stringLiteral('a\\b"c\n\r\t')).toBe('"a\\\\b\\"c\\n\\r\\t"');
        expect(stringLiteral("\u0000\u0085\u2028\u2029")).toBe('"\\u0000\\u0085\\u2028\\u2029"');
        expect(stringLiteral("Ümlaut 🎉")).toBe('"Ümlaut 🎉"');
    });

    it("keeps the example config valid", () => expect(validateConfig(EXAMPLE_CONFIG)).toEqual([]));
});
