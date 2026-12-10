import { stat } from "node:fs/promises";
import { normalize, sep } from "node:path";
import { pathToFileURL } from "node:url";

/** Check whether a path exists and is a directory. */
export async function directoryExists(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory();
  } catch {
    return false;
  }
}

/** Normalize a project root to a directory URL with a trailing slash. */
export function normalizeRoot(root: URL | string): URL {
  const url = typeof root === "string" ? pathToFileURL(root) : root;
  return url.href.endsWith("/") ? url : new URL(`${url.href}/`);
}

/** Check whether a file is the root itself or lives under one of the roots. */
export function isPathUnderAnyRoot(filePath: string, roots: string[]): boolean {
  const file = normalize(filePath);
  for (const root of roots) {
    const normalizedRoot = normalize(root);
    if (file === normalizedRoot || file.startsWith(normalizedRoot + sep)) {
      return true;
    }
  }
  return false;
}
