import { onMount } from 'svelte';
import { after, goto } from './state.svelte.js';
export { goto };
export function afterNavigate(run: (n: never) => void) {
	onMount(() => {
		after.add(run as never);
		return () => after.delete(run as never);
	});
}
export const beforeNavigate = () => {};
export const onNavigate = () => {};
export const refreshAll = async () => {};
export const replaceState = () => {};
