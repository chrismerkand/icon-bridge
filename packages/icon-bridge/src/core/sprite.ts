import { writeFile } from "node:fs/promises";
import { getIconData, iconToSVG } from "@iconify/utils";
import type {
  IconBridgeCollectionMap,
  IconSpriteMode,
  IconSymbolIdConfig,
} from "../../typings/integration.js";
import type { IconBridgeLogger } from "./logger.js";
import {
  createNamedSymbolId,
  hashString,
  rewriteInternalIds,
} from "./symbol-id.js";

export type SpriteMode = IconSpriteMode;

export interface GenerateSpriteOptions {
  /** Root SVG id used for inline sprite markup. @default "icon-sprite" */
  spriteId?: string;
  /** Optional logger for icons that cannot be compiled. */
  logger?: IconBridgeLogger;
  /** Optional filter. Receives the prefixed icon name and generated symbol id. */
  include?: (name: string, symbolId: string) => boolean;
}

export interface SpriteSymbol {
  /** Prefixed icon name, for example `lucide:home`. */
  name: string;
  id: string;
  viewBox: string;
  body: string;
  /** Complete `<symbol>` markup. */
  html: string;
}

export interface IconSprite {
  symbols: SpriteSymbol[];
  /** Inline sprite markup with the hidden root SVG. */
  inline: string;
  /** Standalone external sprite markup. */
  external: string;
  /** Deterministic content hash of the external sprite. */
  hash: string;
}

function escapeAttribute(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function warn(logger: IconBridgeLogger | undefined, message: string): void {
  logger?.warn(`[icon-bridge] ${message}`);
}

/**
 * Compile loaded collections into deterministic sprite markup.
 *
 * The first build-time sprite slice includes every icon and alias in the
 * supplied collections. Icon selection/tree-shaking can filter this later via
 * `include` or a future selection manifest.
 */
export function generateSprite(
  collections: IconBridgeCollectionMap,
  config: IconSymbolIdConfig,
  options: GenerateSpriteOptions = {},
): IconSprite {
  const spriteId = options.spriteId ?? "icon-sprite";
  const entries: { collectionKey: string; name: string }[] = [];

  for (const [collectionKey, collection] of Object.entries(collections)) {
    for (const name of Object.keys(collection.icons ?? {})) {
      entries.push({ collectionKey, name });
    }
    for (const name of Object.keys(collection.aliases ?? {})) {
      entries.push({ collectionKey, name });
    }
  }

  entries.sort((a, b) => {
    const first = `${a.collectionKey}:${a.name}`;
    const second = `${b.collectionKey}:${b.name}`;
    return first < second ? -1 : first > second ? 1 : 0;
  });

  const symbols: SpriteSymbol[] = [];
  const seenIds = new Set<string>();

  for (const { collectionKey, name } of entries) {
    const collection = collections[collectionKey];
    if (!collection) continue;

    const iconData = getIconData(collection, name);
    if (!iconData) {
      warn(options.logger, `Could not resolve "${collectionKey}:${name}"`);
      continue;
    }

    const symbolId = createNamedSymbolId(
      collection.prefix,
      name,
      iconData,
      config,
    );

    if (seenIds.has(symbolId)) continue;
    if (
      options.include &&
      !options.include(`${collectionKey}:${name}`, symbolId)
    ) {
      continue;
    }

    let renderData: ReturnType<typeof iconToSVG>;
    try {
      renderData = iconToSVG(iconData);
    } catch (error) {
      warn(
        options.logger,
        `Could not compile "${collectionKey}:${name}": ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      continue;
    }

    const body = rewriteInternalIds(renderData.body, symbolId);
    const viewBox = String(
      (renderData.attributes as Record<string, unknown>).viewBox ?? "",
    );
    const html = `<symbol id="${escapeAttribute(symbolId)}" viewBox="${escapeAttribute(viewBox)}" data-icon-symbol>${body}</symbol>`;

    seenIds.add(symbolId);
    symbols.push({
      name: `${collection.prefix}:${name}`,
      id: symbolId,
      viewBox,
      body,
      html,
    });
  }

  const external = `<svg xmlns="http://www.w3.org/2000/svg">${symbols
    .map((symbol) => symbol.html)
    .join("")}</svg>`;
  const inline = `<svg id="${escapeAttribute(spriteId)}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden">${symbols
    .map((symbol) => symbol.html)
    .join("")}</svg>`;

  return {
    symbols,
    inline,
    external,
    hash: hashString(external),
  };
}

/** Build a content-hashed external sprite filename. */
export function createSpriteFileName(
  sprite: IconSprite,
  baseName = "icons",
): string {
  return `${baseName}.${sprite.hash.slice(0, 12)}.svg`;
}

/** Join a framework base path with a sprite filename. */
export function joinBasePath(base: string, fileName: string): string {
  const normalizedBase = base.endsWith("/") ? base : `${base}/`;
  return `${normalizedBase}${fileName.replace(/^\/+/, "")}`;
}

/** Select inline or external markup from a generated sprite. */
export function renderSprite(
  sprite: IconSprite,
  mode: SpriteMode = "inline",
): string {
  return mode === "external" ? sprite.external : sprite.inline;
}

/** Write a generated sprite to disk. */
export async function writeSprite(
  filePath: string,
  sprite: IconSprite,
  mode: SpriteMode = "external",
): Promise<void> {
  await writeFile(filePath, renderSprite(sprite, mode), "utf8");
}
