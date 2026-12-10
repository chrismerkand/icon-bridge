import { vi, describe, it, expect } from "vitest";

// Prevent Vitest from transforming the JSX file — the smoke test only cares
// that the entry-point module re-exports the component correctly.
vi.mock("../../components/react/Icon.js", () => ({
  default: vi.fn().mockName("ReactIcon"),
}));

describe("icon-bridge/react entry point", () => {
  it("exports the named Icon component", async () => {
    const mod = await import("../../components/react/index.tsx");
    expect(mod.Icon).toBeDefined();
    expect(typeof mod.Icon).toBe("function");
  });

  it("does not expose a default export", async () => {
    const mod = await import("../../components/react/index.tsx");
    expect(mod.default).toBeUndefined();
  });
});
