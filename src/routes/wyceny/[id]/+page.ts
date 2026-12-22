import { redirect } from '@sveltejs/kit';

// Quotes return in stage 6. The route stays because `src/lib/quotes` links to it.
export function load(): never {
	redirect(307, '/');
}
