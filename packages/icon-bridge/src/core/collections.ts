import type { IconBridgeCollectionMap } from '../../typings/integration.js';
import type { ResolvedIconConfig } from './config.js';
import type { IconBridgeLogger } from './logger.js';

import { closestName } from './diagnostics.js';
import { directoryExists } from './fs.js';
import { collectionsHash } from './hash.js';
import loadIconifyCollections from './loaders/loadIconifyCollections.js';
import { loadLocalCollectionFromDir, loadMergedLocalSources } from './loaders/loadLocalCollection.js';
import { createSelection, filterCollections, normalizeIconName, type IconSelection } from './selection.js';

export interface LoadedIconCollections {
	collections: IconBridgeCollectionMap;
	/** Prefixes for filesystem-backed sets. */
	localIconSets: string[];
	/** Stable signature used for logging and generated-file comparisons. */
	signature: string;
}

const defaultLogger: IconBridgeLogger = {
	info: (message) => console.info(message),
	warn: (message) => console.warn(message),
	error: (message) => console.error(message),
};

function hasLoadedIcon(collections: IconBridgeCollectionMap, name: string): boolean {
	const normalized = normalizeIconName(name);
	if (!normalized) return false;
	const collection = collections[normalized.prefix];
	return Boolean(collection?.icons?.[normalized.name] || collection?.aliases?.[normalized.name]);
}

function validateVariantTargets(collections: IconBridgeCollectionMap, variants: ResolvedIconConfig['variants']): void {
	for (const [variant, mapping] of Object.entries(variants)) {
		for (const [base, target] of Object.entries(mapping)) {
			if (!hasLoadedIcon(collections, base)) continue;
			if (hasLoadedIcon(collections, target)) continue;
			const normalized = normalizeIconName(target);
			const prefix = normalized?.prefix ?? target;
			throw new Error(
				`[icon-bridge] Variant "${variant}" for "${base}" targets "${target}", which was not loaded. Install the icon set or add a local source for prefix "${prefix}".`,
			);
		}
	}
}

function countIcons(collections: IconBridgeCollectionMap): number {
	return Object.values(collections).reduce(
		(total, collection) => total + Object.keys(collection.icons ?? {}).length,
		0,
	);
}

/**
 * Load every configured icon collection. This is bundler-independent: it only
 * reads the filesystem, installed Iconify packages, and SVGO configuration.
 */
function effectiveInclude(config: ResolvedIconConfig, selection: IconSelection | undefined): Record<string, string[]> {
	if (!selection?.treeShake) return {};

	// Filesystem-backed sets (`local` and named dirs) are loaded separately, so
	// only Iconify prefixes are forwarded to the package loader.
	const isFilesystemPrefix = (prefix: string) => prefix === 'local' || config.namedDirs[prefix] !== undefined;

	const include: Record<string, string[]> = {};

	for (const prefix of selection.wildcards) {
		if (isFilesystemPrefix(prefix)) continue;
		include[prefix] = ['*'];
	}

	for (const qualified of selection.names) {
		const colon = qualified.indexOf(':');
		if (colon <= 0) continue;
		const prefix = qualified.slice(0, colon);
		if (isFilesystemPrefix(prefix)) continue;
		if (include[prefix]?.includes('*')) continue;
		const name = qualified.slice(colon + 1);
		include[prefix] = include[prefix] ? [...include[prefix], name] : [name];
	}

	return include;
}

