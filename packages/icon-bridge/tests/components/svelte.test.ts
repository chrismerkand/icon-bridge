import { vi, describe, it, expect } from "vitest";

// Stub the Svelte components so no Svelte compiler is needed in the test environment.
vi.mock("../../components/svelte/Icon.svelte", () => ({
  default: vi.fn().mockName("SvelteIcon"),
}));
vi.mock("../../components/svelte/IconProvider.svelte", () => ({
  default: vi.fn().mockName("SvelteIconProvider"),
}));

describe("icon-bridge/svelte entry point", () => {
  it("exports the named Icon component", async () => {
    const mod = await import("../../components/svelte/index.ts");
    expect(mod.Icon).toBeDefined();
  });

  it("does not expose a default export", async () => {
    const mod = await import("../../components/svelte/index.ts");
    expect(mod.default).toBeUndefined();
  });

  it("exports createIcon and delegates with a baked runtime", async () => {
    const mod = await import("../../components/svelte/index.ts");
    const Icon = (await import("../../components/svelte/Icon.svelte"))
      .default as unknown as ReturnType<typeof vi.fn>;
    const runtime = {
      collections: {},
      config: {
        dataAttr: "data-icon",
        symbolId: {
          prefix: "icon",
          namespace: "",
          format: "name",
          hashLength: 12,
        },
        sprite: { mode: "dynamic" },
      },
    };
    const anchor = {};
    const props = { name: "home" };

    expect(typeof mod.createIcon).toBe("function");
    mod.createIcon(runtime as never)(anchor as never, props as never);

    expect(Icon).toHaveBeenCalledWith(anchor, {
      ...props,
      bakedRuntime: runtime,
    });
  });
});
