import { writeFile } from "node:fs/promises";
import type { IconBridgeOptions, IconRuntime } from "../typings/integration.js";
import {
  createRuntime,
  generateSprite,
  loadCollections,
  renderSprite,
  resolveIconConfig,
  type IconBridgeLogger,
  type IconSprite,
  type SpriteMarkupMode,
} from "./core/index.js";

export interface LoadIconRuntimeOptions extends IconBridgeOptions {
  /** Project root. Defaults to `process.cwd()`. */
  root?: URL | string;
}

export interface LoadIconSpriteOptions extends LoadIconRuntimeOptions {
  /** Root SVG id used for inline output. Defaults to "icon-sprite". */
  spriteId?: string;
}

export interface WriteIconSpriteOptions extends LoadIconSpriteOptions {
  /** Markup to write. Defaults to the external sprite. */
  mode?: SpriteMarkupMode;
}

const logger: IconBridgeLogger = {
  info: (message) => console.info(message),
  warn: (message) => console.warn(message),
  error: (message) => console.error(message),
};

/**
 * Build a static runtime for framework libraries and build scripts.
 * This uses the same core loader as the Astro integration and Vite plugin,
 * without requiring either bundler.
 */
export async function loadIconRuntime(
  options: LoadIconRuntimeOptions = {},
): Promise<IconRuntime> {
  const config = resolveIconConfig(options, {
    root: options.root ?? process.cwd(),
    defaultSelectionMode: "all",
  });
  const loaded = await loadCollections(config, logger);
  const mode = config.sprite.mode;
  if (mode === "dynamic") {
    return createRuntime(loaded, config, { mode });
  }

  const sprite = generateSprite(loaded.collections, config.symbolId, {
    logger,
  });
  const symbols = Object.fromEntries(
    sprite.symbols.map((symbol) => [
      symbol.name,
      {
        id: symbol.id,
        viewBox: symbol.viewBox,
        ...(mode === "embedded" ? { body: symbol.body } : {}),
      },
    ]),
  );

  return {
    collections: {},
    config: {
      dataAttr: config.dataAttr,
      symbolId: config.symbolId,
      sprite: { mode, symbols },
    },
  };
}

/** Write a static runtime module for a component library build. */
export async function writeIconRuntime(
  outFile: string,
  options: LoadIconRuntimeOptions = {},
): Promise<IconRuntime> {
  const runtime = await loadIconRuntime(options);
  await writeFile(
    outFile,
    `import type { IconRuntime } from "icon-bridge/runtime";\n\nexport const runtime: IconRuntime = ${JSON.stringify(runtime, null, 2)};\n`,
    "utf8",
  );
  return runtime;
}

/** Build a deterministic inline/external sprite for the configured icons. */
export async function loadIconSprite(
  options: LoadIconSpriteOptions = {},
): Promise<IconSprite> {
  const config = resolveIconConfig(options, {
    root: options.root ?? process.cwd(),
    defaultSelectionMode: "all",
  });
  const loaded = await loadCollections(config, logger);
  return generateSprite(loaded.collections, config.symbolId, {
    spriteId: options.spriteId,
    logger,
  });
}

/** Build a sprite and return the selected markup. */
export async function renderIconSprite(
  options: LoadIconSpriteOptions = {},
  mode: SpriteMarkupMode = "inline",
): Promise<string> {
  return renderSprite(await loadIconSprite(options), mode);
}

/** Write an inline or external sprite file. */
export async function writeIconSprite(
  outFile: string,
  options: WriteIconSpriteOptions = {},
): Promise<IconSprite> {
  const sprite = await loadIconSprite(options);
  await writeFile(
    outFile,
    renderSprite(sprite, options.mode ?? "external"),
    "utf8",
  );
  return sprite;
}
