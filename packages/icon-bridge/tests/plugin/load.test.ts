import { describe, it, expect, vi } from "vitest";
import { createPlugin } from "../../src/vite-plugin-astro-icon.js";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import type { AstroIntegrationLogger } from "astro";

const FIXTURES_ROOT = new URL("../fixtures/", import.meta.url);
const RESOLVED_VIRTUAL_ID = "\0virtual:icon-bridge";

const mockLogger = {
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
  debug: vi.fn(),
  fork: vi.fn().mockReturnValue({
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  }),
  label: "test",
  level: "info",
  options: {},
} as unknown as AstroIntegrationLogger;

function makePlugin(opts: Record<string, unknown> = {}) {
  const options = "selection" in opts ? opts : { selection: "all", ...opts };
  return createPlugin(options as never, {
    root: FIXTURES_ROOT,
    output: "static",
    logger: mockLogger,
  });
}

function iconImportId(absSvgPath: string): string {
  const token = Buffer.from(absSvgPath, "utf-8").toString("base64url");
  return `\0icon-import:${token}`;
}

// ─── load — ?icon import token ────────────────────────────────────────────────

describe("createPlugin — load (?icon import)", () => {
  const SIMPLE_SVG = join(fileURLToPath(FIXTURES_ROOT), "icons", "simple.svg");

  it("returns a default export containing the processed icon data", async () => {
    const plugin = makePlugin();
    const load = plugin.load as (this: unknown, id: string) => Promise<string>;
    const ctx = { addWatchFile: vi.fn() };

    const result = await load.call(ctx, iconImportId(SIMPLE_SVG));
    expect(result).toMatch(/^export default /);
    expect(result).toContain('"body"');
  });

  it("registers the source SVG as a watched file", async () => {
    const plugin = makePlugin();
    const load = plugin.load as (this: unknown, id: string) => Promise<string>;
    const ctx = { addWatchFile: vi.fn() };

    await load.call(ctx, iconImportId(SIMPLE_SVG));
    expect(ctx.addWatchFile).toHaveBeenCalledWith(SIMPLE_SVG);
  });

  it("the exported icon data is valid JSON after the prefix", async () => {
    const plugin = makePlugin();
    const load = plugin.load as (this: unknown, id: string) => Promise<string>;
    const ctx = { addWatchFile: vi.fn() };

    const result = await load.call(ctx, iconImportId(SIMPLE_SVG));
    const json = result.replace(/^export default /, "");
    expect(() => JSON.parse(json)).not.toThrow();
  });

  it("attaches deterministic import symbol metadata", async () => {
    const plugin = makePlugin({ symbolId: { namespace: "app" } });
    const load = plugin.load as (this: unknown, id: string) => Promise<string>;
    const ctx = { addWatchFile: vi.fn() };

    const result = await load.call(ctx, iconImportId(SIMPLE_SVG));
    const icon = JSON.parse(result.replace(/^export default /, ""));

    expect(icon.contentHash).toMatch(/^[a-f0-9]{16}$/);
    expect(icon.symbolId).toMatch(/^icon:app:import:[a-f0-9]{12}$/);
  });
});

// ─── load — virtual module ────────────────────────────────────────────────────

describe("createPlugin — load (virtual module)", () => {
  it("emits a default export and a config export", async () => {
    const plugin = makePlugin();
    const load = plugin.load as (this: unknown, id: string) => Promise<string>;

    const result = await load.call(plugin, RESOLVED_VIRTUAL_ID);
    expect(result).toContain("export default ");
    expect(result).toContain("export const config = ");
    expect(result).toContain("export const runtime = ");
  });

  it("serializes runtime config without build-time fields", async () => {
    const plugin = makePlugin({ include: ["ri:home", "ri:search"] });
    const load = plugin.load as (this: unknown, id: string) => Promise<string>;

    const result = await load.call(plugin, RESOLVED_VIRTUAL_ID);
    const match = result.match(
      /export const config = (\{.*?\});\nexport const runtime = /s,
    );
    expect(match).not.toBeNull();
    const config = JSON.parse(match![1]!);
    expect(config).not.toHaveProperty("include");
    expect(config).not.toHaveProperty("localIconSets");
    expect(config.symbolId).toEqual({
      prefix: "icon",
      namespace: "",
      format: "name",
      hashLength: 12,
    });
  });

  it("returns undefined for unrelated module ids", async () => {
    const plugin = makePlugin();
    const load = plugin.load as (
      this: unknown,
      id: string,
    ) => Promise<string | undefined>;
    expect(await load.call(plugin, "some-other-module")).toBeUndefined();
  });
});

