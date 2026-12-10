import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as ts from "typescript";

const PACKAGE_DIR = fileURLToPath(new URL("../../", import.meta.url));
const CORE_DIR = join(PACKAGE_DIR, "src", "core");
const TYPINGS_DIR = join(PACKAGE_DIR, "typings");

const SOURCE_EXTENSIONS = [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"];

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

function importSpecifiers(source: string, fileName: string): string[] {
  const sourceFile = ts.createSourceFile(
    fileName,
    source,
    ts.ScriptTarget.ESNext,
    true,
    fileName.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const specs = new Set<string>();

  function visit(node: ts.Node): void {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      const moduleSpecifier = node.moduleSpecifier;
      if (moduleSpecifier && ts.isStringLiteral(moduleSpecifier)) {
        specs.add(moduleSpecifier.text);
      }
    } else if (
      ts.isImportEqualsDeclaration(node) &&
      ts.isExternalModuleReference(node.moduleReference) &&
      node.moduleReference.expression &&
      ts.isStringLiteral(node.moduleReference.expression)
    ) {
      specs.add(node.moduleReference.expression.text);
    } else if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments.length > 0 &&
      ts.isStringLiteral(node.arguments[0]!)
    ) {
      specs.add(node.arguments[0]!.text);
    }

    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
  return [...specs];
}

function resolveRelativeImport(
  fromFile: string,
  specifier: string,
): string | undefined {
  const base = resolve(dirname(fromFile), specifier);
  const candidates = [base];

  if (base.endsWith(".js")) {
    const withoutExtension = base.slice(0, -3);
    candidates.push(
      `${withoutExtension}.ts`,
      `${withoutExtension}.tsx`,
      `${withoutExtension}.d.ts`,
    );
  }

  for (const extension of SOURCE_EXTENSIONS) {
    candidates.push(`${base}${extension}`);
  }
  candidates.push(`${base}.d.ts`);
  for (const extension of SOURCE_EXTENSIONS) {
    candidates.push(join(base, `index${extension}`));
  }
  candidates.push(join(base, "index.d.ts"));

  return candidates.find(
    (candidate) => existsSync(candidate) && statSync(candidate).isFile(),
  );
}

function isInside(target: string, dir: string): boolean {
  const rel = relative(dir, target);
  return rel === "" || (!rel.startsWith("..") && !rel.startsWith("/"));
}

function assertCoreBoundary(file: string, source: string) {
  for (const specifier of importSpecifiers(source, file)) {
    if (specifier.startsWith(".")) {
      const resolved = resolveRelativeImport(file, specifier);
      const label = `${relative(PACKAGE_DIR, file)} -> ${specifier}`;

      expect(resolved, `${label} must resolve`).toBeDefined();
      expect(
        isInside(resolved!, CORE_DIR) || isInside(resolved!, TYPINGS_DIR),
        `${label} must stay inside src/core or typings`,
      ).toBe(true);
      continue;
    }

    const allowed =
      specifier.startsWith("node:") ||
      specifier === "@iconify/tools" ||
      specifier === "@iconify/types" ||
      specifier === "@iconify/utils" ||
      specifier.startsWith("@iconify/utils/");

    expect(
      allowed,
      `${relative(PACKAGE_DIR, file)} must not import "${specifier}"`,
    ).toBe(true);
  }

  expect(
    source.includes('types="vite/client"'),
    `${relative(PACKAGE_DIR, file)} must not reference Vite client types`,
  ).toBe(false);
}

describe("bundler-independent core boundary", () => {
  it("keeps every src/core import inside the core or shared typings", () => {
    for (const file of walk(CORE_DIR).filter((entry) =>
      SOURCE_EXTENSIONS.some((extension) => entry.endsWith(extension)),
    )) {
      assertCoreBoundary(file, readFileSync(file, "utf-8"));
    }
  });

  it("keeps the runtime renderer free of bundler imports", () => {
    const files = [
      join(PACKAGE_DIR, "components", "shared", "render.ts"),
      join(PACKAGE_DIR, "components", "shared", "sprite-registry.ts"),
    ];

    for (const file of files) {
      const source = readFileSync(file, "utf-8");
      expect(source).not.toContain('from "vite"');
      expect(source).not.toContain('from "astro"');
      expect(source).not.toContain('from "@astrojs/');
      expect(source).not.toContain('types="vite/client"');

      for (const specifier of importSpecifiers(source, file)) {
        if (specifier.startsWith(".")) {
          const resolved = resolveRelativeImport(file, specifier);
          expect(resolved).toBeDefined();
          expect(
            isInside(resolved!, join(PACKAGE_DIR, "components", "shared")) ||
              isInside(resolved!, TYPINGS_DIR),
          ).toBe(true);
        } else {
          expect(specifier === "@iconify/utils").toBe(true);
        }
      }
    }
  });

  it("makes the Node API consume core instead of the Vite plugin", () => {
    const source = readFileSync(join(PACKAGE_DIR, "src", "node.ts"), "utf-8");

    expect(source).not.toContain("vite-plugin-astro-icon");
    expect(source).not.toContain('from "vite"');
    expect(source).not.toContain('from "astro"');
    expect(source).toContain('from "./core/index.js"');
  });
});
