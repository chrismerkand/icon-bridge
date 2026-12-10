import { join, normalize, parse } from "node:path";
import type { Plugin } from "vite";
import type {
  IconBridgeCollectionMap,
  IconBridgeOptions,
  IconSpriteRuntime,
} from "../typings/integration.js";
import {
  createImportSymbolMetadata,
  createSpriteFileName,
  generateSprite,
  isPathUnderAnyRoot,
  joinBasePath,
  loadCollections,
  processSvgFile,
  resolveIconConfig,
  type IconBridgeLogger,
  type IconSprite,
  type LoadedIconCollections,
} from "./core/index.js";
import {
  hasIconQuery,
  ICON_IMPORT_PREFIX,
  iconImportFilePath,
  iconImportVirtualId,
  stripQuery,
} from "./plugin/query.js";
import { generateIconTypeDefinitions } from "./plugin/typegen.js";
import {
  DEFAULT_VIRTUAL_MODULE_ID,
  serializeVirtualModule,
} from "./plugin/virtual.js";

export interface PluginContext {
  root: URL;
  logger: IconBridgeLogger;
  /** Output path for generated icon-name types, relative to the project root. */
  typesFile?: string;
  /** Virtual module ID shared by the Astro and pure Vite adapters. */
  virtualModuleId?: string;
  /** Framework/Vite base path used for external sprite URLs. */
  base?: string;
}

/**
 * Vite adapter for the bundler-independent icon compiler.
 *
 * All filesystem discovery, SVG compilation, logging state, and virtual module
 * serialization lives in `src/core` and `src/plugin`. This file only maps Vite
 * hooks to those operations.
 */
