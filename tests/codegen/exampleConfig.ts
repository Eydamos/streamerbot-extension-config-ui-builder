import { LIBRARY_VERSION } from "../../src/model/library";
import type { Config } from "../../src/model/types";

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
            ],
        },
    ],
};
