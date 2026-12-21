import { describe, it, expect } from 'vitest';

import type { IconImport } from '../../typings/icon-import';
import type { IconSpriteRuntime, IconSymbolIdOptions } from '../../typings/integration';

import { resolveSymbolIdConfig } from '../../components/shared/ids';
import { createSsrSymbols, needsRuntimeSymbol, resolveIcon } from '../../components/shared/render';
import collections, { config } from '../__mocks__/virtual-icon-bridge';

const runtime = { collections, config };

const SIMPLE_ICON: IconImport = {
	body: '<circle cx="12" cy="12" r="10"/>',
	width: 24,
	height: 24,
};

const resolve = (input: any, framework = 'react') => resolveIcon(input, framework, runtime);

const resolveWith = (input: any, framework: string, symbolId: IconSymbolIdOptions) =>
	resolveIcon(input, framework, {
		collections,
		config: { ...config, symbolId: resolveSymbolIdConfig(symbolId) },
	});

const resolveWithSprite = (input: any, framework: string, sprite: IconSpriteRuntime) =>
	resolveIcon(input, framework, {
		collections,
		config: { ...config, sprite },
	});

// ─── Guard: neither name nor icon ────────────────────────────────────────────

describe('resolveIcon — missing props', () => {
	it('throws when neither name nor icon is provided', () => {
		expect(() => resolve({}, 'react')).toThrow('Either "name" or "icon" must be provided.');
	});
});

// ─── Guard: both name and icon ────────────────────────────────────────────────

describe('resolveIcon — conflicting props', () => {
	it('throws when both name and icon are provided', () => {
		expect(() => resolve({ name: 'local:simple', icon: SIMPLE_ICON }, 'react')).toThrow(
			'Use either "name" or "icon", not both.',
		);
	});
});

// ─── Icon set lookup ──────────────────────────────────────────────────────────

describe('resolveIcon — name lookup', () => {
	it('throws a clear error when the icon set is not found', () => {
		expect(() => resolve({ name: 'missing:icon' }, 'react')).toThrow(/Icon set "missing" not found/);
	});

	it('suggests a close icon set name', () => {
		expect(() => resolve({ name: 'tst:circle' }, 'react')).toThrow(/Did you mean "test"/);
	});

	it('throws when no colon prefix and local set is empty', () => {
		expect(() => resolve({ name: 'simple' }, 'react')).toThrow(/Icon set "local" not found/);
	});
});

// ─── name prop (registry lookup) — happy path ────────────────────────────────

describe('resolveIcon — name lookup (success)', () => {
	it('resolves a known set:icon name to its body', () => {
		const { inner } = resolve({ name: 'test:circle' }, 'react');
		expect(inner).toContain('circle');
	});

	it('exposes the exact name string via the default data-icon attribute', () => {
		const { dataAttr } = resolve({ name: 'test:circle' }, 'react');
		expect(dataAttr).toEqual({ name: 'data-icon', value: 'test:circle' });
	});

	it('returns attrs with a viewBox derived from the collection dimensions', () => {
		const { attrs } = resolve({ name: 'test:circle' }, 'react');
		expect(attrs.viewBox).toBe('0 0 24 24');
	});

	it('resolves an aliased icon name through its parent', () => {
		const { inner } = resolve({ name: 'test:circle-alias' }, 'react');
		expect(inner).toContain('circle');
	});

	it('throws a clear error when the icon key is missing from a known set', () => {
		expect(() => resolve({ name: 'test:nope' }, 'react')).toThrow(/Icon "nope" not found in set "test"/);
	});

	it('suggests a close icon name', () => {
		expect(() => resolve({ name: 'test:cicle' }, 'react')).toThrow(/Did you mean "circle"/);
	});
});

// ─── icon prop (import path) ──────────────────────────────────────────────────

