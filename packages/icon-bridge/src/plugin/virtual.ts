import type { IconBridgeCollectionMap, IconBridgeConfig } from '../../typings/integration.js';

export const DEFAULT_VIRTUAL_MODULE_ID = 'virtual:icon-bridge';

/**
 * Serialize collections and config for the shared virtual module.
 * Bundler adapters decide the module id; the shape is shared.
 */
export function serializeVirtualModule(collections: IconBridgeCollectionMap, config: IconBridgeConfig): string {
	const collectionsJson = JSON.stringify(collections ?? {});
	const configJson = JSON.stringify({
		dataAttr: config.dataAttr,
		symbolId: config.symbolId,
		sprite: config.sprite,
		variants: config.variants ?? {},
	});
	return `export default ${collectionsJson};\nexport const config = ${configJson};\nexport const runtime = { collections: ${collectionsJson}, config: ${configJson} };`;
}
