import { describe, it, expect } from 'vitest';

import { resolveSymbolIdConfig } from '../../components/shared/ids';
import { DEFAULT_DATA_ATTR, emptyRuntime, mergeRuntimes, type IconRuntime } from '../../components/shared/runtime';

describe('icon runtime', () => {
	it('emptyRuntime has no collections and the default data attribute', () => {
		const runtime = emptyRuntime();
		expect(runtime.collections).toEqual({});
		expect(runtime.config.dataAttr).toBe(DEFAULT_DATA_ATTR);
	});

	it('mergeRuntimes returns the default when there is no override', () => {
		const defaults = emptyRuntime();
		expect(mergeRuntimes(defaults, undefined)).toBe(defaults);
	});

	it('merges collections per prefix without dropping default icons', () => {
		const defaults: IconRuntime = {
			collections: {
				local: {
					prefix: 'local',
					icons: { home: { body: "<path d='default'/>" } },
					aliases: {},
				},
			},
			config: {
				dataAttr: 'data-icon',
				symbolId: resolveSymbolIdConfig(),
				sprite: { mode: 'dynamic' },
			},
		};
		const override: IconRuntime = {
			collections: {
				local: {
					prefix: 'local',
					icons: { user: { body: "<path d='override'/>" } },
					aliases: {},
				},
				lucide: {
					prefix: 'lucide',
					icons: { search: { body: "<path d='search'/>" } },
					aliases: {},
				},
			},
			config: {
				dataAttr: 'data-app-icon',
				symbolId: resolveSymbolIdConfig({ namespace: 'app' }),
				sprite: { mode: 'embedded' },
			},
		};

		const merged = mergeRuntimes(defaults, override);

		expect(Object.keys(merged.collections.local.icons)).toEqual(['home', 'user']);
		expect(merged.collections.lucide.icons.search).toBeDefined();
		expect(merged.config.dataAttr).toBe('data-app-icon');
		expect(merged.config.sprite).toEqual({ mode: 'embedded' });
	});
});

describe('icon runtime — variants', () => {
	it('merges variants per variant name and icon', () => {
		const defaults = emptyRuntime();
		defaults.config.variants = { fill: { 'lucide:star': 'talon:star-filled' } };
		const override = emptyRuntime();
		override.config.variants = { fill: { 'lucide:heart': 'talon:heart-filled' } };

		const merged = mergeRuntimes(defaults, override);

		expect(merged.config.variants).toEqual({
			fill: {
				'lucide:star': 'talon:star-filled',
				'lucide:heart': 'talon:heart-filled',
			},
		});
	});
});
