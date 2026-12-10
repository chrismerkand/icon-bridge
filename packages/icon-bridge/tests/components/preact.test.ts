import { vi, describe, it, expect } from "vitest";

// Stub the JSX component so no Preact JSX transform is needed in the test environment.
vi.mock("../../components/preact/Icon.js", () => ({
  default: vi.fn().mockName("PreactIcon"),
}));

describe("icon-bridge/preact entry point", () => {
  it("exports the named Icon component", async () => {
    const mod = await import("../../components/preact/index.tsx");
    expect(mod.Icon).toBeDefined();
    expect(typeof mod.Icon).toBe("function");
  });

  it("does not expose a default export", async () => {
    const mod = await import("../../components/preact/index.tsx");
    expect(mod.default).toBeUndefined();
  });
});
