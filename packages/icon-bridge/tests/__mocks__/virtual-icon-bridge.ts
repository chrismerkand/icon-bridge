// Stub for virtual:icon-bridge — used by all framework component tests.
// The alias in vitest.config.ts points here instead of the real virtual module,
// which only exists after `astro dev` / `astro build` generates it.
import type { IconBridgeCollectionMap } from '../../typings/integration';

// A tiny, self-contained collection so `resolveIcon({ name: "test:circle" })`
// has a real icon to resolve. Keep the prefix as "test" (NOT "local"/"missing")
// so existing "icon set not found" tests keep passing.
const collections: IconBridgeCollectionMap = {
	test: {
		prefix: 'test',
		width: 24,
		height: 24,
		icons: {
			circle: { body: '<circle cx="12" cy="12" r="10" fill="currentColor"/>' },
			star: { body: '<path fill="none" stroke="currentColor" d="M12 2l3 7h7l-5 4 2 7-7-4-7 4 2-7-5-4h7z"/>' },
			'star-filled': { body: '<path fill="currentColor" d="M12 2l3 7h7l-5 4 2 7-7-4-7 4 2-7-5-4h7z"/>' },
		},
		aliases: {
			'circle-alias': { parent: 'circle' },
		},
	},
};

export default collections;
export const config = {
	dataAttr: 'data-icon' as const,
	symbolId: {
		prefix: 'icon',
		namespace: '',
		format: 'name' as const,
		hashLength: 12,
	},
	sprite: { mode: 'dynamic' as const },
	variants: {},
};
