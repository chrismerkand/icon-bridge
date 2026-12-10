import type {
  IconSymbolFormat,
  IconSymbolIdConfig,
  IconSymbolIdOptions,
} from "../../typings/integration.js";
import type { IconImport } from "../../typings/icon-import.js";

export const DEFAULT_SYMBOL_ID_PREFIX = "icon";
export const DEFAULT_SYMBOL_ID_HASH_LENGTH = 12;
const MAX_HASH_LENGTH = 16;
const ID_SEGMENT = /^[A-Za-z][A-Za-z0-9_-]*$/;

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

export type IconHashInput = Pick<
  IconImport,
  "body" | "left" | "top" | "width" | "height" | "rotate" | "hFlip" | "vFlip"
>;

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

export function resolveSymbolIdConfig(
  options?: IconSymbolIdOptions,
): IconSymbolIdConfig {
  const prefix = options?.prefix ?? DEFAULT_SYMBOL_ID_PREFIX;
  if (!ID_SEGMENT.test(prefix)) {
    throw new Error(
      `[icon-bridge] Invalid symbolId.prefix "${prefix}". Use a letter followed by letters, digits, "_" or "-".`,
    );
  }

  const namespace = options?.namespace ?? "";
  if (namespace !== "" && !ID_SEGMENT.test(namespace)) {
    throw new Error(
      `[icon-bridge] Invalid symbolId.namespace "${namespace}". Use a letter followed by letters, digits, "_" or "-", or leave it empty.`,
    );
  }

  const format = options?.format ?? "name";
  if (format !== "name" && format !== "hash" && format !== "name-hash") {
    throw new Error(
      `[icon-bridge] Invalid symbolId.format "${format}". Use "name", "hash", or "name-hash".`,
    );
  }

  const hashLength = options?.hashLength ?? DEFAULT_SYMBOL_ID_HASH_LENGTH;
  if (
    !Number.isInteger(hashLength) ||
    hashLength < 4 ||
    hashLength > MAX_HASH_LENGTH
  ) {
    throw new Error(
      `[icon-bridge] Invalid symbolId.hashLength ${hashLength}. Use an integer from 4 to ${MAX_HASH_LENGTH}.`,
    );
  }

  return {
    prefix,
    namespace,
    format: format satisfies IconSymbolFormat,
    hashLength,
  };
}

function namespacePrefix(config: IconSymbolIdConfig): string {
  return config.namespace ? `${config.namespace}:` : "";
}

export function createNamedSymbolId(
  collectionPrefix: string,
  iconKey: string,
  iconData: IconHashInput,
  config: IconSymbolIdConfig,
): string {
  const namespace = namespacePrefix(config);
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

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function sanitizeId(value: string): string {
  const sanitized = value.replace(/[^A-Za-z0-9_-]/g, "-");
  return sanitized || "id";
}

/**
 * Replace internal SVG IDs with deterministic, symbol-scoped IDs.
 * This mirrors the runtime implementation so build-time sprites and runtime
 * rendering produce identical symbol bodies.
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

export function createImportSymbolMetadata(
  icon: IconImport,
  config: IconSymbolIdConfig,
): { symbolId: string; contentHash: string } {
  const contentHash = hashIconData(icon);
  return {
    contentHash,
    symbolId: `${config.prefix}:${namespacePrefix(config)}import:${truncateHash(
      contentHash,
      config.hashLength,
    )}`,
  };
}
