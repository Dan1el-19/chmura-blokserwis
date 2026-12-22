import { chromium, type FullConfig } from 'playwright/test';

// Vite answers its URL before it has compiled the page, so the first test would
// otherwise spend its assertion timeout on a cold start.
export default async function warmUp(config: FullConfig): Promise<void> {
	const { baseURL, launchOptions } = config.projects[0].use;
	const browser = await chromium.launch(launchOptions);
	try {
		const page = await browser.newPage({ baseURL });
		await page.goto('/wyceny/warm-up', { waitUntil: 'networkidle', timeout: 60_000 });
	} finally {
		await browser.close();
	}
}
