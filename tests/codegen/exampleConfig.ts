import { LIBRARY_VERSION } from "../../src/model/library";
import type { Config } from "../../src/model/types";
import { choice, duration, multiChoice, numberField, option, range } from "../validation/builders";

// Also the input of the compile test in step 8.
export const EXAMPLE_CONFIG: Config = {
    author: "anna",
    name: "example",
    title: { en: "Example", de: "Beispiel" },
    version: "1.0.0",
    requireLibrary: LIBRARY_VERSION,
    children: [
        {
            kind: "page",
            id: "general",
            key: "general",
            title: { en: "General", de: "Allgemein" },
            icon: "Settings",
            children: [
                {
                    kind: "text",
                    id: "channel",
                    key: "channel",
                    label: { en: "Channel" },
                    help: { en: "Your channel name." },
                    optional: false,
                },
                {
                    kind: "group",
                    id: "sounds",
                    key: "sounds",
                    title: { en: "Sounds" },
                    expanded: true,
                    switch: { key: "sounds_enabled", defaultOn: true },
                    children: [
                        {
                            kind: "bool",
                            id: "play_on_sub",
                            key: "play_on_sub",
                            label: { en: "Play on sub" },
                            default: true,
                            asCheckbox: false,
                        },
                    ],
                },
            ],
        },
        {
            kind: "page",
            id: "texts",
            key: "texts",
            title: { en: "Texts" },
            children: [
                {
                    kind: "text",
                    id: "greeting",
                    key: "greeting",
                    label: { en: "Greeting" },
                    optional: true,
                    default: 'Say "hi"',
                    multiline: 3,
                },
                { kind: "bool", id: "debug", key: "debug", label: { en: "Debug" }, default: false, asCheckbox: true },
                numberField("count", { default: "007", min: "-9223372036854775808", max: "9223372036854775807" }),
                numberField("volume", {
                    kind: "decimal",
                    default: "0.5",
                    min: "0",
                    max: "1",
                    step: "0.1",
                    noSlider: true,
                }),
                choice("mode", {
                    default: "a",
                    options: [option("a", "First"), { value: "b", label: { en: "Second", de: "Zweite" } }],
                }),
                multiChoice("sites", {
                    optional: true,
                    default: ["a", "b"],
                    minSelected: 1,
                    maxSelected: 2,
                    asList: true,
                }),
                range("alarm", { kind: "time", default: "18:30" }),
                range("start", { default: "2027-01-01", min: "0001-01-01" }),
                range("meeting", { kind: "dateTime", max: "9999-12-31T23:59" }),
                duration("pause", { default: 3600, min: 0, max: 90061, allowDays: true }),
            ],
        },
    ],
};
