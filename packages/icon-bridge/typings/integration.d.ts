import type { IconifyJSON, SVGOOptions } from './iconify.js';

export type IconSymbolFormat = 'name' | 'hash' | 'name-hash';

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

export type IconSelectionMode = 'listed' | 'all';

/**
 * How icons reach the browser.
 *
 * - `dynamic` keeps icon data in the client runtime and registers symbols.
 * - `inline` generates the sprite at build time and injects it into the Vite
 *   HTML document.
 * - `embedded` keeps precompiled symbol bodies in the client runtime so library
 *   builds can register them without an HTML document or external asset.
 */
export type IconSpriteMode = 'dynamic' | 'inline' | 'embedded';

export interface IconSpriteOptions {
	/**
	 * Choose how icons reach the browser. `dynamic` is the default runtime mode;
	 * `inline` is for Vite apps with an HTML document; `embedded` is for component
	 * libraries and other builds without an HTML entry.
	 * @default "dynamic"
	 */
	mode?: IconSpriteMode;
}

export interface IconSpriteBuildConfig {
	mode: IconSpriteMode;
}

/** Compact symbol metadata shipped in static sprite mode. */
export interface IconSpriteRuntimeSymbol {
	id: string;
	viewBox: string;
	/** Symbol body. Present only in embedded sprite mode. */
	body?: string;
}

/** Sprite descriptor serialized into the framework runtime. */
export interface IconSpriteRuntime {
	mode: IconSpriteMode;
	/** Name-to-symbol metadata used by inline and embedded sprite modes. */
	symbols?: Record<string, IconSpriteRuntimeSymbol>;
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

/**
 * Map of icon variants. Outer keys are variant names (for example `fill`);
 * inner maps resolve a base icon name to another icon name.
 *
 * @example
 * { fill: { "lucide:star": "lucide-extended:star-filled" } }
 */
export type IconVariantMap = Record<string, Record<string, string>>;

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
	/** Choose how icons reach the browser. */
	sprite?: IconSpriteOptions;
	/**
	 * Named icon variants. Each variant maps a base icon name to a target icon
	 * name, for example `{ fill: { "lucide:star": "lucide-extended:star-filled" } }`.
	 * Targets are automatically included when their base icon is selected.
	 */
	variants?: IconVariantMap;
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
	variants?: IconVariantMap;
};

export type IconCollection = IconifyJSON;
export type IconBridgeCollectionMap = Record<string, IconCollection>;

/** Collections and config supplied by Astro, a Vite plugin, or a provider. */
export interface IconRuntime {
	collections: IconBridgeCollectionMap;
	config: IconBridgeConfig;
}
