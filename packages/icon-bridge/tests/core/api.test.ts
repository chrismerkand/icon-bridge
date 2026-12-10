import { describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import {
  createRuntime,
  createSelection,
  loadCollections,
  resolveIconConfig,
} from "../../src/core/index.js";
import type { IconBridgeLogger } from "../../src/core/index.js";

const FIXTURES_ROOT = new URL("../fixtures/", import.meta.url);
const EMPTY_ROOT = new URL("../fixtures/empty/", import.meta.url);
const WITH_ICONIFY_ROOT = new URL("../fixtures/with-iconify/", import.meta.url);

const silentLogger: IconBridgeLogger = {
  info: () => {},
  warn: () => {},
  error: () => {},
};

describe("resolveIconConfig", () => {
  it("resolves the default local icon directory", () => {
    const config = resolveIconConfig({}, { root: FIXTURES_ROOT });

    expect(config.root.href.endsWith("/")).toBe(true);
    expect(config.localRoots).toEqual([
      fileURLToPath(new URL("src/icons", FIXTURES_ROOT)),
    ]);
    expect(config.localIsDefault).toBe(true);
    expect(config.include).toEqual([]);
    expect(config.dataAttr).toBe("data-icon");
  });

  it("resolves named source directories", () => {
    const config = resolveIconConfig(
      {
        sources: ["icons", { dir: "icons-b", prefix: "brand" }],
      },
      { root: FIXTURES_ROOT },
    );

    expect(config.namedDirs.brand).toBe(
      fileURLToPath(new URL("icons-b", FIXTURES_ROOT)),
    );
    expect(config.watchRoots).toContain(config.namedDirs.brand);
  });

  it("resolves sources strings and prefixed sources", () => {
    const config = resolveIconConfig(
      {
        sources: ["icons", { dir: "icons-b", prefix: "brand" }],
      },
      { root: FIXTURES_ROOT },
    );

    expect(config.localRoots).toEqual([
      fileURLToPath(new URL("icons", FIXTURES_ROOT)),
    ]);
    expect(config.namedDirs.brand).toBe(
      fileURLToPath(new URL("icons-b", FIXTURES_ROOT)),
    );
    expect(config.localIsDefault).toBe(false);
  });

  it("supports a single sources entry", () => {
    const config = resolveIconConfig(
      { sources: "icons" },
      { root: FIXTURES_ROOT },
    );

    expect(config.localRoots).toEqual([
      fileURLToPath(new URL("icons", FIXTURES_ROOT)),
    ]);
  });

  it("supports sources with only named sets", () => {
    const config = resolveIconConfig(
      { sources: [{ dir: "icons-b", prefix: "brand" }] },
      { root: FIXTURES_ROOT },
    );

    expect(config.localRoots).toEqual([]);
    expect(config.namedDirs.brand).toBe(
      fileURLToPath(new URL("icons-b", FIXTURES_ROOT)),
    );
  });

  it("rejects empty sources and duplicate prefixes", () => {
    expect(() =>
      resolveIconConfig({ sources: [] }, { root: FIXTURES_ROOT }),
    ).toThrow(/sources cannot be an empty array/);

    expect(() =>
      resolveIconConfig(
        {
          sources: [
            { dir: "icons", prefix: "brand" },
            { dir: "icons-b", prefix: "brand" },
          ],
        },
        { root: FIXTURES_ROOT },
      ),
    ).toThrow(/Duplicate sources prefix "brand"/);
  });

  it("validates sources entries", () => {
    expect(() =>
      resolveIconConfig(
        { sources: [{ dir: "", prefix: "brand" }] },
        { root: FIXTURES_ROOT },
      ),
    ).toThrow(/sources entries must be/);

    expect(() =>
      resolveIconConfig(
        { sources: [{ dir: "icons", prefix: "Brand" }] },
        { root: FIXTURES_ROOT },
      ),
    ).toThrow(/Invalid sources prefix/);
  });

  it("rejects duplicate resolved local paths", () => {
    expect(() =>
      resolveIconConfig(
        { sources: ["icons", "icons"] },
        { root: FIXTURES_ROOT },
      ),
    ).toThrow(/Duplicate icon source path/);
  });

  it("rejects named directories that overlap the local directory", () => {
    expect(() =>
      resolveIconConfig(
        { sources: ["icons", { dir: "icons", prefix: "brand" }] },
        { root: FIXTURES_ROOT },
      ),
    ).toThrow(/used more than once/);
  });

  it("resolves default symbol ID options", () => {
    const config = resolveIconConfig({}, { root: FIXTURES_ROOT });

    expect(config.symbolId).toEqual({
      prefix: "icon",
      namespace: "",
      format: "name",
      hashLength: 12,
    });
    expect(config.sprite).toEqual({
      mode: "inline",
      fileName: "icons",
      basePath: undefined,
    });
  });

  it("resolves custom symbol ID options", () => {
    const config = resolveIconConfig(
      {
        symbolId: {
          prefix: "ic",
          namespace: "app",
          format: "name-hash",
          hashLength: 8,
        },
      },
      { root: FIXTURES_ROOT },
    );

    expect(config.symbolId).toEqual({
      prefix: "ic",
      namespace: "app",
      format: "name-hash",
      hashLength: 8,
    });
  });

  it("rejects invalid symbol ID options", () => {
    expect(() =>
      resolveIconConfig(
        { symbolId: { prefix: "1icon" } },
        { root: FIXTURES_ROOT },
      ),
    ).toThrow(/Invalid symbolId.prefix/);
  });

  it("resolves external sprite options", () => {
    const config = resolveIconConfig(
      {
        sprite: {
          mode: "external",
          fileName: "app-icons",
          basePath: "/assets/",
        },
      },
      { root: FIXTURES_ROOT },
    );

    expect(config.sprite).toEqual({
      mode: "external",
      fileName: "app-icons",
      basePath: "/assets/",
    });
  });

  it("rejects invalid sprite options", () => {
    expect(() =>
      resolveIconConfig(
        { sprite: { mode: "nope" as never } },
        { root: FIXTURES_ROOT },
      ),
    ).toThrow(/Invalid sprite.mode/);
    expect(() =>
      resolveIconConfig(
        { sprite: { fileName: "../icons" } },
        { root: FIXTURES_ROOT },
      ),
    ).toThrow(/Invalid sprite.fileName/);
  });

  it("defaults selection to all", () => {
    const config = resolveIconConfig({}, { root: FIXTURES_ROOT });
    expect(config.selection).toBe("all");
  });

  it("supports adapter-specific default selections", () => {
    const config = resolveIconConfig(
      {},
      { root: FIXTURES_ROOT, defaultSelectionMode: "listed" },
    );
    expect(config.selection).toBe("listed");
  });

  it("resolves selection", () => {
    const config = resolveIconConfig(
      {
        include: ["logo", "lucide:home"],
        selection: "listed",
      },
      { root: FIXTURES_ROOT },
    );

    expect(config.selection).toBe("listed");
    expect(config.include).toEqual(["logo", "lucide:home"]);
  });

  it("validates include entries", () => {
    for (const include of [
      [""],
      ["lucide:"],
      ["Bad Prefix:home"],
      ["mdi:home:extra"],
      ["has space"],
    ]) {
      expect(() =>
        resolveIconConfig({ include }, { root: FIXTURES_ROOT }),
      ).toThrow(/Invalid include entry/);
    }
  });

  it("deduplicates include entries", () => {
    const config = resolveIconConfig(
      { include: ["lucide:home", "lucide:home", "local:logo"] },
      { root: FIXTURES_ROOT },
    );
    expect(config.include).toEqual(["lucide:home", "local:logo"]);
  });

  it("rejects removed local source options", () => {
    expect(() =>
      resolveIconConfig({ iconDir: "icons" } as never, { root: FIXTURES_ROOT }),
    ).toThrow(/iconDir.*iconDirs.*removed.*sources/);
    expect(() =>
      resolveIconConfig({ iconDirs: { brand: "icons-b" } } as never, {
        root: FIXTURES_ROOT,
      }),
    ).toThrow(/iconDir.*iconDirs.*removed.*sources/);
  });

  it("rejects the removed usage option", () => {
    expect(() =>
      resolveIconConfig({ usage: { mode: "listed" } } as never, {
        root: FIXTURES_ROOT,
      }),
    ).toThrow(/usage.*replaced by.*selection/);
  });

  it("rejects the old object include shape", () => {
    expect(() =>
      resolveIconConfig(
        { include: { mdi: ["home"] } as never },
        { root: FIXTURES_ROOT },
      ),
    ).toThrow(/include.*must be an array/);
  });

  it("rejects invalid selection modes", () => {
    expect(() =>
      resolveIconConfig(
        { selection: "sometimes" as never },
        { root: FIXTURES_ROOT },
      ),
    ).toThrow(/Invalid selection/);
    expect(() =>
      resolveIconConfig(
        { selection: "auto" as never },
        { root: FIXTURES_ROOT },
      ),
    ).toThrow(/Invalid selection/);
  });
});

describe("loadCollections", () => {
  it("loads local icons through the core pipeline", async () => {
    const config = resolveIconConfig(
      { sources: "icons" },
      { root: FIXTURES_ROOT },
    );
    const loaded = await loadCollections(config, silentLogger);

    expect(Object.keys(loaded.collections.local.icons)).toEqual(
      expect.arrayContaining(["simple", "monochrome"]),
    );
    expect(loaded.localIconSets).toEqual(["local"]);
    expect(loaded.signature).toMatch(/^[a-f0-9]{64}$/);
  });

  it("loads icons configured through sources", async () => {
    const config = resolveIconConfig(
      {
        sources: ["icons", { dir: "icons-b", prefix: "brand" }],
      },
      { root: FIXTURES_ROOT },
    );
    const loaded = await loadCollections(config, silentLogger);

    expect(Object.keys(loaded.collections.local.icons)).toEqual(
      expect.arrayContaining(["simple", "monochrome"]),
    );
    expect(Object.keys(loaded.collections.brand.icons)).toContain("other");
    expect(loaded.localIconSets).toEqual(["local", "brand"]);
  });

  it("warns when a selected icon is missing", async () => {
    const warn = vi.fn();
    const config = resolveIconConfig(
      { sources: "icons" },
      { root: FIXTURES_ROOT },
    );
    await loadCollections(
      config,
      { ...silentLogger, warn },
      {
        treeShake: true,
        names: new Set(["local:missing"]),
        wildcards: new Set(),
      },
    );

    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('Selected icon "local:missing"'),
    );
  });

  it("suggests a close local icon name", async () => {
    const warn = vi.fn();
    const config = resolveIconConfig(
      {
        sources: "icons",
        include: ["simpl"],
        selection: "listed",
      },
      { root: FIXTURES_ROOT },
    );
    await loadCollections(config, { ...silentLogger, warn });

    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('Did you mean "local:simple"?'),
    );
  });

  it("warns when selected local icons have no local source", async () => {
    const warn = vi.fn();
    const config = resolveIconConfig(
      {
        sources: [{ dir: "icons-b", prefix: "brand" }],
        include: ["local:logo"],
        selection: "listed",
      },
      { root: FIXTURES_ROOT },
    );
    await loadCollections(config, { ...silentLogger, warn });

    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining(
        "Selected local icons require a local icon source",
      ),
    );
  });

  it("warns when listed mode has an empty include", async () => {
    const warn = vi.fn();
    const config = resolveIconConfig(
      { sources: "icons", selection: "listed" },
      { root: FIXTURES_ROOT },
    );
    await loadCollections(config, { ...silentLogger, warn });

    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("include is empty"),
    );
  });

  it("applies explicit include filtering without a selection argument", async () => {
    const config = resolveIconConfig(
      {
        sources: "icons",
        include: ["simple"],
        selection: "listed",
      },
      { root: FIXTURES_ROOT },
    );
    const loaded = await loadCollections(config, silentLogger);

    expect(Object.keys(loaded.collections.local.icons)).toEqual(["simple"]);
  });

  it("ignores include when selection is all", async () => {
    const config = resolveIconConfig(
      {
        sources: "icons",
        include: ["simple"],
        selection: "all",
      },
      { root: FIXTURES_ROOT },
    );
    const loaded = await loadCollections(config, silentLogger);

    expect(Object.keys(loaded.collections.local.icons).sort()).toEqual([
      "monochrome",
      "simple",
    ]);
  });

  it("filters collections with an explicit selection", async () => {
    const config = resolveIconConfig(
      { sources: ["icons", { dir: "icons-b", prefix: "brand" }] },
      { root: FIXTURES_ROOT },
    );
    const selection = createSelection({
      treeShake: true,
      names: ["local:simple", "brand:other"],
    });
    const loaded = await loadCollections(config, silentLogger, selection);

    expect(Object.keys(loaded.collections.local.icons)).toEqual(["simple"]);
    expect(Object.keys(loaded.collections.brand.icons)).toEqual(["other"]);
    expect(loaded.localIconSets).toEqual(["local", "brand"]);
  });

  it("drops unselected filesystem sets from localIconSets", async () => {
    const config = resolveIconConfig(
      { sources: ["icons", { dir: "icons-b", prefix: "brand" }] },
      { root: FIXTURES_ROOT },
    );
    const loaded = await loadCollections(
      config,
      silentLogger,
      createSelection({ treeShake: true, names: ["local:simple"] }),
    );

    expect(loaded.collections.brand).toBeUndefined();
    expect(loaded.localIconSets).toEqual(["local"]);
  });

  it("loads named directories", async () => {
    const config = resolveIconConfig(
      { sources: ["icons", { dir: "icons-b", prefix: "brand" }] },
      { root: FIXTURES_ROOT },
    );
    const loaded = await loadCollections(config, silentLogger);

    expect(Object.keys(loaded.collections.brand.icons)).toContain("other");
    expect(loaded.localIconSets).toEqual(["local", "brand"]);
  });

  it("loads Iconify collections selected by include", async () => {
    const config = resolveIconConfig(
      {
        sources: "../icons",
        include: ["ri:home-line"],
        selection: "listed",
      },
      { root: WITH_ICONIFY_ROOT },
    );
    const loaded = await loadCollections(config, silentLogger);

    expect(Object.keys(loaded.collections.ri.icons)).toEqual(["home-line"]);
  });

  it("rejects a named prefix that conflicts with an installed Iconify set", async () => {
    const config = resolveIconConfig(
      { sources: ["../icons", { dir: "icons-b", prefix: "ri" }] },
      { root: WITH_ICONIFY_ROOT },
    );

    await expect(loadCollections(config, silentLogger)).rejects.toThrow(
      /conflicts with an installed @iconify-json collection/,
    );
  });

  it("silently skips a missing default directory", async () => {
    const warn = vi.fn();
    const config = resolveIconConfig({}, { root: EMPTY_ROOT });

    await loadCollections(config, { ...silentLogger, warn });

    expect(warn).not.toHaveBeenCalled();
  });

  it("warns about a missing explicitly configured directory", async () => {
    const warn = vi.fn();
    const config = resolveIconConfig(
      { sources: "missing-icons" },
      { root: FIXTURES_ROOT },
    );

    await loadCollections(config, { ...silentLogger, warn });

    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("Local icon directory not found"),
    );
  });
});

describe("createRuntime", () => {
  it("builds the runtime shape from loaded collections and config", async () => {
    const config = resolveIconConfig(
      { sources: "icons", dataAttr: "data-test-icon" },
      { root: FIXTURES_ROOT },
    );
    const loaded = await loadCollections(config, silentLogger);
    const runtime = createRuntime(loaded, config);

    expect(runtime.collections).toBe(loaded.collections);
    expect(runtime.config).toEqual({
      dataAttr: "data-test-icon",
      symbolId: {
        prefix: "icon",
        namespace: "",
        format: "name",
        hashLength: 12,
      },
      sprite: { mode: "inline" },
    });
  });
});
