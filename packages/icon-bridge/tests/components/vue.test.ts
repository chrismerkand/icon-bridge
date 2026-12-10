import { vi, describe, it, expect } from "vitest";

// Stub the SFC so no Vue compiler is needed in the test environment.
vi.mock("../../components/vue/Icon.vue", () => ({
  default: { name: "Icon", setup: vi.fn() },
}));

describe("icon-bridge/vue entry point", () => {
  it("exports the named Icon component object", async () => {
    const mod = await import("../../components/vue/index.ts");
    expect(mod.Icon).toBeDefined();
    expect(typeof mod.Icon).toBe("object");
  });

  it("does not expose a default export", async () => {
    const mod = await import("../../components/vue/index.ts");
    expect(mod.default).toBeUndefined();
  });
});
