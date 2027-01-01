import { beforeEach } from "vitest";

// The app keeps its config in the browser, so each test starts without one. Tests in Node have no storage.
beforeEach(() => globalThis.localStorage?.clear());
