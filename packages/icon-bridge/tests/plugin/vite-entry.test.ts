import { describe, expect, it } from "vitest";
import iconBridgeVite from "../../src/vite.js";

describe("icon-bridge/vite entry point", () => {
  it("exposes the build hooks needed for inline sprites", () => {
    const plugin = iconBridgeVite({ sprite: { mode: "inline" } });

    expect(plugin.name).toBe("icon-bridge");
    expect(typeof plugin.resolveId).toBe("function");
    expect(typeof plugin.load).toBe("function");
    expect(typeof plugin.transformIndexHtml).toBe("function");
    expect(typeof plugin.configureServer).toBe("function");
  });
});