describe('resolveIcon — icon prop', () => {
	it('exposes "icon-bridge:import" via the default data-icon attribute', () => {
		const { dataAttr } = resolve({ icon: SIMPLE_ICON }, 'react');
		expect(dataAttr).toEqual({
			name: 'data-icon',
			value: 'icon-bridge:import',
		});
	});

	it('returns attrs with viewBox from iconToSVG', () => {
		const { attrs } = resolve({ icon: SIMPLE_ICON }, 'react');
		expect(attrs).toHaveProperty('viewBox');
	});

	it('includes the icon body in inner', () => {
		const { inner } = resolve({ icon: SIMPLE_ICON }, 'react');
		expect(inner).toContain('circle');
	});
});

// ─── size / width / height ────────────────────────────────────────────────────

describe('resolveIcon — sizing', () => {
	it('size sets both width and height when neither is explicit', () => {
		const { attrs } = resolve({ icon: SIMPLE_ICON, size: 32 }, 'react');
		expect(attrs.width).toBe('32');
		expect(attrs.height).toBe('32');
	});

	it('explicit width overrides size on the width axis', () => {
		const { attrs } = resolve({ icon: SIMPLE_ICON, size: 32, width: 48 }, 'react');
		expect(attrs.width).toBe('48');
		expect(attrs.height).toBe('32');
	});

	it('explicit height overrides size on the height axis', () => {
		const { attrs } = resolve({ icon: SIMPLE_ICON, size: 32, height: 48 }, 'react');
		expect(attrs.width).toBe('32');
		expect(attrs.height).toBe('48');
	});

	it('width and height together fully override size', () => {
		const { attrs } = resolve({ icon: SIMPLE_ICON, size: 32, width: 40, height: 50 }, 'react');
		expect(attrs.width).toBe('40');
		expect(attrs.height).toBe('50');
	});
});

// ─── title / desc ─────────────────────────────────────────────────────────────

describe('resolveIcon — title and desc', () => {
	it('prepends <title> when provided', () => {
		const { inner } = resolve({ icon: SIMPLE_ICON, title: 'My Icon' }, 'react');
		expect(inner).toContain('<title>My Icon</title>');
	});

	it('prepends <desc> when provided', () => {
		const { inner } = resolve({ icon: SIMPLE_ICON, desc: 'A circle' }, 'react');
		expect(inner).toContain('<desc>A circle</desc>');
	});

	it('HTML-escapes title content', () => {
		const { inner } = resolve({ icon: SIMPLE_ICON, title: '<b>&</b>' }, 'react');
		expect(inner).toContain('&lt;b&gt;&amp;&lt;/b&gt;');
		expect(inner).not.toContain('<b>');
	});

	it('HTML-escapes desc content', () => {
		const { inner } = resolve({ icon: SIMPLE_ICON, desc: 'A > B & C < "D"' }, 'react');
		expect(inner).toContain('&amp;');
		expect(inner).toContain('&lt;');
		expect(inner).toContain('&gt;');
	});

	it('title appears before desc in inner', () => {
		const { inner } = resolve({ icon: SIMPLE_ICON, title: 'T', desc: 'D' }, 'react');
		expect(inner.indexOf('<title>')).toBeLessThan(inner.indexOf('<desc>'));
	});
});

// ─── Symbol IDs ───────────────────────────────────────────────────────────────

