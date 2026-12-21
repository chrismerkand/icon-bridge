import type { AstroIntegrationLogger } from 'astro';

import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, vi } from 'vitest';

import { createPlugin } from '../../src/vite-plugin-astro-icon.js';

const FIXTURES_ROOT = new URL('../fixtures/', import.meta.url);
const RESOLVED_VIRTUAL_ID = '\0virtual:icon-bridge';

const mockLogger = {
	info: vi.fn(),
	warn: vi.fn(),
	error: vi.fn(),
	debug: vi.fn(),
	fork: vi.fn().mockReturnValue({
		info: vi.fn(),
		warn: vi.fn(),
		error: vi.fn(),
		debug: vi.fn(),
	}),
	label: 'test',
	level: 'info',
	options: {},
} as unknown as AstroIntegrationLogger;

function makePlugin(opts: Record<string, unknown> = {}) {
	const options = 'selection' in opts ? opts : { selection: 'all', ...opts };
	return createPlugin(options as never, {
		root: FIXTURES_ROOT,
		output: 'static',
		logger: mockLogger,
	});
}

function iconImportId(absSvgPath: string): string {
	const token = Buffer.from(absSvgPath, 'utf-8').toString('base64url');
	return `\0icon-import:${token}`;
}

// ─── load — ?icon import token ────────────────────────────────────────────────

describe('createPlugin — load (?icon import)', () => {
	const SIMPLE_SVG = join(fileURLToPath(FIXTURES_ROOT), 'icons', 'simple.svg');

	it('returns a default export containing the processed icon data', async () => {
		const plugin = makePlugin();
		const load = plugin.load as (this: unknown, id: string) => Promise<string>;
		const ctx = { addWatchFile: vi.fn() };

		const result = await load.call(ctx, iconImportId(SIMPLE_SVG));
		expect(result).toMatch(/^export default /);
		expect(result).toContain('"body"');
	});

	it('registers the source SVG as a watched file', async () => {
		const plugin = makePlugin();
		const load = plugin.load as (this: unknown, id: string) => Promise<string>;
		const ctx = { addWatchFile: vi.fn() };

		await load.call(ctx, iconImportId(SIMPLE_SVG));
		expect(ctx.addWatchFile).toHaveBeenCalledWith(SIMPLE_SVG);
	});

	it('the exported icon data is valid JSON after the prefix', async () => {
		const plugin = makePlugin();
		const load = plugin.load as (this: unknown, id: string) => Promise<string>;
		const ctx = { addWatchFile: vi.fn() };

		const result = await load.call(ctx, iconImportId(SIMPLE_SVG));
		const json = result.replace(/^export default /, '');
		expect(() => JSON.parse(json)).not.toThrow();
	});

	it('attaches deterministic import symbol metadata', async () => {
		const plugin = makePlugin({ symbolId: { namespace: 'app' } });
		const load = plugin.load as (this: unknown, id: string) => Promise<string>;
		const ctx = { addWatchFile: vi.fn() };

		const result = await load.call(ctx, iconImportId(SIMPLE_SVG));
		const icon = JSON.parse(result.replace(/^export default /, ''));

		expect(icon.contentHash).toMatch(/^[a-f0-9]{16}$/);
		expect(icon.symbolId).toMatch(/^icon:app:import:[a-f0-9]{12}$/);
	});
});

// ─── load — virtual module ────────────────────────────────────────────────────

describe('createPlugin — load (virtual module)', () => {
	it('emits a default export and a config export', async () => {
		const plugin = makePlugin();
		const load = plugin.load as (this: unknown, id: string) => Promise<string>;

		const result = await load.call(plugin, RESOLVED_VIRTUAL_ID);
		expect(result).toContain('export default ');
		expect(result).toContain('export const config = ');
		expect(result).toContain('export const runtime = ');
	});

	it('serializes runtime config without build-time fields', async () => {
		const plugin = makePlugin({ include: ['ri:home', 'ri:search'] });
		const load = plugin.load as (this: unknown, id: string) => Promise<string>;

		const result = await load.call(plugin, RESOLVED_VIRTUAL_ID);
		const match = result.match(/export const config = (\{.*?\});\nexport const runtime = /s);
		expect(match).not.toBeNull();
		const config = JSON.parse(match![1]!);
		expect(config).not.toHaveProperty('include');
		expect(config).not.toHaveProperty('localIconSets');
		expect(config.symbolId).toEqual({
			prefix: 'icon',
			namespace: '',
			format: 'name',
			hashLength: 12,
		});
	});

	it('returns undefined for unrelated module ids', async () => {
		const plugin = makePlugin();
		const load = plugin.load as (this: unknown, id: string) => Promise<string | undefined>;
		expect(await load.call(plugin, 'some-other-module')).toBeUndefined();
	});
});

