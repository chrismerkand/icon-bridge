import type { IconifyJSON, SVGOOptions } from "./iconify.js";

export type IconSymbolFormat = "name" | "hash" | "name-hash";

export interface IconSymbolIdOptions {
  /**
   * Prefix for generated symbol IDs.
   * @default "icon"
   */
  prefix?: string;
  /**
   * Optional namespace segment, useful when multiple apps share one document.
   * @default ""
   */
  namespace?: string;
  /**
   * How named icons generate their symbol IDs.
   *
   * - `name`: readable and stable across content changes.
   * - `hash`: content-addressed and deduplication-friendly.
   * - `name-hash`: readable plus content-addressed.
   *
   * `?icon` imports always use content hashes.
   * @default "name"
   */
  format?: IconSymbolFormat;
  /**
   * Number of hex characters kept from content hashes. Uses a 64-bit FNV-1a
   * hash, so 16 is the maximum.
   * @default 12
   */
  hashLength?: number;
}

export interface IconSymbolIdConfig {
  prefix: string;
  namespace: string;
  format: IconSymbolFormat;
  hashLength: number;
}

export type IconSelectionMode = "listed" | "all";

export type IconSpriteMode = "inline" | "external";

export interface IconSpriteOptions {
  /**
   * Inline sprites stay in the document. External sprites are emitted as a
   * separate SVG asset and referenced by URL. `external` is opt-in because
   * external `<use>` has styling and browser compatibility limitations.
   * @default "inline"
   */
  mode?: IconSpriteMode;
  /**
   * Base filename for an external sprite. A content hash and `.svg` extension
   * are appended automatically.
   * @default "icons"
   */
  fileName?: string;
  /**
   * Optional URL base override. Defaults to the Vite/Astro `base`.
   */
  basePath?: string;
}

export interface IconSpriteBuildConfig {
  mode: IconSpriteMode;
  fileName: string;
  basePath?: string;
}

/** Sprite descriptor serialized into the framework runtime. */
export interface IconSpriteRuntime {
  mode: IconSpriteMode;
  url?: string;
  /** Symbol IDs known to exist in the external sprite. */
  ids?: readonly string[];
}

export type IconSource =
  | string
  | {
      /** Directory containing SVG files. */
      dir: string;
      /**
       * Optional Iconify-style prefix. Omit, or use `local`, to merge into the
       * default local set.
       */
      prefix?: string;
    };

export type IconBridgeOptions = {
  /**
   * Icon names to include. Bare names map to the `local` set; prefixed names
   * select an icon set. Use `prefix:*` to include a whole set.
   *
   * For local SVGs without a shared directory, prefer importing with the
   * `?icon` query and `<Icon icon={…} />`.
   *
   * @example ["lucide:home", "local:logo", "brand:*"]
   */
  include?: string[];
  /**
   * Icon sources. Strings merge into the default **`local`** set. Objects with
   * a prefix create named sets.
   *
   * @default ["src/icons"]
   */
  sources?: IconSource | IconSource[];
  /**
   * @default { plugins: ['preset-default'] }
   */
  svgoOptions?: SVGOOptions;
  /**
   * Attribute used to expose icon metadata on rendered SVGs.
   * Set to false to disable.
   * @default "data-icon"
   */
  dataAttr?: string | false;
  /**
   * Control generated symbol IDs. Defaults preserve the existing
   * `icon:<set>:<name>` and `icon:import:<hash>` formats.
   */
  symbolId?: IconSymbolIdOptions;
  /**
   * Choose inline or external sprite output.
   */
  sprite?: IconSpriteOptions;
  /**
   * How `include` is applied. `"listed"` keeps only the names in `include`;
   * `"all"` loads every configured icon and ignores `include`.
   *
   * Defaults to `"listed"` for the Astro and Vite integrations and `"all"` for
   * `icon-bridge/core` and `icon-bridge/node`.
   * @default "listed"
   */
  selection?: IconSelectionMode;
};

/** Serialized into `virtual:icon-bridge` and consumed by framework adapters. */
export type IconBridgeConfig = {
  dataAttr: string | false;
  symbolId: IconSymbolIdConfig;
  sprite: IconSpriteRuntime;
};

export type IconCollection = IconifyJSON;
export type IconBridgeCollectionMap = Record<string, IconCollection>;

/** Collections and config supplied by Astro, a Vite plugin, or a provider. */
export interface IconRuntime {
  collections: IconBridgeCollectionMap;
  config: IconBridgeConfig;
}
