import { describe, expect, it } from "vitest";
import { stringLiteral } from "../../src/codegen/literal";
import { generateAction, generateDefinition } from "../../src/codegen/generate";
import { EXAMPLE_CONFIG } from "../../src/model/example";
import { validateConfig } from "../../src/validation/validateConfig";
import { bool, config, group, page, text } from "../validation/builders";

describe("code generator", () => {
    it("generates the example config", () => {
        expect(generateDefinition(EXAMPLE_CONFIG)).toBe(`ConfigBuilder
    .Create("anna", "example")
    .Title("Example")
    .Title("de", "Beispiel")
    .Version("1.0.0")
    .RequireLibrary("0.5.0")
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
            .AsCheckbox()))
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
