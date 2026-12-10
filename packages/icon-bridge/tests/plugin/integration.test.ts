import { describe, it, expect } from "vitest";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import iconBridge from "../../src/index.js";

const logger = {
  info() {},
  warn() {},
  error() {},
  debug() {},
};

function invokeSetup({
  command = "build",
  output = "static",
  injectScript = () => {},
}: {
  command?: "dev" | "build" | "preview" | "sync";
  output?: "static" | "server" | "hybrid";
  injectScript?: (location: string, script: string) => void;
} = {}) {
  const integration = iconBridge();
  integration.hooks["astro:config:setup"]?.({
    command,
    config: {
      output,
      root: pathToFileURL(join(tmpdir(), "icon-bridge-test")),
    },
    updateConfig() {},
    logger,
    injectScript,
  } as any);
  return integration;
}

describe("iconBridge", () => {
  it('returns an integration with name "icon-bridge"', () => {
    const integration = iconBridge();
    expect(integration.name).toBe("icon-bridge");
  });

  it("has an astro:config:setup hook", () => {
    const integration = iconBridge();
    expect(typeof integration.hooks["astro:config:setup"]).toBe("function");
  });

  it("excludes the public framework entries from dependency optimization", () => {
    const integration = iconBridge();
    let viteConfig: any;

    integration.hooks["astro:config:setup"]?.({
      config: {
        output: "static",
        root: pathToFileURL(join(tmpdir(), "icon-bridge-test")),
      },
      updateConfig(config: any) {
        viteConfig = config.vite;
      },
      logger,
      injectScript() {},
    } as any);

    expect(viteConfig.optimizeDeps.exclude).toEqual(
      expect.arrayContaining([
        "icon-bridge/react",
        "icon-bridge/preact",
        "icon-bridge/solid",
        "icon-bridge/svelte",
        "icon-bridge/vue",
        "icon-bridge/astro/react",
        "icon-bridge/astro/preact",
        "icon-bridge/astro/solid",
        "icon-bridge/astro/svelte",
        "icon-bridge/astro/vue",
      ]),
    );
  });

  it("accepts no options", () => {
    expect(() => iconBridge()).not.toThrow();
  });

  it("accepts an include option", () => {
    expect(() =>
      iconBridge({ include: ["ri:home", "ri:search"] }),
    ).not.toThrow();
  });

  it("accepts a custom source directory", () => {
    expect(() => iconBridge({ sources: "src/custom-icons" })).not.toThrow();
  });
  it("rejects inline sprite mode for the Astro integration", () => {
    expect(() => iconBridge({ sprite: { mode: "inline" } })).toThrow(
      /Astro static builds/,
    );
  });

  it("rejects embedded sprites for the Astro integration", () => {
    expect(() => iconBridge({ sprite: { mode: "embedded" } })).toThrow(
      /Vite library builds/,
    );
  });

  it("does not inject the sprite script into static builds", () => {
    let injected = 0;
    invokeSetup({
      command: "build",
      output: "static",
      injectScript: () => injected++,
    });
    expect(injected).toBe(0);
  });

  it("injects the sprite script in dev", () => {
    const scripts: string[] = [];
    invokeSetup({
      command: "dev",
      output: "static",
      injectScript: (_location, script) => scripts.push(script),
    });
    expect(scripts).toHaveLength(1);
    expect(scripts[0]).toContain("symbol[data-icon-symbol]");
  });

  it("injects the sprite script for server output", () => {
    let injected = 0;
    invokeSetup({
      command: "build",
      output: "server",
      injectScript: () => injected++,
    });
    expect(injected).toBe(1);
  });

  it("collects symbols on pages whose body has attributes", async () => {
    const dir = await mkdtemp(join(tmpdir(), "icon-bridge-build-"));
    try {
      const html = `<!doctype html><html><body class="astro-abc"><svg data-icon="logo"><symbol id="icon:local:logo" viewBox="0 0 24 24" data-icon-symbol><path d="M0 0" /></symbol><use href="#icon:local:logo" /></svg></body></html>`;
      await writeFile(join(dir, "index.html"), html);

      const integration = iconBridge();
      await integration.hooks["astro:build:done"]?.({
        dir: pathToFileURL(dir),
        routes: [],
        logger,
      } as any);

      const result = await readFile(join(dir, "index.html"), "utf8");
      expect(result).toContain(
        '<body class="astro-abc">\n<svg id="icon-sprite"',
      );
      expect(result.match(/<symbol id="icon:local:logo"/g)).toHaveLength(1);
      expect(result).not.toContain('<svg data-icon="logo"><symbol');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("only collects marked icon symbols", async () => {
    const dir = await mkdtemp(join(tmpdir(), "icon-bridge-build-"));
    try {
      const html = `<!doctype html><html><body><svg><symbol id="icon:local:logo" viewBox="0 0 24 24" data-icon-symbol><path d="M0 0" /></symbol><symbol id="other:thing" viewBox="0 0 24 24"><path d="M1 1" /></symbol><use href="#icon:local:logo" /></svg></body></html>`;
      await writeFile(join(dir, "index.html"), html);

      const integration = iconBridge();
      await integration.hooks["astro:build:done"]?.({
        dir: pathToFileURL(dir),
        routes: [],
        logger,
      } as any);

      const result = await readFile(join(dir, "index.html"), "utf8");
      expect(result).toContain('<symbol id="icon:local:logo"');
      expect(result).toContain('<svg id="icon-sprite"');
      expect(result).toContain('<symbol id="other:thing"');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
