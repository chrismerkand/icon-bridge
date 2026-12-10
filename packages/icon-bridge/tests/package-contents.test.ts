import { describe, it, expect } from "vitest";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, relative, resolve } from "node:path";

const PKG_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(readFileSync(join(PKG_DIR, "package.json"), "utf-8"));

/** Directories whose source files are shipped without a build step. */
const PUBLISHED_SOURCE_ROOTS = ["components", "typings"];

const SOURCE_EXTENSIONS = [
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".astro",
  ".vue",
  ".svelte",
];

function walk(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

function isSourceFile(file: string): boolean {
  return SOURCE_EXTENSIONS.some((extension) => file.endsWith(extension));
}

function importSpecifiers(source: string): string[] {
  const specs = new Set<string>();
  const patterns = [
    // Import/export statements that start a line, including side-effect imports.
    /^\s*(?:import|export)\s+(?:[^;\n]*?\s+from\s+)?["'](\.[^"']+)["']/gm,
    // Dynamic imports can appear anywhere.
    /\bimport\s*\(\s*["'](\.[^"']+)["']\s*\)/g,
  ];

  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) specs.add(match[1]);
  }

  return [...specs];
}

function resolveImport(fromFile: string, spec: string): string | undefined {
  const base = resolve(dirname(fromFile), spec);
  const candidates = [base];

  // TypeScript/Vite allow importing a `.js` path that maps to a `.ts` source.
  if (base.endsWith(".js")) {
    const withoutExtension = base.slice(0, -3);
    candidates.push(
      `${withoutExtension}.ts`,
      `${withoutExtension}.tsx`,
      `${withoutExtension}.d.ts`,
    );
  }

  for (const extension of SOURCE_EXTENSIONS)
    candidates.push(`${base}${extension}`);
  candidates.push(`${base}.d.ts`);

  for (const extension of SOURCE_EXTENSIONS) {
    candidates.push(join(base, `index${extension}`));
  }
  candidates.push(join(base, "index.d.ts"));

  return candidates.find(
    (candidate) => existsSync(candidate) && statSync(candidate).isFile(),
  );
}

function isPublishedPath(target: string): boolean {
  // `relative()` uses backslashes on Windows; normalize before comparing roots.
  const rel = relative(PKG_DIR, target).replace(/\\/g, "/");
  return (
    !rel.startsWith("..") &&
    PUBLISHED_SOURCE_ROOTS.some(
      (root) => rel === root || rel.startsWith(`${root}/`),
    )
  );
}

describe("published package contents", () => {
  it("ships the source roots used by the package", () => {
    expect(pkg.files).toEqual(expect.arrayContaining(PUBLISHED_SOURCE_ROOTS));
  });

  it("keeps relative imports inside published directories", () => {
    const problems: string[] = [];

    for (const root of PUBLISHED_SOURCE_ROOTS) {
      const files = walk(join(PKG_DIR, root)).filter(isSourceFile);

      for (const file of files) {
        const source = readFileSync(file, "utf-8");

        for (const spec of importSpecifiers(source)) {
          const resolved = resolveImport(file, spec);

          if (!resolved) {
            problems.push(
              `${relative(PKG_DIR, file)} imports "${spec}", which does not resolve inside the package`,
            );
            continue;
          }

          if (!isPublishedPath(resolved)) {
            problems.push(
              `${relative(PKG_DIR, file)} imports "${spec}", which resolves outside published directories (${relative(PKG_DIR, resolved)})`,
            );
          }
        }
      }
    }

    expect(problems).toEqual([]);
  });
});
