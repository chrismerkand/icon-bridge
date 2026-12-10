import type {
  IconBridgeCollectionMap,
  IconCollection,
} from "../../../typings/integration.js";
import { closestName } from "../diagnostics.js";
import type { IconBridgeLogger } from "../logger.js";
import type { AutoInstall } from "../../../typings/iconify.js";

import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { getIcons } from "@iconify/utils";
import { loadCollectionFromFS } from "@iconify/utils/lib/loader/fs";

interface LoadOptions {
  root: URL;
  include?: Record<string, string[]>;
  /** Auto-include installed packs not listed in `include`. Defaults to true. */
  autoIncludeInstalled?: boolean;
  logger?: IconBridgeLogger;
}

export default async function loadIconifyCollections({
  root,
  include = {},
  autoIncludeInstalled = true,
  logger,
}: LoadOptions): Promise<IconBridgeCollectionMap> {
  const warn = logger?.warn ?? ((message: string) => console.warn(message));
  const installedCollections = await detectInstalledCollections(root);
  // If icons are installed locally but not explicitly included, include the whole pack
  const resolved = { ...include };
  if (autoIncludeInstalled) {
    for (let name of installedCollections) {
      if (resolved[name] !== undefined) continue;
      resolved[name] = ["*"];
    }
  } else {
    for (const name of Object.keys(resolved)) {
      if (!installedCollections.includes(name)) {
        warn(
          `[icon-bridge] Icon set "${name}" is not installed. Install "@iconify-json/${name}" or remove it from include.`,
        );
      }
    }
  }
  const rootPath = fileURLToPath(root);
  const collectionsToLoad = autoIncludeInstalled
    ? installedCollections
    : installedCollections.filter((name) => resolved[name] !== undefined);
  const possibleCollections = await Promise.all(
    collectionsToLoad.map((collectionName) =>
      loadCollection(collectionName, undefined, rootPath).then(
        (possibleCollection) => [collectionName, possibleCollection] as const,
      ),
    ),
  );

  const collections = possibleCollections.reduce<IconBridgeCollectionMap>(
    (acc, [name, collection]) => {
      if (!collection) {
        warn(
          `[icon-bridge] Failed to load icon set "${name}". Reinstall "@iconify-json/${name}" or remove it from include.`,
        );
        return acc;
      }

      const requestedIcons = Array.from(new Set(resolved[name]));

      // Requested entire icon collection
      if (requestedIcons.length === 1 && requestedIcons[0] === "*") {
        acc[name] = collection;
        return acc;
      }

      const available = [
        ...Object.keys(collection.icons ?? {}),
        ...Object.keys(collection.aliases ?? {}),
      ];
      const missing = requestedIcons.filter(
        (iconName) =>
          !collection.icons?.[iconName] && !collection.aliases?.[iconName],
      );
      for (const iconName of missing) {
        const suggestion = closestName(available, iconName);
        warn(
          `[icon-bridge] Included icon "${name}:${iconName}" was not found.${suggestion ? ` Did you mean "${name}:${suggestion}"?` : ""}`,
        );
      }

      const reducedCollection = getIcons(collection, requestedIcons);
      if (!reducedCollection) {
        if (missing.length === 0) {
          warn(
            `[icon-bridge] Failed to load the requested icons from "${name}".`,
          );
        }
        return acc;
      }

      acc[name] = reducedCollection;
      return acc;
    },
    {},
  );

  return collections;
}

export async function loadCollection(
  name: string,
  autoInstall?: AutoInstall,
  cwd?: string,
): Promise<IconCollection | void> {
  if (!name) return;

  return loadCollectionFromFS(name, autoInstall, undefined, cwd);
}

async function detectInstalledCollections(root: URL) {
  try {
    let packages: string[] = [];
    const text = await readFile(new URL("./package.json", root), {
      encoding: "utf8",
    });
    const { dependencies = {}, devDependencies = {} } = JSON.parse(text);
    packages.push(...Object.keys(dependencies));
    packages.push(...Object.keys(devDependencies));
    const collections = packages
      .filter((name) => name.startsWith("@iconify-json/"))
      .map((name) => name.replace("@iconify-json/", ""));
    return collections;
  } catch {}
  return [];
}
