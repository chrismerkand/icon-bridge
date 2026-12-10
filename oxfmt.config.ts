import { defineConfig } from 'oxfmt';

export default defineConfig({
	singleQuote: true,
	printWidth: 120,
	useTabs: true,
	bracketSpacing: true,
	sortImports: {
		groups: [
			'type-import',
			['value-builtin', 'value-external'],
			'type-internal',
			'value-internal',
			['type-parent', 'type-sibling', 'type-index'],
			['value-parent', 'value-sibling', 'value-index'],
			'unknown',
		],
	},
	ignorePatterns: [
		'**/node_modules/**',
		'**/dist/**',
		'**/.astro/**',
		'**/.icon-bridge/**',
		'**/coverage/**',
		'.github/**',
		'pnpm-lock.yaml',
		// oxfmt does not yet recognize `oxfmt-ignore`; keep this file unformatted
		// so its FileTree directives are preserved.
		'apps/docs/src/content/docs/guides/customization.mdx',
	],
});
