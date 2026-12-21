import { createHash } from 'node:crypto';

import type { IconCollection } from '../../typings/integration.js';

/**
 * Stable signature for a collection map. Used for log de-duplication and to
 * avoid rewriting generated type files when nothing changed.
 */
export function collectionsHash(collections: IconCollection[], variantNames: string[] = []): string {
	const hash = createHash('sha256');
	// Bump this when the generated type format changes so existing files are
	// rewritten even when the icon set itself is unchanged.
	hash.update('icon-bridge-typegen-v4');
	for (const collection of collections) {
		hash.update(collection.prefix);
		hash.update(
			Object.keys(collection.icons)
				.concat(Object.keys(collection.aliases ?? {}))
				.sort()
				.join(','),
		);
	}
	if (variantNames.length > 0) {
		hash.update('variants:');
		hash.update([...variantNames].sort().join(','));
	}
	return hash.digest('hex');
}
