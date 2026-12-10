import type {
  IconBridgeCollectionMap,
  IconCollection,
} from "../../typings/integration.js";

export interface IconSelection {
  /** When false, collections are left untouched. */
  treeShake: boolean;
  /** Fully qualified names, e.g. `lucide:home` or `local:logo`. */
  names: ReadonlySet<string>;
  /** Prefixes whose whole set should be kept. */
  wildcards: ReadonlySet<string>;
}

export interface NormalizedIconName {
  prefix: string;
  name: string;
  wildcard: boolean;
}

export function emptySelection(): IconSelection {
  return {
    treeShake: false,
    names: new Set(),
    wildcards: new Set(),
  };
}

export function normalizeIconName(raw: string): NormalizedIconName | undefined {
  const name = raw.trim();
  if (!name) return undefined;

  const colon = name.indexOf(":");
  if (colon === -1) {
    return { prefix: "local", name, wildcard: name === "*" };
  }

  const prefix = name.slice(0, colon);
  const iconName = name.slice(colon + 1);
  if (!prefix || !iconName) return undefined;
  return { prefix, name: iconName, wildcard: iconName === "*" };
}

export function createSelection(options: {
  treeShake: boolean;
  names?: Iterable<string>;
  wildcards?: Iterable<string>;
}): IconSelection {
  const names = new Set<string>();
  const wildcards = new Set<string>();

  for (const raw of options.names ?? []) {
    const normalized = normalizeIconName(raw);
    if (!normalized) continue;
    if (normalized.wildcard) wildcards.add(normalized.prefix);
    else names.add(`${normalized.prefix}:${normalized.name}`);
  }
  for (const prefix of options.wildcards ?? []) {
    wildcards.add(prefix);
  }

  return {
    treeShake: options.treeShake,
    names,
    wildcards,
  };
}

function ensureAliasTarget(
  collection: IconCollection,
  name: string,
  icons: IconCollection["icons"],
  aliases: NonNullable<IconCollection["aliases"]>,
): boolean {
  if (icons[name]) return true;
  const icon = collection.icons?.[name];
  if (icon) {
    icons[name] = icon;
    return true;
  }
  const alias = aliases[name] ?? collection.aliases?.[name];
  if (!alias) return false;
  aliases[name] = alias;
  return ensureAliasTarget(collection, alias.parent, icons, aliases);
}

/**
 * Filter loaded collections to the selected/used icon names. Aliases retain
 * their target icons so resolved icon data remains valid.
 */
export function filterCollections(
  collections: IconBridgeCollectionMap,
  selection: IconSelection,
): IconBridgeCollectionMap {
  if (!selection.treeShake) return collections;

  const filtered: IconBridgeCollectionMap = {};

  for (const [key, collection] of Object.entries(collections)) {
    const prefix = collection.prefix;
    if (selection.wildcards.has(prefix)) {
      filtered[key] = collection;
      continue;
    }

    const icons: IconCollection["icons"] = {};
    const aliases: NonNullable<IconCollection["aliases"]> = {};

    for (const [name, data] of Object.entries(collection.icons ?? {})) {
      if (selection.names.has(`${prefix}:${name}`)) {
        icons[name] = data;
      }
    }

    for (const [name, alias] of Object.entries(collection.aliases ?? {})) {
      if (!selection.names.has(`${prefix}:${name}`)) continue;
      aliases[name] = alias;
      ensureAliasTarget(collection, alias.parent, icons, aliases);
    }

    if (Object.keys(icons).length === 0) continue;

    const next: IconCollection = { ...collection, icons };
    if (Object.keys(aliases).length > 0) next.aliases = aliases;
    else delete next.aliases;
    filtered[key] = next;
  }

  return filtered;
}
