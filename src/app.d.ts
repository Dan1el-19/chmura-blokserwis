import type { Clerk } from '@clerk/clerk-js';

// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	interface Window {
		Clerk?: Clerk;
	}

	interface Env extends Cloudflare.Env {
		ASSETS: Fetcher;
		PUBLIC_CLERK_PUBLISHABLE_KEY: string;
		PUBLIC_CLOUD_API_URL: string;
		PUBLIC_QUOTES_API_URL: string;
	}

	namespace App {
		interface Platform {
			env: Env;
			ctx: ExecutionContext;
			caches: CacheStorage;
			cf?: IncomingRequestCfProperties
		}

		// interface Error {}
		// interface Locals {}
		// interface PageData {}
		interface PageState {
			/** The file open in the preview. */
			podglad?: string;
			/** The preview is enlarged to the whole screen. */
			zoom?: true;
		}
	}
}

export {};