describe('resolveIcon — symbol IDs', () => {
	it('uses the readable default format', () => {
		expect(resolve({ name: 'test:circle' }).symbolId).toBe('icon:test:circle');
	});

	it('supports a custom prefix', () => {
		expect(resolveWith({ name: 'test:circle' }, 'react', { prefix: 'ic' }).symbolId).toBe('ic:test:circle');
	});

	it('supports a namespace', () => {
		expect(resolveWith({ name: 'test:circle' }, 'react', { namespace: 'app' }).symbolId).toBe('icon:app:test:circle');
	});

	it('supports content-addressed named IDs', () => {
		expect(resolveWith({ name: 'test:circle' }, 'react', { format: 'hash' }).symbolId).toMatch(/^icon:h[a-f0-9]{12}$/);
	});

	it('supports readable content-addressed named IDs', () => {
		expect(
			resolveWith({ name: 'test:circle' }, 'react', {
				format: 'name-hash',
			}).symbolId,
		).toMatch(/^icon:test:circle-[a-f0-9]{12}$/);
	});

	it('respects a precomputed import symbol ID', () => {
		const icon: IconImport = {
			...SIMPLE_ICON,
			symbolId: 'icon:import:abc123',
			contentHash: 'abc123',
		};
		expect(resolve({ icon }).symbolId).toBe('icon:import:abc123');
	});

	it('creates stable import IDs without a precomputed ID', () => {
		const first = resolve({ icon: SIMPLE_ICON }).symbolId;
		const second = resolve({ icon: SIMPLE_ICON }).symbolId;

		expect(first).toBe(second);
		expect(first).toMatch(/^icon:import:[a-f0-9]{12}$/);
	});

	it('keeps Astro import metadata separate from framework metadata', () => {
		const astro = resolve({ icon: SIMPLE_ICON }, 'astro');
		const react = resolve({ icon: SIMPLE_ICON }, 'react');

		expect(astro.dataAttr?.value).toMatch(/^import:[a-f0-9]{12}$/);
		expect(react.dataAttr?.value).toBe('icon-bridge:import');
	});

	it('rewrites internal SVG IDs deterministically', () => {
		const icon: IconImport = {
			...SIMPLE_ICON,
			body: '<defs><clipPath id="clip0"><circle cx="12" cy="12" r="10"/></clipPath></defs><path clip-path="url(#clip0)"/>',
		};

		const first = resolve({ icon });
		const second = resolve({ icon });

		expect(first.symbolBody).toBe(second.symbolBody);
		expect(first.symbolBody).not.toContain('id="clip0"');
	});
});

// ─── Static sprites ──────────────────────────────────────────────────────────

describe('resolveIcon — static sprites', () => {
	it('resolves a named icon from static sprite metadata without icon data', () => {
		const icon = resolveWithSprite({ name: 'simple' }, 'react', {
			mode: 'inline',
			symbols: {
				'local:simple': { id: 'icon:local:simple', viewBox: '0 0 24 24' },
			},
		});

		expect(icon.staticSprite).toBe(true);
		expect(icon.symbolBody).toBe('');
		expect(icon.attrs.viewBox).toBe('0 0 24 24');
		expect(icon.inner).toContain('<use href="#icon:local:simple" />');
	});

	it('fails clearly when a name is missing from the static sprite', () => {
		expect(() =>
			resolveWithSprite({ name: 'missing' }, 'react', {
				mode: 'inline',
				symbols: {
					'local:simple': { id: 'icon:local:simple', viewBox: '0 0 24 24' },
				},
			}),
		).toThrow(/not present in the prebuilt sprite/);
	});

	it('resolves embedded symbols and exposes their bodies', () => {
		const body = '<path d="M20 6 9 17l-5-5" />';
		const icon = resolveWithSprite({ name: 'simple' }, 'react', {
			mode: 'embedded',
			symbols: {
				'local:simple': {
					id: 'icon:local:simple',
					viewBox: '0 0 24 24',
					body,
				},
			},
		});

		expect(icon.staticSprite).toBe(true);
		expect(icon.embedded).toBe(true);
		expect(icon.symbolBody).toBe(body);
		expect(icon.href).toBe('#icon:local:simple');
		expect(icon.inner).toContain(body);
		expect(icon.inner).not.toContain('<use');
	});

	it('fails clearly when an embedded symbol has no body', () => {
		expect(() =>
			resolveWithSprite({ name: 'simple' }, 'react', {
				mode: 'embedded',
				symbols: {
					'local:simple': { id: 'icon:local:simple', viewBox: '0 0 24 24' },
				},
			}),
		).toThrow(/missing its body/);
	});

	it('resolves precompiled ?icon imports without icon data', () => {
		const body = '<path d="M20 6 9 17l-5-5" />';
		const icon = resolveWithSprite(
			{
				icon: {
					...SIMPLE_ICON,
					symbolId: 'icon:import:abcd',
					symbolBody: body,
					symbolViewBox: '0 0 24 24',
				},
			},
			'react',
			{ mode: 'inline' },
		);

		expect(icon.staticSprite).toBe(false);
		expect(icon.symbolId).toBe('icon:import:abcd');
		expect(icon.symbolBody).toBe(body);
		expect(icon.symbolViewBox).toBe('0 0 24 24');
		expect(icon.href).toBe('#icon:import:abcd');
	});
});

