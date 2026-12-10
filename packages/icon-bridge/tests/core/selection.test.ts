import { describe, expect, it } from "vitest";
import {
  createSelection,
  filterCollections,
  normalizeIconName,
} from "../../src/core/selection.js";
import type { IconBridgeCollectionMap } from "../../typings/integration";

const COLLECTIONS: IconBridgeCollectionMap = {
  local: {
    prefix: "local",
    icons: {
      home: { body: "<path id='home'/>" },
      user: { body: "<path id='user'/>" },
    },
    aliases: {
      "home-alias": { parent: "home" },
    },
  },
  lucide: {
    prefix: "lucide",
    icons: {
      home: { body: "<path id='lucide-home'/>" },
      search: { body: "<path id='lucide-search'/>" },
    },
  },
};

describe("normalizeIconName", () => {
  it("qualifies local names", () => {
    expect(normalizeIconName("logo")).toEqual({
      prefix: "local",
      name: "logo",
      wildcard: false,
    });
  });

  it("qualifies prefixed names", () => {
    expect(normalizeIconName("lucide:home")).toEqual({
      prefix: "lucide",
      name: "home",
      wildcard: false,
    });
  });

  it("recognizes wildcards", () => {
    expect(normalizeIconName("lucide:*")).toEqual({
      prefix: "lucide",
      name: "*",
      wildcard: true,
    });
  });

  it("ignores empty names", () => {
    expect(normalizeIconName("  ")).toBeUndefined();
    expect(normalizeIconName("lucide:")).toBeUndefined();
  });
});

describe("createSelection", () => {
  it("collects qualified names and wildcards", () => {
    const selection = createSelection({
      treeShake: true,
      names: ["home", "lucide:home", "lucide:*"],
    });

    expect(selection.treeShake).toBe(true);
    expect(selection.names).toEqual(new Set(["local:home", "lucide:home"]));
    expect(selection.wildcards).toEqual(new Set(["lucide"]));
  });
});

describe("filterCollections", () => {
  it("keeps selected icons and alias targets", () => {
    const selection = createSelection({
      treeShake: true,
      names: ["home-alias", "lucide:home"],
    });
    const filtered = filterCollections(COLLECTIONS, selection);

    expect(Object.keys(filtered.local?.icons ?? {})).toEqual(["home"]);
    expect(filtered.local?.aliases).toEqual({
      "home-alias": { parent: "home" },
    });
    expect(Object.keys(filtered.lucide?.icons ?? {})).toEqual(["home"]);
  });

  it("keeps whole collections for wildcards", () => {
    const selection = createSelection({
      treeShake: true,
      names: [],
      wildcards: ["lucide"],
    });
    const filtered = filterCollections(COLLECTIONS, selection);

    expect(filtered.lucide).toBe(COLLECTIONS.lucide);
    expect(filtered.local).toBeUndefined();
  });

  it("leaves collections untouched when tree-shaking is off", () => {
    const selection = createSelection({ treeShake: false });
    expect(filterCollections(COLLECTIONS, selection)).toBe(COLLECTIONS);
  });

  it("removes collections with no selected icons", () => {
    const selection = createSelection({
      treeShake: true,
      names: ["lucide:home"],
    });
    const filtered = filterCollections(COLLECTIONS, selection);

    expect(filtered.local).toBeUndefined();
    expect(filtered.lucide).toBeDefined();
  });
});
