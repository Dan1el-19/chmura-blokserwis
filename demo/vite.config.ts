import tailwindcss from '@tailwindcss/vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const here = (name: string) => resolve(import.meta.dirname, name);
export default defineConfig({
	root: import.meta.dirname,
	base: './',
	plugins: [tailwindcss(), svelte({ configFile: false, compilerOptions: { experimental: { async: true }, runes: ({ filename }: { filename: string }) => (filename.includes('node_modules') ? undefined : true) } } as never)],
	resolve: {
		alias: [
			{ find: '$app/state', replacement: here('state.svelte.ts') },
			{ find: '$app/navigation', replacement: here('navigation.ts') },
			{ find: '$app/paths', replacement: here('paths.ts') },
			{ find: '$app/env/public', replacement: here('env.ts') },
			{ find: /^.*\/files\/pdf\.js$|^\.\/pdf\.js$/, replacement: here('pdf-stub.ts') }
		]
	},
	build: { outDir: here('out'), emptyOutDir: true, assetsInlineLimit: 1e8, cssCodeSplit: false, target: 'es2022', rollupOptions: { output: { codeSplitting: false } } }
});