export function createPlugin(
  opts: IconBridgeOptions,
  ctx: PluginContext,
): Plugin {
  const config = resolveIconConfig(opts, {
    root: ctx.root,
    defaultSelectionMode: "listed",
  });
  const stripPrefix = (message: string) =>
    message.replace(/^\[icon-bridge\]\s*/, "");
  const coreLogger: IconBridgeLogger = {
    info: (message) => ctx.logger.info(stripPrefix(message)),
    warn: (message) => ctx.logger.warn(stripPrefix(message)),
    error: (message) => ctx.logger.error(stripPrefix(message)),
  };

  const virtualModuleId = ctx.virtualModuleId ?? DEFAULT_VIRTUAL_MODULE_ID;
  const typesFile = ctx.typesFile ?? ".icon-bridge/icon.d.ts";
  const resolvedVirtualModuleId = "\0" + virtualModuleId;
  const base = ctx.base ?? "/";

  let loaded: LoadedIconCollections | undefined;
  let spriteState:
    | { sprite: IconSprite; fileName: string; runtime: IconSpriteRuntime }
    | undefined;
  const emittedSprites = new Set<string>();

  async function loadIconCollections(): Promise<LoadedIconCollections> {
    if (loaded) return loaded;

    spriteState = undefined;
    loaded = await loadCollections(config, coreLogger);

    await generateIconTypeDefinitions(
      Object.values(loaded.collections),
      config.root,
      "local",
      virtualModuleId,
      typesFile,
    );

    return loaded;
  }

  function getSpriteState(
    current: LoadedIconCollections,
  ):
    | { sprite: IconSprite; fileName: string; runtime: IconSpriteRuntime }
    | undefined {
    if (config.sprite.mode !== "external") return undefined;
    if (!spriteState) {
      const sprite = generateSprite(current.collections, config.symbolId, {
        logger: coreLogger,
      });
      const fileName = createSpriteFileName(sprite, config.sprite.fileName);
      const basePath = config.sprite.basePath ?? base;
      spriteState = {
        sprite,
        fileName,
        runtime: {
          mode: "external",
          url: joinBasePath(basePath, fileName),
          ids: sprite.symbols.map((symbol) => symbol.id),
        },
      };
    }
    return spriteState;
  }

  function getSpriteRuntime(current: LoadedIconCollections): IconSpriteRuntime {
    return getSpriteState(current)?.runtime ?? { mode: "inline" };
  }

  return {
    name: "icon-bridge",
    enforce: "pre",
    async resolveId(id, importer) {
      if (id === virtualModuleId) {
        return resolvedVirtualModuleId;
      }
      if (id.startsWith(ICON_IMPORT_PREFIX)) {
        return id;
      }
      if (!hasIconQuery(id)) return;
      const clean = stripQuery(id);
      if (!clean.endsWith(".svg")) return;

      // Let Vite resolve aliases, tsconfig paths, etc.
      const resolved = await this.resolve(clean, importer, {
        skipSelf: true,
      });
      if (!resolved) {
        return;
      }
      return iconImportVirtualId(normalize(resolved.id));
    },

    async load(id) {
      if (id.startsWith(ICON_IMPORT_PREFIX)) {
        const filePath = iconImportFilePath(id);
        if (!filePath) return;
        this.addWatchFile(filePath);
        try {
          const icon = await processSvgFile(
            filePath,
            config.svgoOptions,
            (message) => coreLogger.warn(message),
          );
          return `export default ${JSON.stringify({
            ...icon,
            ...createImportSymbolMetadata(icon, config.symbolId),
          })}`;
        } catch (ex) {
          coreLogger.error(
            `[icon-bridge] Failed to load ${filePath}: ${ex instanceof Error ? ex.message : String(ex)}`,
          );
          throw ex;
        }
      }

      if (id === resolvedVirtualModuleId) {
        try {
          const current = await loadIconCollections();
          return serializeVirtualModule(current.collections, {
            dataAttr: config.dataAttr,
            symbolId: config.symbolId,
            sprite: getSpriteRuntime(current),
          });
        } catch (ex) {
          const message = ex instanceof Error ? ex.message : String(ex);
          coreLogger.error(
            `[icon-bridge] Failed to load icon collections: ${message}`,
          );
          throw new Error(
            `[icon-bridge] Build aborted: could not load icon collections. ${message}`,
          );
        }
      }
    },

    async generateBundle() {
      if (config.sprite.mode !== "external") return;
      const current = await loadIconCollections();
      const state = getSpriteState(current);
      if (!state) return;
      const environment =
        (this as { environment?: { name?: string } }).environment?.name ??
        "unknown";
      const key = `${environment}:${state.fileName}`;
      if (emittedSprites.has(key)) return;
      this.emitFile({
        type: "asset",
        fileName: state.fileName,
        source: state.sprite.external,
      });
      emittedSprites.add(key);
    },

    configureServer(server) {
      const { watcher, moduleGraph } = server;

      if (config.sprite.mode === "external") {
        server.middlewares.use(async (req, res, next) => {
          try {
            const current = await loadIconCollections();
            const state = getSpriteState(current);
            if (!state?.runtime.url) return next();
            const pathname = new URL(req.url ?? "/", "http://localhost")
              .pathname;
            const spritePath = new URL(state.runtime.url, "http://localhost")
              .pathname;
            if (pathname !== spritePath) return next();
            res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
            res.setHeader("Cache-Control", "no-cache");
            if (req.method === "HEAD") {
              res.end();
            } else {
              res.end(state.sprite.external);
            }
          } catch (ex) {
            next(ex instanceof Error ? ex : new Error(String(ex)));
          }
        });
      }

      for (const root of config.watchRoots) {
        watcher.add(join(root, "**", "*.svg"));
      }
      watcher.on("all", async (_, filepath: string) => {
        const parsedPath = parse(filepath);
        const isSvgFileInSourceDir =
          isPathUnderAnyRoot(filepath, config.watchRoots) &&
          parsedPath.ext === ".svg";
        const isAstroConfig = parsedPath.name === "astro.config";
        if (!isSvgFileInSourceDir && !isAstroConfig) return;

        try {
          ctx.logger.info("Local icons changed, reloading");
          loaded = undefined;
          spriteState = undefined;
          emittedSprites.clear();
          await loadIconCollections();
          moduleGraph.invalidateAll();
          server.ws.send({ type: "full-reload" });
        } catch (ex) {
          coreLogger.error(
            `[icon-bridge] Failed to reload icon collections: ${ex instanceof Error ? ex.message : String(ex)}`,
          );
        }
      });
    },
  };
}
