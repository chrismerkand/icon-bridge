import { describe, expect, it } from "vitest";
import iconBridgeVite from "../../src/vite.js";

describe("icon-bridge/vite entry point", () => {
  it("exposes the build hooks needed for external sprites", () => {
    const plugin = iconBridgeVite({ sprite: { mode: "external" } });

    expect(plugin.name).toBe("icon-bridge");
    expect(typeof plugin.resolveId).toBe("function");
    expect(typeof plugin.load).toBe("function");
    expect(typeof plugin.generateBundle).toBe("function");
    expect(typeof plugin.configureServer).toBe("function");
  });
});
