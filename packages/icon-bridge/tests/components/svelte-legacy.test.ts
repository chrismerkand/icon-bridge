import { describe, expect, it, vi } from "vitest";
import type { IconRuntime } from "../../typings/integration";

class LegacyIcon {
  options: Record<string, any>;

  constructor(options: Record<string, any> = {}) {
    this.options = options;
  }

  $set() {}
}

vi.mock("../../components/svelte/IconProvider.svelte", () => ({
  default: vi.fn().mockName("SvelteIconProvider"),
}));

describe("icon-bridge/svelte createIcon — Svelte 4 component classes", () => {
  it("returns a class wrapper that injects the baked runtime", async () => {
    vi.resetModules();
    vi.doMock("../../components/svelte/Icon.svelte", () => ({
      default: LegacyIcon,
    }));

    const mod = await import("../../components/svelte/index.ts");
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
    } satisfies IconRuntime;

    const BoundIcon = mod.createIcon(runtime) as unknown as new (
      options: Record<string, any>,
    ) => LegacyIcon;

    const instance = new BoundIcon({
      target: {},
      props: { name: "home" },
    });

    expect(instance.options.props).toEqual({
      name: "home",
      bakedRuntime: runtime,
    });
  });
});
