import { bool, config, group, range, text } from "../validation/builders";

// Without pages, where the lambdas have other parameter names than inside a page.
export const FLAT_CONFIG = config(
    [
        text("channel"),
        range("alarm", { kind: "time", default: "07:05" }),
        group("sounds", [bool("play"), text("sound", { optional: true })], {
            expanded: true,
            switch: { key: "sounds_on", defaultOn: true },
        }),
    ],
    { name: "flat" },
);