describe("createPlugin — external sprite", () => {
  function spriteConfig(result: string) {
    const match = result.match(
      /export const config = (\{.*?\});\nexport const runtime = /s,
    );
    expect(match).not.toBeNull();
    return JSON.parse(match![1]!);
  }

  it("serializes an external sprite descriptor", async () => {
    const plugin = makePlugin({
      sources: "icons",
      sprite: { mode: "external", fileName: "icons" },
      selection: "all",
    });
    const load = plugin.load as (this: unknown, id: string) => Promise<string>;

    const result = await load.call(plugin, RESOLVED_VIRTUAL_ID);
    const config = spriteConfig(result);

    expect(config.sprite.mode).toBe("external");
    expect(config.sprite.url).toMatch(/^\/icons\.[a-f0-9]{12}\.svg$/);
    expect(config.sprite.ids).toContain("icon:local:simple");
  });

  it("uses the configured base path", async () => {
    const plugin = createPlugin(
      {
        sources: "icons",
        sprite: { mode: "external" },
        selection: "all",
      },
      { root: FIXTURES_ROOT, logger: mockLogger, base: "/docs/" },
    );
    const load = plugin.load as (this: unknown, id: string) => Promise<string>;

    const result = await load.call(plugin, RESOLVED_VIRTUAL_ID);
    expect(spriteConfig(result).sprite.url).toMatch(
      /^\/docs\/icons\.[a-f0-9]{12}\.svg$/,
    );
  });

  it("emits the external sprite asset", async () => {
    const plugin = makePlugin({
      sources: "icons",
      sprite: { mode: "external" },
    });
    const emitted: { fileName: string; source: string }[] = [];
    const context = {
      emitFile(file: { fileName: string; source: string }) {
        emitted.push(file);
      },
    };

    await (plugin.generateBundle as Function).call(context, {}, {});

    expect(emitted).toHaveLength(1);
    expect(emitted[0]!.fileName).toMatch(/^icons\.[a-f0-9]{12}\.svg$/);
    expect(emitted[0]!.source).toContain("<symbol");
  });
});

describe("createPlugin — external sprite dev middleware", () => {
  it("serves the generated sprite at the configured URL", async () => {
    const plugin = createPlugin(
      {
        sources: "icons",
        sprite: { mode: "external" },
        selection: "all",
      },
      {
        root: FIXTURES_ROOT,
        logger: mockLogger,
        base: "/docs/",
      },
    );

    let middleware:
      ((req: any, res: any, next: () => void) => Promise<void>) | undefined;
    const server = {
      watcher: { add() {}, on() {} },
      moduleGraph: { invalidateAll() {} },
      middlewares: {
        use(fn: typeof middleware) {
          middleware = fn;
        },
      },
      ws: { send() {} },
    };

    (plugin.configureServer as Function).call(plugin, server);

    const load = plugin.load as (this: unknown, id: string) => Promise<string>;
    const result = await load.call(plugin, RESOLVED_VIRTUAL_ID);
    const config = JSON.parse(
      result.match(
        /export const config = (\{.*?\});\nexport const runtime = /s,
      )![1]!,
    );
    const url = config.sprite.url as string;

    const res = {
      setHeader: vi.fn(),
      end: vi.fn(),
    };
    const next = vi.fn();

    await middleware!({ url, method: "GET" }, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.setHeader).toHaveBeenCalledWith(
      "Content-Type",
      "image/svg+xml; charset=utf-8",
    );
    expect(res.end).toHaveBeenCalledWith(expect.stringContaining("<symbol"));
  });
});
