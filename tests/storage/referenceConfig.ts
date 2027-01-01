import type { Config } from "../../src/model/types";
import { EXAMPLE_CONFIG } from "../codegen/exampleConfig";
import { bool, choice, duration, group, numberField, page, range, text } from "../validation/builders";

/**
 * reference-schema.txt is what the library v0.5.0 stores for this config: build the code of generateDefinition and
 * write the description with SchemaWriter.
 */
export const REFERENCE_CONFIG: Config = {
    ...EXAMPLE_CONFIG,
    children: [
        ...EXAMPLE_CONFIG.children,
        page("edge", [
            page(
                "details",
                [
                    text("quotes", { default: "  <a & 'b'> \"c\" \\ / é 😀  ", help: { en: "1\u20282\u00853\t4" } }),
                    text("zebra", { label: { en: "Z", "de-CH": "Zett", de: "Zet" } }),
                    numberField("big", { default: "9223372036854775807" }),
                    numberField("whole", { kind: "decimal", default: "007", min: "-5", max: "10.50" }),
                    numberField("fine", { kind: "decimal", default: "-0.1234567890123456789012345678" }),
                    bool("off"),
                    choice("plain"),
                    range("late", { kind: "dateTime", default: "2027-01-01T23:59" }),
                    duration("days", { default: 176461, allowDays: true }),
                    group("closed", [bool("inner", { asCheckbox: true })], {
                        help: { en: "Help" },
                        switch: { key: "closed_on", defaultOn: false },
                    }),
                ],
                { subtitle: { en: "Sub" } },
            ),
        ]),
    ],
};
