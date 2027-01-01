import { expect, it } from "vitest";

it("mounts the app into #app", async () => {
    document.body.innerHTML = '<div id="app"></div>';
    await import("../src/main");
    expect(document.querySelector("#app h1")?.textContent).toBe("Config UI Builder (library 0.5.0)");
});