// ─── Variants ─────────────────────────────────────────────────────────────────

describe('resolveIcon — variants', () => {
	const variants = {
		fill: {
			'test:star': 'test:star-filled',
		},
	};

	const resolveWithVariants = (
		input: any,
		framework: string,
		sprite?: IconSpriteRuntime,
		configOverrides: Record<string, unknown> = {},
	) =>
		resolveIcon(input, framework, {
			collections,
			config: {
				...config,
				variants,
				...(sprite ? { sprite } : {}),
				...configOverrides,
			},
		});

	it('resolves a variant to the target icon in dynamic mode', () => {
		const icon = resolveWithVariants({ name: 'test:star', variant: 'fill' }, 'react');

		expect(icon.symbolId).toBe('icon:test:star-filled');
		expect(icon.inner).toContain('fill="currentColor"');
		expect(icon.dataAttr).toEqual({ name: 'data-icon', value: 'test:star' });
		expect(icon.attrs['data-icon-variant']).toBe('fill');
	});

	it('resolves a variant target in static inline mode', () => {
		const icon = resolveWithVariants({ name: 'test:star', variant: 'fill' }, 'react', {
			mode: 'inline',
			symbols: {
				'test:star': { id: 'icon:test:star', viewBox: '0 0 24 24' },
				'test:star-filled': { id: 'icon:test:star-filled', viewBox: '0 0 24 24' },
			},
		});

		expect(icon.staticSprite).toBe(true);
		expect(icon.href).toBe('#icon:test:star-filled');
		expect(icon.symbolBody).toBe('');
		expect(icon.attrs['data-icon-variant']).toBe('fill');
	});

	it('resolves a variant target in embedded mode with its body', () => {
		const icon = resolveWithVariants({ name: 'test:star', variant: 'fill' }, 'react', {
			mode: 'embedded',
			symbols: {
				'test:star': { id: 'icon:test:star', viewBox: '0 0 24 24', body: '<path fill="none" />' },
				'test:star-filled': {
					id: 'icon:test:star-filled',
					viewBox: '0 0 24 24',
					body: '<path fill="currentColor" />',
				},
			},
		});

		expect(icon.embedded).toBe(true);
		expect(icon.symbolBody).toBe('<path fill="currentColor" />');
		expect(icon.inner).toContain('<path fill="currentColor" />');
		expect(icon.href).toBe('#icon:test:star-filled');
	});

	it('throws for an unknown variant name', () => {
		expect(() => resolveWithVariants({ name: 'test:star', variant: 'solid' }, 'react')).toThrow(
			/Unknown icon variant "solid".*Available variants: fill/,
		);
	});

	it('throws when the icon has no mapping for the variant', () => {
		expect(() => resolveWithVariants({ name: 'test:circle', variant: 'fill' }, 'react')).toThrow(
			/Icon "test:circle" has no "fill" variant/,
		);
	});

	it('throws when variant is combined with an icon import', () => {
		expect(() => resolveWithVariants({ icon: SIMPLE_ICON, variant: 'fill' }, 'react')).toThrow(
			/Use "variant" with "name", not with the "icon" prop/,
		);
	});

	it('omits the variant data attribute when dataAttr is false', () => {
		const icon = resolveWithVariants({ name: 'test:star', variant: 'fill' }, 'react', undefined, { dataAttr: false });

		expect(icon.dataAttr).toBeUndefined();
		expect(icon.attrs['data-icon-variant']).toBeUndefined();
	});
});

