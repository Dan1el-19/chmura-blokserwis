import base from './playwright.config.js';
import { defineConfig, devices } from 'playwright/test';
export default defineConfig({ ...base, testDir: './diag', timeout: 90_000, workers: 4, reporter: 'line', projects: [
	{ name: 'chromium', use: { ...devices['Desktop Chrome'] } },
	{ name: 'firefox', use: { ...devices['Desktop Firefox'] } },
	{ name: 'webkit', use: { ...devices['Desktop Safari'] } },
	{ name: 'pixel', use: { ...devices['Pixel 7'], defaultBrowserType: 'chromium' } },
	{ name: 'iphone', use: { ...devices['iPhone 13'] } }
] });