describe('createPlugin — sprite modes', () => {
	function runtimeConfig(result: string) {
		const match = result.match(/export const config = (\{.*?\});\nexport const runtime = /s);
		expect(match).not.toBeNull();
		return JSON.parse(match![1]!);
	}

	it('keeps collections in dynamic mode', async () => {
		const plugin = makePlugin({ sources: 'icons', selection: 'all' });
		const load = plugin.load as (this: unknown, id: string) => Promise<string>;

		const result = await load.call(plugin, RESOLVED_VIRTUAL_ID);
		const config = runtimeConfig(result);

		expect(result).toContain('"icons"');
		expect(config.sprite).toEqual({ mode: 'dynamic' });
	});

	it('omits collections from the inline virtual module', async () => {
		const plugin = makePlugin({
			sources: 'icons',
			sprite: { mode: 'inline' },
			selection: 'all',
		});
		const load = plugin.load as (this: unknown, id: string) => Promise<string>;

		const result = await load.call(plugin, RESOLVED_VIRTUAL_ID);
		const config = runtimeConfig(result);

		expect(result).toContain('export const runtime = { collections: {},');
		expect(config.sprite).toMatchObject({
			mode: 'inline',
			symbols: {
				'local:simple': {
					id: 'icon:local:simple',
					viewBox: '0 0 24 24',
				},
			},
		});
	});

	it('injects the inline sprite into html', async () => {
		const plugin = makePlugin({
			sources: 'icons',
			sprite: { mode: 'inline' },
			selection: 'all',
		});
		const hook = plugin.transformIndexHtml as any;
		const result = await hook.handler.call(plugin, '<!doctype html><html><body><main /></body></html>');

		expect(result).toContain('id="icon-sprite"');
		expect(result).toContain('icon:local:simple');
		expect(result).toContain('</body>');
	});

	it('does not inject dynamic or embedded sprites', async () => {
		for (const mode of ['dynamic', 'embedded'] as const) {
			const plugin = makePlugin({
				sources: 'icons',
				sprite: { mode },
				selection: 'all',
			});
			const hook = plugin.transformIndexHtml as any;
			const result = await hook.handler.call(plugin, '<html><body></body></html>');
			expect(result).toBeUndefined();
		}
	});

	it('serializes embedded symbol bodies without icon collections', async () => {
		const plugin = makePlugin({
			sources: 'icons',
			sprite: { mode: 'embedded' },
			selection: 'all',
		});
		const load = plugin.load as (this: unknown, id: string) => Promise<string>;

		const result = await load.call(plugin, RESOLVED_VIRTUAL_ID);
		const config = runtimeConfig(result);

		expect(result).toContain('export const runtime = { collections: {},');
		expect(config.sprite).toMatchObject({
			mode: 'embedded',
			symbols: {
				'local:simple': {
					id: 'icon:local:simple',
					viewBox: '0 0 24 24',
					body: expect.stringContaining('<path'),
				},
			},
		});
		expect(config.sprite).not.toHaveProperty('url');
		expect(config.sprite).not.toHaveProperty('ids');
	});
});

describe('createPlugin — icon variants', () => {
	function runtimeConfig(result: string) {
		const match = result.match(/export const config = (\{.*?\});\nexport const runtime = /s);
		expect(match).not.toBeNull();
		return JSON.parse(match![1]!);
	}

	it('serializes variant mappings and auto-includes targets', async () => {
		const plugin = makePlugin({
			sources: 'icons',
			include: ['simple'],
			variants: { fill: { simple: 'monochrome' } },
		});
		const load = plugin.load as (this: unknown, id: string) => Promise<string>;

		const result = await load.call(plugin, RESOLVED_VIRTUAL_ID);
		const config = runtimeConfig(result);

		expect(config.variants).toEqual({ fill: { simple: 'monochrome' } });
		expect(result).toContain('monochrome');
	});

	it('fails when a selected base variant target is not loaded', async () => {
		const plugin = makePlugin({
			sources: 'icons',
			include: ['simple'],
			variants: { fill: { simple: 'missing' } },
		});
		const load = plugin.load as (this: unknown, id: string) => Promise<string>;

		await expect(load.call(plugin, RESOLVED_VIRTUAL_ID)).rejects.toThrow(/targets "missing".*not loaded/);
	});

	it('includes both base and variant target symbols in the inline sprite', async () => {
		const plugin = makePlugin({
			sources: 'icons',
			include: ['simple'],
			variants: { fill: { simple: 'monochrome' } },
			sprite: { mode: 'inline' },
		});
		const hook = plugin.transformIndexHtml as any;

		const result = await hook.handler.call(plugin, '<!doctype html><html><body></body></html>');

		expect(result).toContain('icon:local:simple');
		expect(result).toContain('icon:local:monochrome');
	});
});
