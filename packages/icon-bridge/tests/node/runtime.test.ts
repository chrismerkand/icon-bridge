import { describe, expect, it } from 'vitest';

import { loadIconRuntime } from '../../src/node.js';

const FIXTURES_ROOT = new URL('../fixtures/', import.meta.url);

describe('node runtime API', () => {
	it('keeps collections in dynamic mode', async () => {
		const runtime = await loadIconRuntime({
			root: FIXTURES_ROOT,
			sources: ['icons'],
		});

		expect(runtime.config.sprite).toEqual({ mode: 'dynamic' });
		expect(Object.keys(runtime.collections)).toContain('local');
	});

	it('omits collections in inline mode', async () => {
		const runtime = await loadIconRuntime({
			root: FIXTURES_ROOT,
			sources: ['icons'],
			sprite: { mode: 'inline' },
		});

		expect(runtime.collections).toEqual({});
		expect(runtime.config.sprite.mode).toBe('inline');
		expect(runtime.config.sprite.symbols?.['local:simple']).toEqual({
			id: 'icon:local:simple',
			viewBox: '0 0 24 24',
		});
	});

	it('includes symbol bodies in embedded mode', async () => {
		const runtime = await loadIconRuntime({
			root: FIXTURES_ROOT,
			sources: ['icons'],
			sprite: { mode: 'embedded' },
		});

		expect(runtime.collections).toEqual({});
		expect(runtime.config.sprite.mode).toBe('embedded');
		expect(runtime.config.sprite.symbols?.['local:simple']?.body).toContain('<path');
	});
});

describe('node runtime API — variants', () => {
	it('includes variant mappings and auto-included target symbols', async () => {
		const runtime = await loadIconRuntime({
			root: FIXTURES_ROOT,
			sources: ['icons'],
			include: ['simple'],
			variants: { fill: { simple: 'monochrome' } },
			sprite: { mode: 'embedded' },
		});

		expect(runtime.config.variants).toEqual({ fill: { simple: 'monochrome' } });
		expect(runtime.config.sprite.symbols?.['local:simple']).toBeDefined();
		expect(runtime.config.sprite.symbols?.['local:monochrome']).toBeDefined();
	});
});
