import { describe, expect, it } from "vitest";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  loadIconSprite,
  renderIconSprite,
  writeIconSprite,
} from "../../src/node.js";

const FIXTURES_ROOT = new URL("../fixtures/", import.meta.url);

describe("node sprite API", () => {
  it("loads a sprite from the configured icon directory", async () => {
    const sprite = await loadIconSprite({
      root: FIXTURES_ROOT,
      sources: ["icons"],
    });

    expect(sprite.symbols.map((symbol) => symbol.name)).toEqual(
      expect.arrayContaining(["local:monochrome", "local:simple"]),
    );
    expect(sprite.inline).toContain('id="icon-sprite"');
    expect(sprite.external).toContain("local:simple");
  });

  it("renders inline and external markup", async () => {
    const inline = await renderIconSprite(
      { root: FIXTURES_ROOT, sources: ["icons"] },
      "inline",
    );
    const external = await renderIconSprite(
      { root: FIXTURES_ROOT, sources: ["icons"] },
      "external",
    );

    expect(inline).toContain('<svg id="icon-sprite"');
    expect(external).toMatch(/^<svg xmlns=/);
  });

  it("writes an external sprite to disk", async () => {
    const dir = await mkdtemp(join(tmpdir(), "icon-bridge-node-sprite-"));
    try {
      const file = join(dir, "icons.svg");
      const sprite = await writeIconSprite(file, {
        root: FIXTURES_ROOT,
        sources: ["icons"],
      });

      expect(await readFile(file, "utf8")).toBe(sprite.external);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("tree-shakes sprites when selection is listed", async () => {
    const sprite = await loadIconSprite({
      root: FIXTURES_ROOT,
      sources: ["icons"],
      selection: "listed",
      include: ["simple"],
    });

    expect(sprite.symbols.map((symbol) => symbol.name)).toEqual([
      "local:simple",
    ]);
    expect(sprite.external).not.toContain("monochrome");
  });
});