// ─── Partial fill values ──────────────────────────────────────────────────────

describe('resolveIcon — partial fill value', () => {
	const variants = {
		fill: {
			'test:star': 'test:star-filled',
		},
	};

	const resolvePartial = (
		input: any,
		framework = 'react',
		sprite?: IconSpriteRuntime,
		configOverrides: Record<string, unknown> = {},
	) =>
		resolveIcon(input, framework, {
			collections,
			config: {
				...config,
				variants,
				...(sprite ? { sprite } : {}),
				...configOverrides,
			},
		});

	it('renders base and clipped variant layers for fractional values', () => {
		const icon = resolvePartial({ name: 'test:star', variant: 'fill', value: 0.25 });

		expect(icon.value).toBe(0.25);
		expect(icon.symbols.map((symbol) => symbol.symbolId)).toEqual(['icon:test:star', 'icon:test:star-filled']);
		expect(icon.spriteInner).toContain('<use href="#icon:test:star" />');
		expect(icon.spriteInner).toContain(
			'<g style="clip-path: inset(0 75% 0 0)"><use href="#icon:test:star-filled" /></g>',
		);
		expect(icon.attrs['data-icon-variant']).toBe('fill');
		expect(icon.attrs['data-icon-value']).toBe('0.25');
		expect(icon.dataAttr).toEqual({ name: 'data-icon', value: 'test:star' });
	});

	it('formats half and three-quarter clip percentages', () => {
		expect(resolvePartial({ name: 'test:star', variant: 'fill', value: 0.5 }).spriteInner).toContain(
			'clip-path: inset(0 50% 0 0)',
		);
		expect(resolvePartial({ name: 'test:star', variant: 'fill', value: 0.75 }).spriteInner).toContain(
			'clip-path: inset(0 25% 0 0)',
		);
	});

	it('rounds fractional clip percentages', () => {
		expect(resolvePartial({ name: 'test:star', variant: 'fill', value: 1 / 3 }).spriteInner).toContain(
			'clip-path: inset(0 66.6667% 0 0)',
		);
	});

	it('renders only the base icon at value 0', () => {
		const icon = resolvePartial({ name: 'test:star', variant: 'fill', value: 0 });

		expect(icon.symbols.map((symbol) => symbol.symbolId)).toEqual(['icon:test:star']);
		expect(icon.symbolId).toBe('icon:test:star');
		expect(icon.spriteInner).toBe('<use href="#icon:test:star" />');
		expect(icon.attrs['data-icon-variant']).toBe('fill');
		expect(icon.attrs['data-icon-value']).toBe('0');
	});

	it('renders only the variant icon at value 1', () => {
		const icon = resolvePartial({ name: 'test:star', variant: 'fill', value: 1 });

		expect(icon.symbols.map((symbol) => symbol.symbolId)).toEqual(['icon:test:star-filled']);
		expect(icon.symbolId).toBe('icon:test:star-filled');
		expect(icon.spriteInner).toBe('<use href="#icon:test:star-filled" />');
		expect(icon.attrs['data-icon-variant']).toBe('fill');
		expect(icon.attrs['data-icon-value']).toBe('1');
	});

	it('clamps out-of-range values', () => {
		const low = resolvePartial({ name: 'test:star', variant: 'fill', value: -0.5 });
		expect(low.value).toBe(0);
		expect(low.attrs['data-icon-value']).toBe('0');
		expect(low.symbols.map((symbol) => symbol.symbolId)).toEqual(['icon:test:star']);

		const high = resolvePartial({ name: 'test:star', variant: 'fill', value: 2 });
		expect(high.value).toBe(1);
		expect(high.attrs['data-icon-value']).toBe('1');
		expect(high.symbols.map((symbol) => symbol.symbolId)).toEqual(['icon:test:star-filled']);
	});

	it('includes title and desc in sprite markup', () => {
		const icon = resolvePartial({ name: 'test:star', variant: 'fill', value: 0.5, title: 'Half', desc: 'Half star' });

		expect(icon.spriteInner.indexOf('<title>Half</title>')).toBeLessThan(icon.spriteInner.indexOf('<use'));
		expect(icon.spriteInner).toContain('<desc>Half star</desc>');
	});

	it('rejects fractional partial fill when base and variant viewBox values differ', () => {
		const mismatched = {
			...collections,
			other: {
				prefix: 'other',
				width: 20,
				height: 20,
				icons: {
					'star-filled': { body: '<path fill="currentColor" d="M12 2l3 7h7l-5 4 2 7-7-4-7 4 2-7-5-4h7z"/>' },
				},
				aliases: {},
			},
		};

		expect(() =>
			resolveIcon({ name: 'test:star', variant: 'fill', value: 0.5 }, 'react', {
				collections: mismatched,
				config: {
					...config,
					variants: { fill: { 'test:star': 'other:star-filled' } },
				},
			}),
		).toThrow(
			/Partial fill for "test:star" requires matching viewBox values between base icon "test:star" \(0 0 24 24\) and "fill" variant target "other:star-filled" \(0 0 20 20\)/,
		);
	});

	it('does not require matching viewBox values at values 0 and 1', () => {
		const mismatched = {
			...collections,
			other: {
				prefix: 'other',
				width: 20,
				height: 20,
				icons: {
					'star-filled': { body: '<path fill="currentColor" d="M12 2l3 7h7l-5 4 2 7-7-4-7 4 2-7-5-4h7z"/>' },
				},
				aliases: {},
			},
		};
		const runtime = {
			collections: mismatched,
			config: {
				...config,
				variants: { fill: { 'test:star': 'other:star-filled' } },
			},
		};

		expect(resolveIcon({ name: 'test:star', variant: 'fill', value: 0 }, 'react', runtime).symbolId).toBe(
			'icon:test:star',
		);
		expect(resolveIcon({ name: 'test:star', variant: 'fill', value: 1 }, 'react', runtime).symbolId).toBe(
			'icon:other:star-filled',
		);
	});

	it('normalizes viewBox whitespace when comparing partial-fill layers', () => {
		const icon = resolvePartial({ name: 'test:star', variant: 'fill', value: 0.5 }, 'react', {
			mode: 'inline',
			symbols: {
				'test:star': { id: 'icon:test:star', viewBox: '0 0 24 24' },
				'test:star-filled': { id: 'icon:test:star-filled', viewBox: ' 0  0  24  24 ' },
			},
		});

		expect(icon.symbols).toHaveLength(2);
	});

	it('does not resolve the variant layer when value is 0', () => {
		const runtime = {
			collections,
			config: {
				...config,
				variants: { fill: { 'test:star': 'missing:target' } },
			},
		};

		expect(resolveIcon({ name: 'test:star', variant: 'fill', value: 0 }, 'react', runtime).symbolId).toBe(
			'icon:test:star',
		);
		expect(() => resolveIcon({ name: 'test:star', variant: 'fill', value: 0.5 }, 'react', runtime)).toThrow(
			/Icon set "missing" not found/,
		);
	});

	it('does not resolve the base layer when value is 1', () => {
		const runtime = {
			collections,
			config: {
				...config,
				variants: { fill: { 'test:ghost': 'test:star-filled' } },
			},
		};

		expect(resolveIcon({ name: 'test:ghost', variant: 'fill', value: 1 }, 'react', runtime).symbolId).toBe(
			'icon:test:star-filled',
		);
		expect(() => resolveIcon({ name: 'test:ghost', variant: 'fill', value: 0.5 }, 'react', runtime)).toThrow(
			/Icon "ghost" not found in set "test"/,
		);
	});

	it('throws when value is provided without variant', () => {
		expect(() => resolvePartial({ name: 'test:star', value: 0.5 })).toThrow(/Use "value" with "variant"/);
	});

	it('throws when value is combined with an icon import', () => {
		expect(() => resolvePartial({ icon: SIMPLE_ICON, value: 0.5 })).toThrow(
			/Use "value" with "name" and "variant", not with the "icon" prop/,
		);
		expect(() => resolvePartial({ icon: SIMPLE_ICON, variant: 'fill', value: 0.5 })).toThrow(
			/Use "variant" with "name", not with the "icon" prop/,
		);
	});

	it('throws when value is combined with the inline prop', () => {
		expect(() => resolvePartial({ name: 'test:star', variant: 'fill', value: 0.5, inline: true })).toThrow(
			/Use "value" with sprite rendering, not with the "inline" prop/,
		);
	});

	it('throws when value is not a finite number', () => {
		expect(() => resolvePartial({ name: 'test:star', variant: 'fill', value: Number.NaN })).toThrow(
			/"value" must be a finite number/,
		);
		expect(() => resolvePartial({ name: 'test:star', variant: 'fill', value: Number.POSITIVE_INFINITY })).toThrow(
			/"value" must be a finite number/,
		);
	});

	it('omits variant and value data attributes when dataAttr is false', () => {
		const icon = resolvePartial({ name: 'test:star', variant: 'fill', value: 0.5 }, 'react', undefined, {
			dataAttr: false,
		});

		expect(icon.dataAttr).toBeUndefined();
		expect(icon.attrs['data-icon-variant']).toBeUndefined();
		expect(icon.attrs['data-icon-value']).toBeUndefined();
	});

	it('resolves both layers from static inline sprite metadata', () => {
		const icon = resolvePartial({ name: 'test:star', variant: 'fill', value: 0.5 }, 'react', {
			mode: 'inline',
			symbols: {
				'test:star': { id: 'icon:test:star', viewBox: '0 0 24 24' },
				'test:star-filled': { id: 'icon:test:star-filled', viewBox: '0 0 24 24' },
			},
		});

		expect(icon.symbols.map((symbol) => symbol.symbolId)).toEqual(['icon:test:star', 'icon:test:star-filled']);
		expect(icon.symbols.every((symbol) => symbol.staticSprite)).toBe(true);
		expect(icon.symbols.every((symbol) => !needsRuntimeSymbol(symbol))).toBe(true);
		expect(createSsrSymbols(icon.symbols)).toBe('');
		expect(icon.spriteInner).toContain('<use href="#icon:test:star" />');
		expect(icon.spriteInner).toContain('<use href="#icon:test:star-filled" />');
	});

	it('resolves both layers from embedded sprite bodies', () => {
		const icon = resolvePartial({ name: 'test:star', variant: 'fill', value: 0.5 }, 'react', {
			mode: 'embedded',
			symbols: {
				'test:star': {
					id: 'icon:test:star',
					viewBox: '0 0 24 24',
					body: '<path fill="none" />',
				},
				'test:star-filled': {
					id: 'icon:test:star-filled',
					viewBox: '0 0 24 24',
					body: '<path fill="currentColor" />',
				},
			},
		});

		expect(icon.symbols.every((symbol) => symbol.embedded)).toBe(true);
		expect(icon.symbols.every((symbol) => needsRuntimeSymbol(symbol))).toBe(true);
		const ssr = createSsrSymbols(icon.symbols);
		expect(ssr).toContain('<symbol id="icon:test:star"');
		expect(ssr).toContain('<symbol id="icon:test:star-filled"');
		expect(ssr).toContain('<path fill="currentColor" />');
	});

	it('deduplicates symbols when the variant target matches the base icon', () => {
		const icon = resolveIcon({ name: 'test:star', variant: 'fill', value: 0.5 }, 'react', {
			collections,
			config: {
				...config,
				variants: { fill: { 'test:star': 'test:star' } },
			},
		});

		expect(icon.symbols.map((symbol) => symbol.symbolId)).toEqual(['icon:test:star']);
		expect(icon.spriteInner.match(/<use href="#icon:test:star" \/>/g)).toHaveLength(2);
	});
});
