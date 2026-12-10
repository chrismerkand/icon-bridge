import { fileURLToPath } from "node:url";
import { normalize, resolve } from "node:path";
import type {
  IconBridgeOptions,
  IconSpriteBuildConfig,
  IconSpriteMode,
  IconSymbolIdConfig,
  IconSelectionMode,
} from "../../typings/integration.js";
import type { SVGOOptions } from "../../typings/iconify.js";
import { normalizeRoot } from "./fs.js";
import { resolveSymbolIdConfig } from "./symbol-id.js";

export const DEFAULT_ICON_DIR = "src/icons";

export interface ResolvedIconConfig {
  root: URL;
  /** Absolute paths for the default `local` icon set. */
  localRoots: string[];
  /** Absolute paths keyed by Iconify-style prefix. */
  namedDirs: Record<string, string>;
  /** All directories that should be watched for SVG changes. */
  watchRoots: string[];
  localIsDefault: boolean;
  include: string[];
  svgoOptions?: SVGOOptions;
  dataAttr: string | false;
  symbolId: IconSymbolIdConfig;
  sprite: IconSpriteBuildConfig;
  selection: IconSelectionMode;
}

export interface ResolveIconConfigContext {
  root: URL | string;
  /**
   * Default `selection` when the user does not set one. Bundler adapters pass
   * `"listed"`; the core and Node library APIs pass `"all"`.
   * @default "all"
   */
  defaultSelectionMode?: IconSelectionMode;
}

function resolveIncludeConfig(include: IconBridgeOptions["include"]): string[] {
  if (include === undefined) return [];
  if (!Array.isArray(include)) {
    throw new Error(
      '[icon-bridge] `include` must be an array of icon names. Use ["mdi:home"] instead of { mdi: ["home"] }.',
    );
  }

  const seen = new Set<string>();
  const names: string[] = [];

  for (const raw of include) {
    if (typeof raw !== "string") {
      throw new Error(
        `[icon-bridge] Invalid include entry ${JSON.stringify(raw)}. Expected an icon name string.`,
      );
    }

    const entry = raw.trim();
    if (!entry) {
      throw new Error(
        '[icon-bridge] Invalid include entry "". Expected "name", "prefix:name", or "prefix:*".',
      );
    }

    const colon = entry.indexOf(":");
    if (colon === -1) {
      if (/\s/.test(entry)) {
        throw new Error(
          `[icon-bridge] Invalid include entry "${entry}". Icon names cannot contain whitespace.`,
        );
      }
    } else {
      const prefix = entry.slice(0, colon);
      const name = entry.slice(colon + 1);
      if (!prefix || !name) {
        throw new Error(
          `[icon-bridge] Invalid include entry "${entry}". Expected "name", "prefix:name", or "prefix:*".`,
        );
      }
      if (prefix !== "local") {
        validateIconifyPrefixKey(prefix, "include entry prefix");
      }
      if (name !== "*" && (/\s/.test(name) || name.includes(":"))) {
        throw new Error(
          `[icon-bridge] Invalid include entry "${entry}". Icon names cannot contain whitespace or additional colons.`,
        );
      }
    }

    if (!seen.has(entry)) {
      seen.add(entry);
      names.push(entry);
    }
  }

  return names;
}

function resolveSelectionConfig(
  selection: IconBridgeOptions["selection"],
  defaultMode: IconSelectionMode = "all",
): IconSelectionMode {
  const mode = selection ?? defaultMode;
  if (mode !== "listed" && mode !== "all") {
    throw new Error(
      `[icon-bridge] Invalid selection "${mode}". Use "listed" or "all".`,
    );
  }

  return mode;
}

function resolveSpriteConfig(
  options: IconBridgeOptions["sprite"],
): IconSpriteBuildConfig {
  const mode: IconSpriteMode = options?.mode ?? "inline";
  if (mode !== "inline" && mode !== "external") {
    throw new Error(
      `[icon-bridge] Invalid sprite.mode "${mode}". Use "inline" or "external".`,
    );
  }

  const fileName = options?.fileName ?? "icons";
  if (!/^[A-Za-z0-9._-]+$/.test(fileName)) {
    throw new Error(
      `[icon-bridge] Invalid sprite.fileName "${fileName}". Use a base filename with letters, digits, ".", "_" or "-".`,
    );
  }

  return {
    mode,
    fileName,
    basePath: options?.basePath,
  };
}

