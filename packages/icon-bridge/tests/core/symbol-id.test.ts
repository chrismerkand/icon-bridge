import { describe, expect, it } from "vitest";
import {
  createImportSymbolMetadata,
  createNamedSymbolId,
  hashIconData,
  hashString,
  resolveSymbolIdConfig,
  rewriteInternalIds as rewriteCoreInternalIds,
  truncateHash,
} from "../../src/core/symbol-id.js";
import {
  createImportSymbolId as createRuntimeImportSymbolId,
  createNamedSymbolId as createRuntimeNamedSymbolId,
  hashIconData as hashRuntimeIconData,
  hashString as hashRuntimeString,
  resolveSymbolIdConfig as resolveRuntimeSymbolIdConfig,
  rewriteInternalIds,
} from "../../components/shared/ids";
import type { IconImport } from "../../typings/icon-import";

const ICON: IconImport = {
  body: '<defs><clipPath id="clip0"><circle cx="12" cy="12" r="10"/></clipPath></defs><path clip-path="url(#clip0)" d="M0 0"/>',
  width: 24,
  height: 24,
};

describe("symbol ID hashing", () => {
  it("hashes strings deterministically", () => {
    expect(hashString("icon-bridge")).toBe(hashString("icon-bridge"));
    expect(hashString("icon-bridge")).toMatch(/^[a-f0-9]{16}$/);
    expect(hashString("icon-bridge")).not.toBe(hashString("icon-bridge "));
  });

  it("truncates hashes safely", () => {
    const hash = hashString("icon-bridge");
    expect(truncateHash(hash, 8)).toHaveLength(8);
    expect(truncateHash(hash, 2)).toHaveLength(4);
    expect(truncateHash(hash, 99)).toHaveLength(16);
  });

  it("uses the same hash and import ID as the runtime implementation", () => {
    const config = resolveSymbolIdConfig();
    expect(resolveSymbolIdConfig()).toEqual(resolveRuntimeSymbolIdConfig());
    expect(hashString("same")).toBe(hashRuntimeString("same"));
    expect(hashIconData(ICON)).toBe(hashRuntimeIconData(ICON));
    expect(createImportSymbolMetadata(ICON, config).symbolId).toBe(
      createRuntimeImportSymbolId(ICON, config),
    );
    expect(createNamedSymbolId("test", "circle", ICON, config)).toBe(
      createRuntimeNamedSymbolId("test", "circle", ICON, config),
    );
    expect(rewriteCoreInternalIds(ICON.body, "icon:test:circle")).toBe(
      rewriteInternalIds(ICON.body, "icon:test:circle"),
    );
  });
});

describe("resolveSymbolIdConfig", () => {
  it("uses readable name-based defaults", () => {
    expect(resolveSymbolIdConfig()).toEqual({
      prefix: "icon",
      namespace: "",
      format: "name",
      hashLength: 12,
    });
  });

  it("accepts a namespace", () => {
    expect(resolveSymbolIdConfig({ namespace: "app" }).namespace).toBe("app");
  });

  it("rejects invalid prefixes and namespaces", () => {
    expect(() => resolveSymbolIdConfig({ prefix: "1icon" })).toThrow(
      /Invalid symbolId.prefix/,
    );
    expect(() => resolveSymbolIdConfig({ namespace: "app shell" })).toThrow(
      /Invalid symbolId.namespace/,
    );
  });

  it("rejects invalid hash lengths", () => {
    expect(() => resolveSymbolIdConfig({ hashLength: 2 })).toThrow(
      /Invalid symbolId.hashLength/,
    );
    expect(() => resolveSymbolIdConfig({ hashLength: 17 })).toThrow(
      /Invalid symbolId.hashLength/,
    );
  });
});

describe("createImportSymbolMetadata", () => {
  it("creates a stable content hash and symbol ID", () => {
    const config = resolveSymbolIdConfig();
    const first = createImportSymbolMetadata(ICON, config);
    const second = createImportSymbolMetadata({ ...ICON }, config);

    expect(first).toEqual(second);
    expect(first.contentHash).toMatch(/^[a-f0-9]{16}$/);
    expect(first.symbolId).toBe(
      `icon:import:${first.contentHash.slice(0, config.hashLength)}`,
    );
  });

  it("includes the namespace in the import ID", () => {
    const config = resolveSymbolIdConfig({ namespace: "app" });
    expect(createImportSymbolMetadata(ICON, config).symbolId).toMatch(
      /^icon:app:import:[a-f0-9]{12}$/,
    );
  });
});

describe("rewriteInternalIds", () => {
  it("produces the same output every time", () => {
    const first = rewriteInternalIds(ICON.body, "icon:test:clip");
    const second = rewriteInternalIds(ICON.body, "icon:test:clip");

    expect(first).toBe(second);
    expect(second).not.toContain('id="clip0"');
    expect(second).toContain("url(#");
  });

  it("scopes internal IDs by symbol ID", () => {
    const first = rewriteInternalIds(ICON.body, "icon:test:a");
    const second = rewriteInternalIds(ICON.body, "icon:test:b");

    expect(first).not.toBe(second);
  });

  it("updates id and reference attributes together", () => {
    const body =
      '<defs><clipPath id="clip0"><rect/></clipPath></defs><path clip-path="url(#clip0)" begin="clip0.click"/>';
    const result = rewriteInternalIds(body, "icon:test:clip");

    const id = result.match(/id="([^"]+)"/)?.[1];
    expect(id).toBeDefined();
    expect(result).toContain(`url(#${id})`);
    expect(result).toContain(`begin="${id}.click"`);
  });

  it("leaves bodies without internal IDs untouched", () => {
    const body = '<circle cx="12" cy="12" r="10"/>';
    expect(rewriteInternalIds(body, "icon:test:circle")).toBe(body);
  });
});
