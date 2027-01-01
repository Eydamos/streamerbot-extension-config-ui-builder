// Decimal strings as scaled BigInt, because a number would round them.
const places = (value: string) => value.split(".")[1]?.length ?? 0;

function scaled(value: string, scale: number): bigint {
    const [whole, fraction = ""] = value.split(".");
    return BigInt(whole + fraction.padEnd(scale, "0"));
}

export function compareDecimal(a: string, b: string): number {
    const scale = Math.max(places(a), places(b));
    const difference = scaled(a, scale) - scaled(b, scale);
    return difference === 0n ? 0 : difference < 0n ? -1 : 1;
}

const MAX_PLACES = 28;
export const MAX_DECIMAL = 2n ** 96n - 1n;

/** Whether a - b is a C# decimal. Beyond its range C# throws or rounds. */
export function isDecimalDifference(a: string, b: string): boolean {
    let scale = Math.max(places(a), places(b));
    let difference = scaled(a, scale) - scaled(b, scale);
    while (scale > 0 && difference % 10n === 0n) {
        difference /= 10n;
        scale--;
    }
    return scale <= MAX_PLACES && (difference < 0n ? -difference : difference) <= MAX_DECIMAL;
}

/** Like the library: value is min (or 0) plus a whole number of steps. */
export function isOnStep(value: string, min: string | undefined, step: string): boolean {
    const start = min ?? "0";
    const scale = Math.max(places(value), places(start), places(step));
    return (scaled(value, scale) - scaled(start, scale)) % scaled(step, scale) === 0n;
}