function validateIconifyPrefixKey(key: string, label = "sources prefix"): void {
  if (!/^[a-z][a-z0-9-]*$/.test(key)) {
    throw new Error(
      `[icon-bridge] Invalid ${label} "${key}". Use a lowercase Iconify-style prefix (letters, digits, hyphens).`,
    );
  }
}

function dedupeResolvedPaths(paths: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const path of paths) {
    const normalized = normalize(path);
    if (seen.has(normalized)) {
      throw new Error(
        `[icon-bridge] Duplicate icon source path after resolve: "${path}"`,
      );
    }
    seen.add(normalized);
    out.push(path);
  }
  return out;
}

function resolveSourceConfig(
  options: IconBridgeOptions,
  rootPath: string,
): {
  localRelPaths: string[];
  namedDirs: Record<string, string>;
  localIsDefault: boolean;
} {
  const sources =
    options.sources === undefined
      ? [DEFAULT_ICON_DIR]
      : Array.isArray(options.sources)
        ? options.sources
        : [options.sources];
  if (sources.length === 0) {
    throw new Error("[icon-bridge] sources cannot be an empty array.");
  }

  const localRelPaths: string[] = [];
  const namedDirs: Record<string, string> = {};

  for (const source of sources) {
    if (typeof source === "string") {
      if (source.length === 0) {
        throw new Error(
          "[icon-bridge] sources entries cannot be empty strings.",
        );
      }
      localRelPaths.push(source);
      continue;
    }

    if (
      source === null ||
      typeof source !== "object" ||
      typeof source.dir !== "string" ||
      source.dir.length === 0
    ) {
      throw new Error(
        "[icon-bridge] sources entries must be a directory string or { dir, prefix? }.",
      );
    }

    if (source.prefix !== undefined && typeof source.prefix !== "string") {
      throw new Error(
        "[icon-bridge] sources prefix must be a string when provided.",
      );
    }

    if (source.prefix === undefined || source.prefix === "local") {
      localRelPaths.push(source.dir);
      continue;
    }

    validateIconifyPrefixKey(source.prefix);
    if (namedDirs[source.prefix] !== undefined) {
      throw new Error(
        `[icon-bridge] Duplicate sources prefix "${source.prefix}".`,
      );
    }
    namedDirs[source.prefix] = resolve(rootPath, source.dir);
  }

  return {
    localRelPaths,
    namedDirs,
    localIsDefault: options.sources === undefined,
  };
}

/**
 * Resolve user configuration into concrete filesystem paths and runtime
 * options. This is the only place bundler adapters should need to normalize
 * icon sources.
 */
export function resolveIconConfig(
  options: IconBridgeOptions,
  context: ResolveIconConfigContext,
): ResolvedIconConfig {
  const raw = options as Record<string, unknown>;
  if ("iconDir" in raw || "iconDirs" in raw) {
    throw new Error(
      "[icon-bridge] `iconDir` and `iconDirs` were removed. Use `sources` instead.",
    );
  }
  if ("usage" in raw) {
    throw new Error(
      '[icon-bridge] `usage` was replaced by `selection`. Use `selection: "listed" | "all"`.',
    );
  }

  const root = normalizeRoot(context.root);
  const rootPath = fileURLToPath(root);
  const { localRelPaths, namedDirs, localIsDefault } = resolveSourceConfig(
    options,
    rootPath,
  );

  const localRoots = dedupeResolvedPaths(
    localRelPaths.map((path) => resolve(rootPath, path)),
  );

  const seenPaths = new Set(localRoots.map((path) => normalize(path)));
  for (const [prefix, absPath] of Object.entries(namedDirs)) {
    const normalized = normalize(absPath);
    if (seenPaths.has(normalized)) {
      throw new Error(
        `[icon-bridge] Directory "${absPath}" is used more than once (sources prefix "${prefix}" overlaps another icon path).`,
      );
    }
    seenPaths.add(normalized);
  }

  const watchRoots = [...localRoots, ...Object.values(namedDirs)];

  return {
    root,
    localRoots,
    namedDirs,
    watchRoots,
    localIsDefault,
    include: resolveIncludeConfig(options.include),
    svgoOptions: options.svgoOptions,
    dataAttr: options.dataAttr ?? "data-icon",
    symbolId: resolveSymbolIdConfig(options.symbolId),
    sprite: resolveSpriteConfig(options.sprite),
    selection: resolveSelectionConfig(
      options.selection,
      context.defaultSelectionMode,
    ),
  };
}
