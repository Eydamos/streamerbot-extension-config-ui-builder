import { mount } from "@vue/test-utils";
import { expect, it } from "vitest";
import App from "../src/App.vue";

it("shows the supported library version", () => {
    expect(mount(App).get("h1").text()).toBe("Config UI Builder (library 0.5.0)");
});
