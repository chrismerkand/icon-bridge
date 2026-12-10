import { getIconData, iconToSVG } from "@iconify/utils";
import type { IconRuntime } from "../../typings/integration";
import type { IconImport } from "../../typings/icon-import";
import {
  createImportSymbolId,
  createNamedSymbolId,
  hashIconData,
  resolveSymbolIdConfig,
  rewriteInternalIds,
  truncateHash,
} from "./ids";
import { emptyRuntime } from "./runtime";

/** Icon data from `import icon from "./file.svg?icon"`. */
export type { IconImport };

export interface ResolveIconInput {
  name?: string;
  icon?: IconImport;
  size?: number | string;
  width?: number | string;
  height?: number | string;
  title?: string;
  desc?: string;
}

export interface ResolvedIcon {
  attrs: Record<string, string>;
  inner: string;
  symbolId: string;
  symbolBody: string;
  symbolViewBox: string;
  /** True when the symbol lives in an external sprite. */
  external: boolean;
  /** `#id` for inline sprites or `<url>#id` for external sprites. */
  href: string;
  dataAttr?: {
    name: string;
    value: string;
  };
}

function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  const rows = a.length + 1;
  const cols = b.length + 1;
  let previous = new Array<number>(cols);
  let current = new Array<number>(cols);
  for (let j = 0; j < cols; j++) previous[j] = j;
  for (let i = 1; i < rows; i++) {
    current[0] = i;
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(
        previous[j]! + 1,
        current[j - 1]! + 1,
        previous[j - 1]! + cost,
      );
    }
    [previous, current] = [current, previous];
  }
  return previous[cols - 1]!;
}

function closestName(
  candidates: Iterable<string>,
  target: string,
): string | undefined {
  const maxDistance = target.length <= 4 ? 1 : 2;
  const normalizedTarget = target.toLowerCase();
  let best: string | undefined;
  let bestDistance = maxDistance + 1;
  for (const candidate of candidates) {
    const distance = editDistance(candidate.toLowerCase(), normalizedTarget);
    if (distance < bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return bestDistance <= maxDistance ? best : undefined;
}

const spriteIdSets = new WeakMap<readonly string[], Set<string>>();

function hasSpriteId(ids: readonly string[] | undefined, id: string): boolean {
  if (!ids) return true;
  let set = spriteIdSets.get(ids);
  if (!set) {
    set = new Set(ids);
    spriteIdSets.set(ids, set);
  }
  return set.has(id);
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function resolveIcon(
  input: ResolveIconInput,
  framework: string,
  runtime: IconRuntime = emptyRuntime(),
): ResolvedIcon {
  const { name, icon, size, width, height, title, desc } = input;
  const collections = runtime.collections;
  const config = runtime.config;
  const symbolIdConfig = resolveSymbolIdConfig(config.symbolId);
  const isDev =
    (import.meta as ImportMeta & { env?: { DEV?: boolean } }).env?.DEV === true;

  if (icon != null && name != null) {
    throw new Error('[icon-bridge] Use either "name" or "icon", not both.');
  }
  if (icon == null && name == null) {
    throw new Error('[icon-bridge] Either "name" or "icon" must be provided.');
  }
  if (isDev) {
    if (size != null && (width != null || height != null)) {
      console.warn(
        '[icon-bridge] Use either "size" or "width"/"height", not both. "width"/"height" takes priority.',
      );
    }
  }

  const resolvedWidth = width ?? size;
  const resolvedHeight = height ?? size;

  let body: string;
  let attrs: Record<string, string> = {};
  let symbolId: string;
  let importHash: string | undefined;

  if (icon) {
    const renderData = iconToSVG(icon);
    symbolId = createImportSymbolId(icon, symbolIdConfig);
    body = rewriteInternalIds(renderData.body, symbolId);
    attrs = { ...(renderData.attributes as Record<string, string>) };
    importHash = icon.contentHash ?? hashIconData(icon);
  } else {
    const iconName = name as string;
    const colonIdx = iconName.indexOf(":");
    const setName = colonIdx === -1 ? "local" : iconName.slice(0, colonIdx);
    const iconKey = colonIdx === -1 ? iconName : iconName.slice(colonIdx + 1);

    if (Object.keys(collections).length === 0) {
      throw new Error(
        `[icon-bridge/${framework}] No icon collections are available. Wrap your app in IconProvider or use createIcon(runtime) from icon-bridge/${framework}. In Astro, import from icon-bridge/astro/${framework}.`,
      );
    }

    const collection = collections[setName];
    if (!collection) {
      const setSuggestion = closestName(Object.keys(collections), setName);
      throw new Error(
        `[icon-bridge/${framework}] Icon set "${setName}" not found. Available: ${Object.keys(collections).join(", ")}.${setSuggestion ? ` Did you mean "${setSuggestion}"?` : ""}`,
      );
    }

    const iconData = getIconData(collection, iconKey);
    if (!iconData) {
      const iconSuggestion = closestName(
        [
          ...Object.keys(collection.icons ?? {}),
          ...Object.keys(collection.aliases ?? {}),
        ],
        iconKey,
      );
      throw new Error(
        `[icon-bridge/${framework}] Icon "${iconKey}" not found in set "${setName}".${iconSuggestion ? ` Did you mean "${iconSuggestion}"?` : ""}`,
      );
    }

    const renderData = iconToSVG(iconData);
    symbolId = createNamedSymbolId(
      collection.prefix,
      iconKey,
      iconData,
      symbolIdConfig,
    );
    body = rewriteInternalIds(renderData.body, symbolId);
    attrs = { ...(renderData.attributes as Record<string, string>) };
  }

  const viewBox = attrs.viewBox ?? "";
  const sprite = config.sprite ?? { mode: "inline" };
  const external =
    sprite.mode === "external" &&
    typeof sprite.url === "string" &&
    sprite.url.length > 0 &&
    hasSpriteId(sprite.ids, symbolId);
  const href = external ? `${sprite.url}#${symbolId}` : `#${symbolId}`;

  if (resolvedWidth != null) attrs.width = String(resolvedWidth);
  if (resolvedHeight != null) attrs.height = String(resolvedHeight);

  const inner =
    (title ? `<title>${escapeHtml(title)}</title>` : "") +
    (desc ? `<desc>${escapeHtml(desc)}</desc>` : "") +
    body;

  const dataIconValue = icon
    ? framework === "astro"
      ? `import:${truncateHash(importHash!, symbolIdConfig.hashLength)}`
      : "icon-bridge:import"
    : (name as string);

  const dataAttr =
    config.dataAttr === false
      ? undefined
      : {
          name: config.dataAttr ?? "data-icon",
          value: dataIconValue,
        };

  return {
    attrs,
    inner,
    symbolId,
    symbolBody: body,
    symbolViewBox: viewBox,
    external,
    href,
    dataAttr,
  };
}
