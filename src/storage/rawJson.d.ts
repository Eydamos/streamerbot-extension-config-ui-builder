// Not yet in the TypeScript library. Chrome 114, Firefox 135.
interface JSON {
    /** JSON.stringify writes the text unchanged. */
    rawJSON(text: string): unknown;
    parse(text: string, reviver: (key: string, value: unknown, context: { source: string }) => unknown): unknown;
}
