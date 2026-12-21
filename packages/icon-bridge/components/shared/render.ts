import { getIconData, iconToSVG } from '@iconify/utils';

import type { IconImport } from '../../typings/icon-import';
import type { IconRuntime } from './runtime';

import {
	createImportSymbolId,
	createNamedSymbolId,
	hashIconData,
	resolveSymbolIdConfig,
	rewriteInternalIds,
	truncateHash,
} from './ids';
import { emptyRuntime } from './runtime';

/** Icon data from `import icon from "./file.svg?icon"`. */
export type { IconImport };

export interface ResolveIconInput {
	name?: string;
	variant?: string;
	icon?: IconImport;
	size?: number | string;
	width?: number | string;
	height?: number | string;
	title?: string;
	desc?: string;
}

export interface ResolvedIcon {
	attrs: Record<string, string>;
	inner: string;
	symbolId: string;
	symbolBody: string;
	symbolViewBox: string;
	/** True when the icon is provided by a prebuilt sprite. */
	staticSprite: boolean;
	/** True when baked symbol bodies must be registered on the client. */
	embedded: boolean;
	/** `#id` reference for the generated symbol. */
	href: string;
	dataAttr?: {
		name: string;
		value: string;
	};
}

export function escapeHtml(value: string): string {
	return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function editDistance(a: string, b: string): number {
	if (a === b) return 0;
	const rows = a.length + 1;
	const cols = b.length + 1;
	let previous = new Array<number>(cols);
	let current = new Array<number>(cols);
	for (let j = 0; j < cols; j++) previous[j] = j;
	for (let i = 1; i < rows; i++) {
		current[0] = i;
		for (let j = 1; j < cols; j++) {
			const cost = a[i - 1] === b[j - 1] ? 0 : 1;
			current[j] = Math.min(previous[j]! + 1, current[j - 1]! + 1, previous[j - 1]! + cost);
		}
		[previous, current] = [current, previous];
	}
	return previous[cols - 1]!;
}

function closestName(candidates: Iterable<string>, target: string): string | undefined {
	const maxDistance = target.length <= 4 ? 1 : 2;
	const normalizedTarget = target.toLowerCase();
	let best: string | undefined;
	let bestDistance = maxDistance + 1;
	for (const candidate of candidates) {
		const distance = editDistance(candidate.toLowerCase(), normalizedTarget);
		if (distance < bestDistance) {
			best = candidate;
			bestDistance = distance;
		}
	}
	return bestDistance <= maxDistance ? best : undefined;
}

function createDataAttr(runtime: IconRuntime, name: string): ResolvedIcon['dataAttr'] {
	if (runtime.config.dataAttr === false) return undefined;
	return {
		name: runtime.config.dataAttr ?? 'data-icon',
		value: name,
	};
}

function createSymbolAttrs(
	viewBox: string,
	width: number | string | undefined,
	height: number | string | undefined,
): Record<string, string> {
	const attrs: Record<string, string> = viewBox ? { viewBox } : {};
	if (width != null) attrs.width = String(width);
	if (height != null) attrs.height = String(height);
	return attrs;
}

function createIconInner(title: string | undefined, desc: string | undefined, content: string): string {
	return (
		(title ? `<title>${escapeHtml(title)}</title>` : '') + (desc ? `<desc>${escapeHtml(desc)}</desc>` : '') + content
	);
}

function createSymbolHref(symbolId: string): string {
	return `#${symbolId}`;
}

function canonicalIconName(name: string): string {
	const colon = name.indexOf(':');
	return colon === -1 ? `local:${name}` : `${name.slice(0, colon)}:${name.slice(colon + 1)}`;
}

function variantTarget(mapping: Record<string, string>, name: string): string | undefined {
	if (Object.prototype.hasOwnProperty.call(mapping, name)) return mapping[name];
	const key = canonicalIconName(name);
	for (const [base, target] of Object.entries(mapping)) {
		if (canonicalIconName(base) === key) return target;
	}
	return undefined;
}

function createVariantAttrs(
	attrs: Record<string, string>,
	runtime: IconRuntime,
	variant: string | undefined,
): Record<string, string> {
	if (variant === undefined || runtime.config.dataAttr === false) return attrs;
	attrs[`${runtime.config.dataAttr ?? 'data-icon'}-variant`] = variant;
	return attrs;
}

function staticSymbol(name: string, runtime: IconRuntime, framework: string) {
	const colon = name.indexOf(':');
	const setName = colon === -1 ? 'local' : name.slice(0, colon);
	const iconKey = colon === -1 ? name : name.slice(colon + 1);
	const symbols = runtime.config.sprite.symbols ?? {};
	const symbol = symbols[`${setName}:${iconKey}`];

	if (!symbol) {
		const available = Object.keys(symbols);
		throw new Error(
			`[icon-bridge/${framework}] Icon "${name}" is not present in the prebuilt sprite. Available icons: ${available.join(', ')}.`,
		);
	}

	return symbol;
}

function resolveStaticImport(
	icon: IconImport,
	framework: string,
	runtime: IconRuntime,
	input: ResolveIconInput,
): ResolvedIcon {
	const symbolIdConfig = resolveSymbolIdConfig(runtime.config.symbolId);
	const symbolId = createImportSymbolId(icon, symbolIdConfig);
	const symbolBody = icon.symbolBody ?? rewriteInternalIds(icon.body, symbolId);
	const symbolViewBox = icon.symbolViewBox;
	if (!symbolViewBox) {
		throw new Error(
			`[icon-bridge/${framework}] Static entries require ?icon imports compiled by the Vite plugin. Import "${icon.symbolId ?? 'this icon'}" through the plugin or use the default entry.`,
		);
	}

	const resolvedWidth = input.width ?? input.size;
	const resolvedHeight = input.height ?? input.size;
	const href = createSymbolHref(symbolId);
	const contentHash = icon.contentHash ?? hashIconData(icon);
	const dataIconValue =
		framework === 'astro' ? `import:${truncateHash(contentHash, symbolIdConfig.hashLength)}` : 'icon-bridge:import';

	return {
		attrs: createSymbolAttrs(symbolViewBox, resolvedWidth, resolvedHeight),
		inner: createIconInner(input.title, input.desc, symbolBody),
		symbolId,
		symbolBody,
		symbolViewBox,
		// Imported icons are not part of the generated sprite, so they still use
		// runtime registration / SSR fallback even in a static mode.
		staticSprite: false,
		embedded: false,
		href,
		dataAttr:
			runtime.config.dataAttr === false
				? undefined
				: {
						name: runtime.config.dataAttr ?? 'data-icon',
						value: dataIconValue,
					},
	};
}

function resolveStaticName(
	name: string,
	framework: string,
	runtime: IconRuntime,
	input: ResolveIconInput,
	requestedName: string,
	variant: string | undefined,
): ResolvedIcon {
	const symbol = staticSymbol(name, runtime, framework);
	const embedded = runtime.config.sprite.mode === 'embedded';
	const symbolBody = embedded ? (symbol.body ?? '') : '';
	if (embedded && !symbolBody) {
		throw new Error(
			`[icon-bridge/${framework}] Embedded sprite symbol "${symbol.id}" is missing its body. Rebuild with sprite.mode "embedded".`,
		);
	}

	const resolvedWidth = input.width ?? input.size;
	const resolvedHeight = input.height ?? input.size;
	const href = createSymbolHref(symbol.id);
	return {
		attrs: createVariantAttrs(createSymbolAttrs(symbol.viewBox, resolvedWidth, resolvedHeight), runtime, variant),
		inner: createIconInner(input.title, input.desc, embedded ? symbolBody : `<use href="${href}" />`),
		symbolId: symbol.id,
		symbolBody,
		symbolViewBox: symbol.viewBox,
		staticSprite: true,
		embedded,
		href,
		dataAttr: createDataAttr(runtime, requestedName),
	};
}

function resolveDynamicImport(
	icon: IconImport,
	framework: string,
	runtime: IconRuntime,
	input: ResolveIconInput,
): ResolvedIcon {
	const symbolIdConfig = resolveSymbolIdConfig(runtime.config.symbolId);
	const symbolId = createImportSymbolId(icon, symbolIdConfig);

	let body = icon.symbolBody;
	let viewBox = icon.symbolViewBox;
	if (!body || !viewBox) {
		const renderData = iconToSVG(icon);
		body ??= rewriteInternalIds(renderData.body, symbolId);
		viewBox ??= String((renderData.attributes as Record<string, unknown>).viewBox ?? '');
	}

	const resolvedWidth = input.width ?? input.size;
	const resolvedHeight = input.height ?? input.size;
	const href = createSymbolHref(symbolId);
	const contentHash = icon.contentHash ?? hashIconData(icon);
	const dataIconValue =
		framework === 'astro' ? `import:${truncateHash(contentHash, symbolIdConfig.hashLength)}` : 'icon-bridge:import';

	return {
		attrs: createSymbolAttrs(viewBox, resolvedWidth, resolvedHeight),
		inner: createIconInner(input.title, input.desc, body),
		symbolId,
		symbolBody: body,
		symbolViewBox: viewBox,
		staticSprite: false,
		embedded: false,
		href,
		dataAttr:
			runtime.config.dataAttr === false
				? undefined
				: {
						name: runtime.config.dataAttr ?? 'data-icon',
						value: dataIconValue,
					},
	};
}

export function resolveIcon(
	input: ResolveIconInput,
	framework: string,
	runtime: IconRuntime = emptyRuntime(),
): ResolvedIcon {
	const { name, variant, icon, size, width, height, title, desc } = input;
	const collections = runtime.collections;
	const config = runtime.config;
	const isDev = (import.meta as ImportMeta & { env?: { DEV?: boolean } }).env?.DEV === true;

	if (icon != null && name != null) {
		throw new Error('[icon-bridge] Use either "name" or "icon", not both.');
	}
	if (icon == null && name == null) {
		throw new Error('[icon-bridge] Either "name" or "icon" must be provided.');
	}
	if (icon != null && variant !== undefined) {
		throw new Error('[icon-bridge] Use "variant" with "name", not with the "icon" prop.');
	}
	if (isDev) {
		if (size != null && (width != null || height != null)) {
			console.warn('[icon-bridge] Use either "size" or "width"/"height", not both. "width"/"height" takes priority.');
		}
	}

	const requestedName = name as string | undefined;
	let effectiveName = requestedName;
	if (variant !== undefined) {
		const mapping = config.variants?.[variant];
		if (!mapping) {
			const available = Object.keys(config.variants ?? {});
			throw new Error(
				`[icon-bridge/${framework}] Unknown icon variant "${variant}".${available.length > 0 ? ` Available variants: ${available.join(', ')}.` : ' No variants are configured.'}`,
			);
		}
		const target = variantTarget(mapping, requestedName as string);
		if (!target) {
			const availableForIcon = Object.entries(config.variants ?? {})
				.filter(([, candidate]) => variantTarget(candidate, requestedName as string) !== undefined)
				.map(([name]) => name);
			throw new Error(
				`[icon-bridge/${framework}] Icon "${requestedName}" has no "${variant}" variant.${availableForIcon.length > 0 ? ` Available variants for this icon: ${availableForIcon.join(', ')}.` : ' No variants are configured for this icon.'}`,
			);
		}
		effectiveName = target;
	}

	if (config.sprite.mode !== 'dynamic') {
		if (icon != null) {
			return resolveStaticImport(icon, framework, runtime, input);
		}
		return resolveStaticName(effectiveName as string, framework, runtime, input, requestedName as string, variant);
	}

	if (icon != null) {
		return resolveDynamicImport(icon, framework, runtime, input);
	}

	const resolvedWidth = width ?? size;
	const resolvedHeight = height ?? size;
	const iconName = effectiveName as string;
	const colonIdx = iconName.indexOf(':');
	const setName = colonIdx === -1 ? 'local' : iconName.slice(0, colonIdx);
	const iconKey = colonIdx === -1 ? iconName : iconName.slice(colonIdx + 1);

	if (Object.keys(collections).length === 0) {
		throw new Error(
			`[icon-bridge/${framework}] No icon collections are available. Wrap your app in IconProvider or use createIcon(runtime) from icon-bridge/${framework}. In Astro, import from icon-bridge/astro/${framework}.`,
		);
	}

	const collection = collections[setName];
	if (!collection) {
		const setSuggestion = closestName(Object.keys(collections), setName);
		throw new Error(
			`[icon-bridge/${framework}] Icon set "${setName}" not found. Available: ${Object.keys(collections).join(', ')}.${setSuggestion ? ` Did you mean "${setSuggestion}"?` : ''}`,
		);
	}

	const iconData = getIconData(collection, iconKey);
	if (!iconData) {
		const iconSuggestion = closestName(
			[...Object.keys(collection.icons ?? {}), ...Object.keys(collection.aliases ?? {})],
			iconKey,
		);
		throw new Error(
			`[icon-bridge/${framework}] Icon "${iconKey}" not found in set "${setName}".${iconSuggestion ? ` Did you mean "${iconSuggestion}"?` : ''}`,
		);
	}

	const renderData = iconToSVG(iconData);
	const symbolIdConfig = resolveSymbolIdConfig(config.symbolId);
	const symbolId = createNamedSymbolId(collection.prefix, iconKey, iconData, symbolIdConfig);
	const body = rewriteInternalIds(renderData.body, symbolId);
	const viewBox = String((renderData.attributes as Record<string, unknown>).viewBox ?? '');
	const href = createSymbolHref(symbolId);

	return {
		attrs: createVariantAttrs(createSymbolAttrs(viewBox, resolvedWidth, resolvedHeight), runtime, variant),
		inner: createIconInner(title, desc, body),
		symbolId,
		symbolBody: body,
		symbolViewBox: viewBox,
		staticSprite: false,
		embedded: false,
		href,
		dataAttr: createDataAttr(runtime, requestedName as string),
	};
}
