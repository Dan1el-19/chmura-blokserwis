import { defineConfig, devices } from 'playwright/test';

export default defineConfig({
	testDir: './e2e',
	testMatch: ['quotes-layout.spec.ts', 'quotes-v2-layout.spec.ts'],
	use: { baseURL: 'http://127.0.0.1:3100', trace: 'retain-on-failure', screenshot: 'only-on-failure' },
	projects: [{ name: 'mobile', use: { ...devices['Pixel 7'], defaultBrowserType: 'chromium' } }],
	webServer: {
		// The built app loads in a few files; the dev server sends hundreds of modules per test.
		command: 'pnpm exec vite build --mode e2e && pnpm exec vite preview --host 127.0.0.1 --port 3100 --strictPort',
		timeout: 180_000,
		url: 'http://127.0.0.1:3100',
		reuseExistingServer: false,
		env: {
			PUBLIC_CLERK_PUBLISHABLE_KEY: 'pk_test_b3JnYW5pYy1nb3NoYXdrLTg2LmNsZXJrLmFjY291bnRzLmRldiQ',
			PUBLIC_CLOUD_API_URL: 'http://localhost:8787',
			PUBLIC_QUOTES_API_URL: 'http://localhost:8788'
		}
	}
});
