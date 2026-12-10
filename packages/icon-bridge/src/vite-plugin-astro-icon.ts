import { join, normalize, parse } from "node:path";
import { iconToSVG } from "@iconify/utils";
import type { Plugin } from "vite";
import type {
  IconBridgeOptions,
  IconSpriteRuntime,
} from "../typings/integration.js";
import {
  createImportSymbolMetadata,
  generateSprite,
  isPathUnderAnyRoot,
  loadCollections,
  processSvgFile,
  resolveIconConfig,
  rewriteInternalIds,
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

  let loaded: LoadedIconCollections | undefined;
  let spriteState:
    { sprite: IconSprite; runtime: IconSpriteRuntime } | undefined;

  function spriteSymbols(
    sprite: IconSprite,
    includeBody = false,
  ): NonNullable<IconSpriteRuntime["symbols"]> {
    return Object.fromEntries(
      sprite.symbols.map((symbol) => [
        symbol.name,
        includeBody
          ? { id: symbol.id, viewBox: symbol.viewBox, body: symbol.body }
          : { id: symbol.id, viewBox: symbol.viewBox },
      ]),
    );
  }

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
  ): { sprite: IconSprite; runtime: IconSpriteRuntime } | undefined {
    const mode = config.sprite.mode;
    if (mode === "dynamic") return undefined;

    if (!spriteState) {
      const sprite = generateSprite(current.collections, config.symbolId, {
        logger: coreLogger,
      });

      spriteState = {
        sprite,
        runtime: {
          mode,
          symbols: spriteSymbols(sprite, mode === "embedded"),
        },
      };
    }
    return spriteState;
  }

  function getSpriteRuntime(current: LoadedIconCollections): IconSpriteRuntime {
    return getSpriteState(current)?.runtime ?? { mode: "dynamic" };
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
          const metadata = createImportSymbolMetadata(icon, config.symbolId);
          const renderData = iconToSVG(icon);
          return `export default ${JSON.stringify({
            ...icon,
            ...metadata,
            symbolBody: rewriteInternalIds(renderData.body, metadata.symbolId),
            symbolViewBox: String(
              (renderData.attributes as Record<string, unknown>).viewBox ?? "",
            ),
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
          const sprite = getSpriteRuntime(current);
          return serializeVirtualModule(
            config.sprite.mode === "dynamic" ? current.collections : {},
            {
              dataAttr: config.dataAttr,
              symbolId: config.symbolId,
              sprite,
            },
          );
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

    transformIndexHtml: {
      order: "post",
      async handler(html) {
        if (config.sprite.mode !== "inline") {
          return;
        }
        if (html.includes('id="icon-sprite"')) return;

        const current = await loadIconCollections();
        const state = getSpriteState(current);
        if (!state) return;

        return html.replace(/<\/body>/i, `${state.sprite.inline}</body>`);
      },
    },

    configureServer(server) {
      const { watcher, moduleGraph } = server;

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
