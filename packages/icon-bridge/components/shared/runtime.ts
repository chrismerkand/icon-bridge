import type { IconBridgeCollectionMap, IconBridgeConfig, IconRuntime, IconVariantMap } from '../../typings/integration';

import { resolveSymbolIdConfig } from './ids';

export type { IconBridgeConfig, IconRuntime };

export const DEFAULT_DATA_ATTR = 'data-icon';

export function emptyRuntime(): IconRuntime {
	return {
		collections: {},
		config: {
			dataAttr: DEFAULT_DATA_ATTR,
			symbolId: resolveSymbolIdConfig(),
			sprite: { mode: 'dynamic' },
			variants: {},
		},
	};
}

function mergeVariants(
	defaults: IconVariantMap | undefined,
	override: IconVariantMap | undefined,
): IconVariantMap | undefined {
	if (!defaults && !override) return undefined;
	const merged: IconVariantMap = {};
	for (const [variant, mapping] of Object.entries(defaults ?? {})) {
		merged[variant] = { ...mapping };
	}
	for (const [variant, mapping] of Object.entries(override ?? {})) {
		merged[variant] = { ...(merged[variant] ?? {}), ...mapping };
	}
	return merged;
}

/**
 * Merge a provider runtime on top of a library/app default.
 * Collections are merged per prefix so an app can add arbitrary icons
 * without losing the defaults supplied by a component library.
 */
export function mergeRuntimes(defaults: IconRuntime, override: IconRuntime | undefined): IconRuntime {
	if (!override) return defaults;

	const collections: IconBridgeCollectionMap = { ...defaults.collections };

	for (const [prefix, collection] of Object.entries(override.collections)) {
		const existing = collections[prefix];
		if (!existing) {
			collections[prefix] = collection;
			continue;
		}

		collections[prefix] = {
			...existing,
			...collection,
			icons: {
				...(existing.icons ?? {}),
				...(collection.icons ?? {}),
			},
			aliases: {
				...(existing.aliases ?? {}),
				...(collection.aliases ?? {}),
			},
		};
	}

	const variants = mergeVariants(defaults.config.variants, override.config.variants);
	const config: IconBridgeConfig = {
		...defaults.config,
		...override.config,
		symbolId: {
			...defaults.config.symbolId,
			...(override.config.symbolId ?? {}),
		},
		sprite: {
			...defaults.config.sprite,
			...(override.config.sprite ?? {}),
		},
		...(variants ? { variants } : {}),
	};

	return { collections, config };
}
