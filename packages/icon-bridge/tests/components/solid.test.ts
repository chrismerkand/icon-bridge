import { vi, describe, it, expect } from "vitest";

// Stub the JSX component so no Solid compiler is needed in the test environment.
vi.mock("../../components/solid/Icon.js", () => ({
  default: vi.fn().mockName("SolidIcon"),
}));

describe("icon-bridge/solid entry point", () => {
  it("exports the named Icon component", async () => {
    const mod = await import("../../components/solid/index.tsx");
    expect(mod.Icon).toBeDefined();
    expect(typeof mod.Icon).toBe("function");
  });

  it("does not expose a default export", async () => {
    const mod = await import("../../components/solid/index.tsx");
    expect(mod.default).toBeUndefined();
  });

  it("exports the Solid 2 provider and factory helpers", async () => {
    const mod = await import("../../components/solid/index.tsx");
    expect(typeof mod.IconProvider).toBe("function");
    expect(typeof mod.createIcon).toBe("function");
    expect(typeof mod.useIconRuntime).toBe("function");
  });
});
