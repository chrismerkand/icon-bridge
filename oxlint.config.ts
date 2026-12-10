import { defineConfig } from 'oxlint';

export default defineConfig({
	plugins: [
		'eslint',
		'typescript',
		'unicorn',
		'oxc',
		'import',
		'jsdoc',
		'jsx-a11y',
		'node',
		'promise',
		'vitest',
		'react',
		'vue',
	],
	jsPlugins: ['eslint-plugin-solid'],
});
