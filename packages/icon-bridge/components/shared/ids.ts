import type {
  IconSymbolFormat,
  IconSymbolIdConfig,
} from "../../typings/integration";

export const DEFAULT_SYMBOL_ID_PREFIX = "icon";
export const DEFAULT_SYMBOL_ID_HASH_LENGTH = 12;
const MAX_HASH_LENGTH = 16;

export interface IconHashInput {
  body: string;
  left?: number;
  top?: number;
  width?: number;
  height?: number;
  rotate?: number;
  hFlip?: boolean;
  vFlip?: boolean;
}

export interface IconWithSymbolId extends IconHashInput {
  symbolId?: string;
  contentHash?: string;
}

const FNV_OFFSET = 0xcbf29ce484222325n;
const FNV_PRIME = 0x100000001b3n;
const FNV_MASK = 0xffffffffffffffffn;

/** Deterministic 64-bit FNV-1a hash as 16 hex characters. */
export function hashString(input: string): string {
  let hash = FNV_OFFSET;
  for (let index = 0; index < input.length; index++) {
    hash ^= BigInt(input.charCodeAt(index));
    hash = (hash * FNV_PRIME) & FNV_MASK;
  }
  return hash.toString(16).padStart(MAX_HASH_LENGTH, "0");
}

export function truncateHash(hash: string, length: number): string {
  const safeLength = Math.max(4, Math.min(MAX_HASH_LENGTH, Math.trunc(length)));
  return hash.slice(0, safeLength);
}

export function resolveSymbolIdConfig(
  config?: Partial<IconSymbolIdConfig>,
): IconSymbolIdConfig {
  const format: IconSymbolFormat =
    config?.format === "hash" || config?.format === "name-hash"
      ? config.format
      : "name";
  return {
    prefix: config?.prefix?.trim() || DEFAULT_SYMBOL_ID_PREFIX,
    namespace: config?.namespace?.trim() ?? "",
    format,
    hashLength: config?.hashLength ?? DEFAULT_SYMBOL_ID_HASH_LENGTH,
  };
}

/** Hash the render-relevant parts of an icon. */
export function hashIconData(icon: IconHashInput): string {
  return hashString(
    JSON.stringify([
      icon.body,
      icon.left ?? null,
      icon.top ?? null,
      icon.width ?? null,
      icon.height ?? null,
      icon.rotate ?? null,
      icon.hFlip ?? null,
      icon.vFlip ?? null,
    ]),
  );
}

export function createNamedSymbolId(
  collectionPrefix: string,
  iconKey: string,
  iconData: IconHashInput,
  config: IconSymbolIdConfig,
): string {
  const namespace = config.namespace ? `${config.namespace}:` : "";
  const hash = truncateHash(hashIconData(iconData), config.hashLength);

  switch (config.format) {
    case "hash":
      return `${config.prefix}:${namespace}h${hash}`;
    case "name-hash":
      return `${config.prefix}:${namespace}${collectionPrefix}:${iconKey}-${hash}`;
    default:
      return `${config.prefix}:${namespace}${collectionPrefix}:${iconKey}`;
  }
}

export function createImportSymbolId(
  icon: IconWithSymbolId,
  config: IconSymbolIdConfig,
): string {
  if (icon.symbolId) return icon.symbolId;
  const namespace = config.namespace ? `${config.namespace}:` : "";
  const hash = truncateHash(
    icon.contentHash ?? hashIconData(icon),
    config.hashLength,
  );
  return `${config.prefix}:${namespace}import:${hash}`;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function sanitizeId(value: string): string {
  const sanitized = value.replace(/[^A-Za-z0-9_-]/g, "-");
  return sanitized || "id";
}

/**
 * Replace internal SVG IDs with deterministic, symbol-scoped IDs.
 *
 * `@iconify/utils`'s replaceIDs() depends on a module-level counter, so the
 * same icon can get different internal IDs depending on render order. This
 * function is a pure function of the body and the final symbol ID.
 */
export function rewriteInternalIds(body: string, symbolId: string): string {
  const idPattern = /\sid=(["'])([^"']+)\1/g;
  const ids = new Set<string>();
  for (const match of body.matchAll(idPattern)) {
    ids.add(match[2]!);
  }
  if (ids.size === 0) return body;

  const scope = truncateHash(hashString(symbolId), 8);
  const sortedIds = [...ids].sort((a, b) => b.length - a.length);
  let output = body;

  for (const oldId of sortedIds) {
    const newId = `i${scope}-${sanitizeId(oldId)}`;
    const escaped = escapeRegExp(oldId);

    output = output.replace(
      new RegExp(`(\\sid=)(["'])${escaped}\\2`, "g"),
      (_match, attribute: string, quote: string) =>
        `${attribute}${quote}${newId}${quote}`,
    );

    output = output.replace(
      new RegExp(`#${escaped}(?=[)"'\\s;]|$)`, "g"),
      `#${newId}`,
    );

    output = output.replace(
      new RegExp(`(begin|end)=(["'])${escaped}(?=[.;])`, "g"),
      (_match, attribute: string, quote: string) =>
        `${attribute}=${quote}${newId}`,
    );
  }

  return output;
}
