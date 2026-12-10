import { describe, expect, it, vi } from "vitest";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  generateSprite,
  renderSprite,
  writeSprite,
} from "../../src/core/index.js";
import type { IconBridgeCollectionMap } from "../../typings/integration";
import type { IconBridgeLogger } from "../../src/core/index.js";

const silentLogger: IconBridgeLogger = {
  info: () => {},
  warn: () => {},
  error: () => {},
};

const COLLECTIONS: IconBridgeCollectionMap = {
  test: {
    prefix: "test",
    width: 24,
    height: 24,
    icons: {
      circle: {
        body: '<defs><clipPath id="clip0"><circle cx="12" cy="12" r="10"/></clipPath></defs><path clip-path="url(#clip0)"/>',
      },
      square: { body: '<rect width="24" height="24"/>' },
    },
    aliases: {
      "circle-alias": { parent: "circle" },
    },
  },
};

const config = {
  prefix: "icon",
  namespace: "",
  format: "name" as const,
  hashLength: 12,
};

describe("generateSprite", () => {
  it("generates deterministic inline and external markup", () => {
    const sprite = generateSprite(COLLECTIONS, config, {
      logger: silentLogger,
    });

    expect(sprite.symbols.map((symbol) => symbol.id)).toEqual([
      "icon:test:circle",
      "icon:test:circle-alias",
      "icon:test:square",
    ]);
    expect(sprite.inline).toContain('<svg id="icon-sprite"');
    expect(sprite.inline).toContain('aria-hidden="true"');
    expect(sprite.external).toMatch(
      /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg">/,
    );
    expect(sprite.external).not.toContain('id="icon-sprite"');
    expect(sprite.hash).toMatch(/^[a-f0-9]{16}$/);
  });

  it("is stable across collection and alias ordering", () => {
    const reordered: IconBridgeCollectionMap = {
      test: {
        prefix: "test",
        width: 24,
        height: 24,
        aliases: {
          "circle-alias": { parent: "circle" },
        },
        icons: {
          square: { body: '<rect width="24" height="24"/>' },
          circle: {
            body: '<defs><clipPath id="clip0"><circle cx="12" cy="12" r="10"/></clipPath></defs><path clip-path="url(#clip0)"/>',
          },
        },
      },
    };

    const first = generateSprite(COLLECTIONS, config, {
      logger: silentLogger,
    });
    const second = generateSprite(reordered, config, {
      logger: silentLogger,
    });

    expect(second.symbols).toEqual(first.symbols);
    expect(second.hash).toBe(first.hash);
  });

  it("rewrites internal IDs deterministically and scopes them by symbol", () => {
    const sprite = generateSprite(COLLECTIONS, config, {
      logger: silentLogger,
    });
    const circle = sprite.symbols.find(
      (symbol) => symbol.id === "icon:test:circle",
    )!;

    expect(circle.body).not.toContain('id="clip0"');
    expect(circle.body).toContain("url(#i");

    const first = generateSprite(COLLECTIONS, config, { logger: silentLogger });
    const second = generateSprite(COLLECTIONS, config, {
      logger: silentLogger,
    });
    expect(first.hash).toBe(second.hash);
  });

  it("supports a namespace and content-addressed IDs", () => {
    const sprite = generateSprite(
      COLLECTIONS,
      { ...config, namespace: "app", format: "hash" },
      { logger: silentLogger },
    );

    expect(sprite.symbols).toHaveLength(2);
    for (const symbol of sprite.symbols) {
      expect(symbol.id).toMatch(/^icon:app:h[a-f0-9]{12}$/);
    }
    expect(new Set(sprite.symbols.map((symbol) => symbol.id)).size).toBe(2);
  });

  it("filters symbols with include", () => {
    const include = vi.fn((name: string) => name === "test:square");
    const sprite = generateSprite(COLLECTIONS, config, {
      logger: silentLogger,
      include,
    });

    expect(sprite.symbols).toHaveLength(1);
    expect(sprite.symbols[0]!.id).toBe("icon:test:square");
    expect(include).toHaveBeenCalled();
  });

  it("renders the requested mode", () => {
    const sprite = generateSprite(COLLECTIONS, config, {
      logger: silentLogger,
    });
    expect(renderSprite(sprite, "inline")).toBe(sprite.inline);
    expect(renderSprite(sprite, "external")).toBe(sprite.external);
  });

  it("writes the requested markup to disk", async () => {
    const dir = await mkdtemp(join(tmpdir(), "icon-bridge-sprite-"));
    try {
      const sprite = generateSprite(COLLECTIONS, config, {
        logger: silentLogger,
      });
      const file = join(dir, "icons.svg");
      await writeSprite(file, sprite, "external");
      expect(await readFile(file, "utf8")).toBe(sprite.external);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
