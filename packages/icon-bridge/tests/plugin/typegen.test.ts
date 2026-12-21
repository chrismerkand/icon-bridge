import { readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createPlugin } from '../../src/vite-plugin-astro-icon.js';

const FIXTURES_ROOT = new URL('../fixtures/', import.meta.url);
const FIXTURES_DIR = fileURLToPath(FIXTURES_ROOT);
const TYPES_FILE = '.typegen-test/icon.d.ts';
const TYPES_PATH = join(FIXTURES_DIR, TYPES_FILE);

const logger = {
	info: vi.fn(),
	warn: vi.fn(),
	error: vi.fn(),
};

afterEach(async () => {
	await rm(join(FIXTURES_DIR, '.typegen-test'), {
		recursive: true,
		force: true,
	});
});

describe('generated icon types', () => {
	it('writes the global icon-name augmentation', async () => {
		const plugin = createPlugin(
			{ sources: 'icons', selection: 'all' },
			{ root: FIXTURES_ROOT, logger, typesFile: TYPES_FILE },
		);

		await (plugin.load as Function).call(plugin, '\0virtual:icon-bridge');

		const contents = await readFile(TYPES_PATH, 'utf8');

		expect(contents).toContain('interface GeneratedIconNames');
		expect(contents).toContain('"simple": true;');
		expect(contents).toContain('keyof IconBridge.GeneratedIconNames extends never');
		expect(contents).toContain('export const config: import("icon-bridge/runtime").IconBridgeConfig;');
		expect(contents).toContain('export const runtime: import("icon-bridge/runtime").IconRuntime;');
	});

	it('generates variant names and auto-included target icon names', async () => {
		const plugin = createPlugin(
			{
				sources: 'icons',
				include: ['simple'],
				variants: { fill: { simple: 'monochrome' } },
			},
			{ root: FIXTURES_ROOT, logger, typesFile: TYPES_FILE },
		);

		await (plugin.load as Function).call(plugin, '\0virtual:icon-bridge');

		const contents = await readFile(TYPES_PATH, 'utf8');

		expect(contents).toContain('interface GeneratedIconVariants');
		expect(contents).toContain('"fill": true;');
		expect(contents).toContain('"monochrome": true;');
		expect(contents).toContain('export type IconVariant = keyof IconBridge.GeneratedIconVariants extends never');
	});

	it('keeps the string fallback when no collections exist', async () => {
		const plugin = createPlugin({ selection: 'all' }, { root: FIXTURES_ROOT, logger, typesFile: TYPES_FILE });

		await (plugin.load as Function).call(plugin, '\0virtual:icon-bridge');

		const contents = await readFile(TYPES_PATH, 'utf8');

		expect(contents).toContain('interface GeneratedIconNames {');
		expect(contents).not.toContain('": true;');
		expect(contents).toContain('? string');
	});
});
