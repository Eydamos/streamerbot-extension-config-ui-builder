const ESCAPES: Record<string, string> = { "\\": "\\\\", '"': '\\"', "\n": "\\n", "\r": "\\r", "\t": "\\t" };

/** A C# string literal. Control characters and the C# line separators become \uXXXX. */
export function stringLiteral(value: string): string {
    const escaped = value.replace(
        /[\\"\u0000-\u001f\u007f-\u009f\u2028\u2029]/g,
        (character) => ESCAPES[character] ?? "\\u" + character.charCodeAt(0).toString(16).padStart(4, "0"),
    );
    return `"${escaped}"`;
}
