import { afterEach, describe, expect, it, vi } from "vitest";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createPlugin } from "../../src/vite-plugin-astro-icon.js";
import type { IconBridgeOptions } from "../../typings/integration";

const created: string[] = [];

async function makeRoot(files: Record<string, string>): Promise<URL> {
  const dir = await mkdtemp(join(tmpdir(), "icon-bridge-selection-plugin-"));
  created.push(dir);
  for (const [rel, contents] of Object.entries(files)) {
    const full = join(dir, rel);
    await mkdir(join(full, ".."), { recursive: true });
    await writeFile(full, contents);
  }
  return pathToFileURL(`${dir}/`);
}

function svg(name: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path id="${name}" d="M0 0h24v24H0z"/></svg>`;
}

function makePlugin(root: URL, opts: IconBridgeOptions = {}) {
  const warn = vi.fn();
  const logger = {
    info: vi.fn(),
    warn,
    error: vi.fn(),
    debug: vi.fn(),
  };
  const plugin = createPlugin(opts, { root, logger });
  const load = plugin.load as (id: string) => Promise<string | undefined>;
  return {
    plugin,
    warn,
    loadVirtual: () => load.call(plugin, "\0virtual:icon-bridge"),
  };
}

function virtualPayload(source: string): {
  collections: Record<string, { icons: Record<string, unknown> }>;
  config: { sprite: { ids?: string[]; mode: string } };
} {
  const match = source.match(
    /export const runtime = \{ collections: (.*), config: (.*) \};$/s,
  );
  expect(match).not.toBeNull();
  return {
    collections: JSON.parse(match![1]!),
    config: JSON.parse(match![2]!),
  };
}

afterEach(async () => {
  await Promise.all(
    created.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

describe("icon selection through the Vite plugin", () => {
  it("defaults to explicit mode for app builds", async () => {
    const root = await makeRoot({
      "src/icons/home.svg": svg("home"),
      "src/icons/user.svg": svg("user"),
    });
    const { loadVirtual } = makePlugin(root, {
      include: ["home"],
    });

    const payload = virtualPayload((await loadVirtual())!);
    expect(Object.keys(payload.collections.local?.icons ?? {})).toEqual([
      "home",
    ]);
  });

  it("loads no collections when explicit mode has no includes", async () => {
    const root = await makeRoot({
      "src/icons/home.svg": svg("home"),
    });
    const { loadVirtual } = makePlugin(root);

    const payload = virtualPayload((await loadVirtual())!);
    expect(payload.collections.local).toBeUndefined();
  });

  it("filters collections to explicit include names", async () => {
    const root = await makeRoot({
      "src/icons/home.svg": svg("home"),
      "src/icons/user.svg": svg("user"),
    });
    const { loadVirtual } = makePlugin(root, {
      include: ["home"],
      selection: "listed",
    });

    const payload = virtualPayload((await loadVirtual())!);
    expect(Object.keys(payload.collections.local?.icons ?? {})).toEqual([
      "home",
    ]);
  });

  it("merges include entries into the selected names", async () => {
    const root = await makeRoot({
      "src/icons/home.svg": svg("home"),
      "src/icons/user.svg": svg("user"),
    });
    const { loadVirtual } = makePlugin(root, {
      include: ["home", "user"],
      selection: "listed",
    });

    const payload = virtualPayload((await loadVirtual())!);
    expect(Object.keys(payload.collections.local?.icons ?? {}).sort()).toEqual([
      "home",
      "user",
    ]);
  });

  it("limits embedded symbols to selected icons", async () => {
    const root = await makeRoot({
      "src/icons/home.svg": svg("home"),
      "src/icons/user.svg": svg("user"),
    });
    const { loadVirtual } = makePlugin(root, {
      include: ["home"],
      selection: "listed",
      sprite: { mode: "embedded" },
    });

    const payload = virtualPayload((await loadVirtual())!);
    expect(payload.config.sprite.mode).toBe("embedded");
    expect(Object.keys(payload.config.sprite.symbols ?? {})).toEqual([
      "local:home",
    ]);
  });

  it("reduces installed Iconify packs to selected names", async () => {
    const root = new URL("../fixtures/with-iconify/", import.meta.url);
    const { loadVirtual } = makePlugin(root, {
      selection: "listed",
      include: ["ri:home-line"],
    });

    const payload = virtualPayload((await loadVirtual())!);
    expect(Object.keys(payload.collections.ri?.icons ?? {})).toEqual([
      "home-line",
    ]);
  });

  it("filters named local sets by prefix", async () => {
    const root = await makeRoot({
      "src/brand-icons/logo.svg": svg("logo"),
      "src/brand-icons/wordmark.svg": svg("wordmark"),
      "src/icons/home.svg": svg("home"),
    });
    const { loadVirtual } = makePlugin(root, {
      sources: ["src/icons", { dir: "src/brand-icons", prefix: "brand" }],
      selection: "listed",
      include: ["brand:logo"],
    });

    const payload = virtualPayload((await loadVirtual())!);
    expect(Object.keys(payload.collections.brand?.icons ?? {})).toEqual([
      "logo",
    ]);
    expect(payload.collections.local).toBeUndefined();
  });

  it("keeps a whole Iconify pack for wildcard selections", async () => {
    const root = new URL("../fixtures/with-iconify/", import.meta.url);
    const { loadVirtual } = makePlugin(root, {
      selection: "listed",
      include: ["ri:*"],
    });

    const payload = virtualPayload((await loadVirtual())!);
    expect(
      Object.keys(payload.collections.ri?.icons ?? {}).length,
    ).toBeGreaterThan(10);
  });
});
