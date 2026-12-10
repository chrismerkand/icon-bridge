import { Buffer } from "node:buffer";

export const ICON_IMPORT_PREFIX = "\0icon-import:";

export function hasIconQuery(id: string): boolean {
  const queryIndex = id.indexOf("?");
  if (queryIndex === -1) return false;
  const query = id.slice(queryIndex + 1);
  for (const part of query.split("&")) {
    const key = part.split("=", 1)[0];
    if (key === "icon") return true;
  }
  return false;
}

export function stripQuery(id: string): string {
  const queryIndex = id.indexOf("?");
  return queryIndex === -1 ? id : id.slice(0, queryIndex);
}

/** Encode an absolute SVG path as a virtual module id. */
export function iconImportVirtualId(filePath: string): string {
  const token = Buffer.from(filePath, "utf-8").toString("base64url");
  return `${ICON_IMPORT_PREFIX}${token}`;
}

/** Decode a virtual `?icon` module id back to its absolute file path. */
export function iconImportFilePath(id: string): string | undefined {
  if (!id.startsWith(ICON_IMPORT_PREFIX)) return undefined;
  return Buffer.from(id.slice(ICON_IMPORT_PREFIX.length), "base64url").toString(
    "utf-8",
  );
}
