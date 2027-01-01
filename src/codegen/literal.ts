const ESCAPES: Record<string, string> = { "\\": "\\\\", '"': '\\"', "\n": "\\n", "\r": "\\r", "\t": "\\t" };

/** A C# string literal. Control characters and the C# line separators become \uXXXX. */
export function stringLiteral(value: string): string {
    const escaped = value.replace(
        /[\\"\u0000-\u001f\u007f-\u009f\u2028\u2029]/g,
        (character) => ESCAPES[character] ?? "\\u" + character.charCodeAt(0).toString(16).padStart(4, "0"),
    );
    return `"${escaped}"`;
}

const withoutLeadingZeros = (digits: string) => digits.replace(/^0+(?=\d)/, "");

export function integerLiteral(value: string): string {
    const negative = value.startsWith("-");
    const digits = withoutLeadingZeros(negative ? value.slice(1) : value);
    return negative && /[1-9]/.test(digits) ? `-${digits}` : digits;
}

export function decimalLiteral(value: string): string {
    const [whole, fraction] = value.split(".") as [string, string?];
    return `${integerPart(whole)}${fraction === undefined ? "" : `.${fraction}`}m`;
}

// "-0.1" keeps its sign, although the part before the point is zero.
function integerPart(whole: string): string {
    return whole.startsWith("-") ? `-${withoutLeadingZeros(whole.slice(1))}` : withoutLeadingZeros(whole);
}

const numbers = (value: string) => value.split(/\D+/).map(Number);

/** yyyy-MM-dd */
export function dateLiteral(value: string): string {
    return `new DateTime(${numbers(value).join(", ")})`;
}

/** yyyy-MM-ddTHH:mm */
export function dateTimeLiteral(value: string): string {
    return `new DateTime(${numbers(value).join(", ")}, 0)`;
}

/** HH:mm */
export function timeLiteral(value: string): string {
    return `new TimeSpan(${numbers(value).join(", ")}, 0)`;
}

export function durationLiteral(seconds: number): string {
    const days = Math.floor(seconds / 86400);
    const parts = [Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60];
    return `new TimeSpan(${(days ? [days, ...parts] : parts).join(", ")})`;
}