export async function loadCollections(
	config: ResolvedIconConfig,
	logger: IconBridgeLogger = defaultLogger,
	selection?: IconSelection,
): Promise<LoadedIconCollections> {
	const onWarn = (message: string) => logger.warn(message);
	const resolvedSelection =
		selection ??
		createSelection({
			treeShake: config.selection === 'listed',
			names: config.include,
		});
	const treeShake = resolvedSelection.treeShake;
	const collections = await loadIconifyCollections({
		root: config.root,
		include: effectiveInclude(config, resolvedSelection),
		autoIncludeInstalled: !treeShake,
		logger,
	});

	for (const prefix of Object.keys(config.namedDirs)) {
		if (collections[prefix]) {
			throw new Error(
				`[icon-bridge] Icon set prefix "${prefix}" conflicts with an installed @iconify-json collection. Rename the sources prefix or adjust dependencies/include.`,
			);
		}
	}

	// Skip icon directories that don't exist instead of crashing the build.
	// A missing *default* src/icons is silent (common pure-Iconify setup);
	// a missing *explicitly configured* path is warned about.
	const existingLocalRoots: string[] = [];
	for (const dir of config.localRoots) {
		if (await directoryExists(dir)) {
			existingLocalRoots.push(dir);
		} else if (!config.localIsDefault) {
			onWarn(`[icon-bridge] Local icon directory not found: "${dir}" — skipping.`);
		}
	}

	if (existingLocalRoots.length > 0) {
		collections.local = await loadMergedLocalSources(existingLocalRoots, config.svgoOptions, onWarn);
	}

	for (const [prefix, absPath] of Object.entries(config.namedDirs)) {
		if (!(await directoryExists(absPath))) {
			onWarn(`[icon-bridge] Icon directory for "${prefix}" not found: "${absPath}" — skipping.`);
			continue;
		}
		collections[prefix] = await loadLocalCollectionFromDir(absPath, prefix, config.svgoOptions, onWarn);
	}

	const finalCollections = treeShake ? filterCollections(collections, resolvedSelection) : collections;
	validateVariantTargets(finalCollections, config.variants);

	const wantsLocal =
		resolvedSelection.wildcards.has('local') || [...resolvedSelection.names].some((name) => name.startsWith('local:'));
	if (treeShake && wantsLocal && !collections.local) {
		logger.warn(
			'[icon-bridge] Selected local icons require a local icon source, but no local icons were loaded. Add a local directory to `sources` or remove them from `include`.',
		);
	}

	const includeCount = resolvedSelection.names.size + resolvedSelection.wildcards.size;
	const selectedCount = countIcons(finalCollections);

	if (treeShake) {
		logger.info(`[icon-bridge] selection: listed · include: ${includeCount} · selected: ${selectedCount}`);
		if (includeCount === 0) {
			logger.warn(
				'[icon-bridge] selection is "listed" but include is empty. No icons will be available. Add icons to include or set selection to "all".',
			);
		}
		if (includeCount > 0 && selectedCount === 0) {
			logger.warn('[icon-bridge] No icons matched the include list.');
		}

		for (const qualified of resolvedSelection.names) {
			const colon = qualified.indexOf(':');
			if (colon <= 0) continue;
			const prefix = qualified.slice(0, colon);
			const name = qualified.slice(colon + 1);
			if (prefix !== 'local' && config.namedDirs[prefix] === undefined) {
				// The Iconify loader reports missing pack/icon names with suggestions.
				continue;
			}
			const collection = collections[prefix];
			if (!collection) continue;
			if (!collection.icons?.[name] && !collection.aliases?.[name]) {
				const available = [...Object.keys(collection.icons ?? {}), ...Object.keys(collection.aliases ?? {})];
				const suggestion = closestName(available, name);
				logger.warn(
					`[icon-bridge] Selected icon "${qualified}" was not found in set "${prefix}".${suggestion ? ` Did you mean "${prefix}:${suggestion}"?` : ''}`,
				);
			}
		}
	} else {
		logger.info(`[icon-bridge] selection: all · loaded: ${selectedCount}`);
	}

	if (selectedCount > 0) {
		const bySet = Object.entries(finalCollections)
			.map(([prefix, collection]) => `${prefix} (${Object.keys(collection.icons ?? {}).length})`)
			.join(', ');
		logger.info(`[icon-bridge] loaded: ${bySet}`);
	}

	const localIconSets = [
		...(finalCollections.local ? ['local'] : []),
		...Object.keys(config.namedDirs).filter((prefix) => finalCollections[prefix] !== undefined),
	];

	return {
		collections: finalCollections,
		localIconSets,
		signature: collectionsHash(Object.values(finalCollections)),
	};
}
