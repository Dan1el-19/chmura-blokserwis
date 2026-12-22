import { bindings, defineConfig } from 'cf/config';
import { loadEnv } from 'vite';

const production = {
	PUBLIC_CLERK_PUBLISHABLE_KEY: 'pk_live_Y2xlcmsuYXV0aC5ibG9rc2Vyd2lzLnBsJA',
	PUBLIC_QUOTES_API_URL: 'https://api.unisource.pl',
	PUBLIC_CLOUD_API_URL: 'https://api.blokserwis.pl'
};

export default defineConfig(({ mode }) => {
	// Only a production build may carry production addresses. Local development and browser
	// tests take theirs from the shell and `.env`, and get an empty value when one is missing.
	const local = mode && mode !== 'production' ? loadEnv(mode, import.meta.dirname, 'PUBLIC_') : undefined;
	const text = (name: keyof typeof production) =>
		bindings.text(local ? (local[name] ?? '') : production[name]);

	return {
		worker: {
			name: 'chmura-blokserwis',
			compatibilityDate: '2026-10-22',
			compatibilityFlags: ['nodejs_als'],
			workersDev: false,
			previewUrls: false,
			domains: ['chmura.blokserwis.pl'],
			env: {
				PUBLIC_CLERK_PUBLISHABLE_KEY: text('PUBLIC_CLERK_PUBLISHABLE_KEY'),
				PUBLIC_QUOTES_API_URL: text('PUBLIC_QUOTES_API_URL'),
				PUBLIC_CLOUD_API_URL: text('PUBLIC_CLOUD_API_URL'),
				ASSETS: bindings.assets()
			}
		}
	};
});
