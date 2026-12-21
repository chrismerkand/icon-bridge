import collections_mod, { config } from 'virtual:icon-bridge';

import type { IconRuntime } from '../../typings/integration';

import { resolveSymbolIdConfig } from './ids';

const collections = ((collections_mod as any).default ?? collections_mod) as IconRuntime['collections'];

export const astroRuntime: IconRuntime = {
	collections,
	config: config ?? {
		dataAttr: 'data-icon',
		symbolId: resolveSymbolIdConfig(),
		sprite: { mode: 'dynamic' },
		variants: {},
	},
};
