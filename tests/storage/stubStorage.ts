import { vi } from "vitest";

// A spy on the storage of happy-dom cannot be restored, so the whole storage is replaced.
export function stubStorage(overrides: Partial<Storage>) {
    const items = new Map<string, string>();
    vi.stubGlobal("localStorage", {
        getItem: (key: string) => items.get(key) ?? null,
        setItem: (key: string, value: string) => items.set(key, value),
        clear: () => items.clear(),
        ...overrides,
    });
}
