import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';
import { afterEach, describe, expect, it } from 'vitest';

import { createPlugin } from '../../src/vite-plugin-astro-icon.js';

const logger = {
	info() {},
	warn() {},
	error() {},
	debug() {},
	fork() {
		return this;
	},
};

const tempDirs: string[] = [];

async function fixtureApp() {
	const dir = await mkdtemp(join(process.cwd(), 'tests/.tmp-static-vite-'));
	tempDirs.push(dir);

	await mkdir(join(dir, 'src/icons'), { recursive: true });
	await writeFile(
		join(dir, 'src/icons/check.svg'),
		'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
	);
	await writeFile(
		join(dir, 'src/icons/filled.svg'),
		'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5" fill="currentColor"/></svg>',
	);
	await writeFile(
		join(dir, 'index.html'),
		'<!doctype html><html><body><script type="module" src="/src/main.ts"></script></body></html>',
	);
	await writeFile(join(dir, 'src/main.ts'), 'import { runtime } from "virtual:icon-bridge"; console.log(runtime);');

	return dir;
}

async function buildApp(
	dir: string,
	sprite: Record<string, unknown>,
	options: { include?: string[]; variants?: Record<string, Record<string, string>> } = {},
) {
	const plugin = createPlugin(
		{
			sources: ['src/icons'],
			include: options.include ?? ['local:check'],
			selection: 'listed',
			variants: options.variants,
			sprite,
		},
		{
			root: pathToFileURL(dir),
			logger,
			typesFile: '.icon-bridge/icon.d.ts',
		},
	);

	await build({
		root: dir,
		logLevel: 'silent',
		plugins: [plugin],
		build: {
			outDir: join(dir, 'dist'),
			emptyOutDir: true,
		},
	});
}

afterEach(async () => {
	await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe('static sprite Vite build', () => {
	it('injects the inline sprite and ships no icon bodies', async () => {
		const dir = await fixtureApp();
		await buildApp(dir, { mode: 'inline' });

		const html = await readFile(join(dir, 'dist/index.html'), 'utf8');
		expect(html).toContain('id="icon-sprite"');
		expect(html).toContain('icon:local:check');

		const assets = await readdir(join(dir, 'dist/assets'));
		const js = await readFile(join(dir, 'dist/assets', assets[0]!), 'utf8');
		expect(js).toContain('collections:{}');
		expect(js).not.toContain('<path');
	});

	it('includes variant targets in the inline sprite', async () => {
		const dir = await fixtureApp();
		await buildApp(
			dir,
			{ mode: 'inline' },
			{ include: ['local:check'], variants: { fill: { 'local:check': 'local:filled' } } },
		);

		const html = await readFile(join(dir, 'dist/index.html'), 'utf8');
		expect(html).toContain('icon:local:check');
		expect(html).toContain('icon:local:filled');
	});

	it('embeds symbol bodies in the runtime without HTML or an asset', async () => {
		const dir = await fixtureApp();
		await buildApp(dir, { mode: 'embedded' });

		const html = await readFile(join(dir, 'dist/index.html'), 'utf8');
		expect(html).not.toContain('id="icon-sprite"');

		const files = await readdir(join(dir, 'dist'));
		expect(files.some((file) => /^icons\.[a-f0-9]+\.svg$/.test(file))).toBe(false);

		const assets = await readdir(join(dir, 'dist/assets'));
		const js = await readFile(join(dir, 'dist/assets', assets[0]!), 'utf8');
		expect(js).toContain('collections:{}');
		expect(js).toContain('mode:"embedded"');
		expect(js).toContain('icon:local:check');
		expect(js).toContain('<path');
	});
});
