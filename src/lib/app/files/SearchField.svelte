<script lang="ts">
	import { MagnifyingGlass, X } from 'phosphor-svelte';
	import { onDestroy } from 'svelte';
	import { afterNavigate, goto } from '$app/navigation';
	import { page } from '$app/state';
	import { currentView, searchHref } from '../paths.js';
	import { isForPage } from '../shortcuts.js';

	/** On the phone the field sits in the header and has its own way to close. */
	let { phone = false, onclose }: { phone?: boolean; onclose?: () => void } = $props();

	const PAUSE = 250;
	const inUrl = () => page.url.searchParams.get('szukaj') ?? '';

	let input: HTMLInputElement;
	let text = $state(inUrl());
	let sent = inUrl();
	let timer: ReturnType<typeof setTimeout> | undefined;

	const label = $derived(
		page.url.searchParams.has('folder')
			? 'Szukaj w tym folderze'
			: currentView(page.url.pathname) === 'personal'
				? 'Szukaj w plikach prywatnych'
				: 'Szukaj w plikach wspólnych'
	);

	// Follows links and Back, but never overwrites what is being typed.
	afterNavigate(() => {
		if (inUrl() === sent) return;
		clearTimeout(timer);
		text = sent = inUrl();
	});
	onDestroy(() => clearTimeout(timer));

	function send() {
		clearTimeout(timer);
		if (text.trim() === sent) return;
		sent = text.trim();
		void goto(searchHref(page.url, sent), { replace: true, reset: false });
	}

	function oninput() {
		clearTimeout(timer);
		timer = setTimeout(send, text.trim() ? PAUSE : 0);
	}

	function clear() {
		text = '';
		send();
		if (onclose) onclose();
		else input.focus();
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.key === 'Enter') send();
		else if (event.key === 'Escape' && (text || phone)) {
			event.preventDefault();
			clear();
		}
	}

	function onPageKey(event: KeyboardEvent) {
		if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || !isForPage(event)) return;
		event.preventDefault();
		input.focus();
	}
</script>

<svelte:window onkeydown={onPageKey} />

<search class={['flex min-w-0 grow items-center', phone ? 'gap-1' : 'max-w-[488px]']}>
	<label
		class={[
			'flex min-w-0 grow items-center text-muted focus-within:outline-2 focus-within:outline-focus',
			phone
				? 'h-11 gap-2.5 rounded-[14px] bg-fill px-3.5'
				: 'h-10 gap-[11px] rounded-xl pr-1.5 pl-3.5 inset-ring inset-ring-line'
		]}
	>
		<MagnifyingGlass size={phone ? 18 : 16} weight="bold" class="shrink-0" aria-hidden="true" />
		<input
			bind:this={input}
			bind:value={text}
			{oninput}
			{onkeydown}
			type="search"
			aria-label={label}
			placeholder={label}
			maxlength="120"
			autocomplete="off"
			enterkeyhint="search"
			class={[
				'h-full min-w-0 grow bg-transparent text-ink outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:hidden',
				phone && 'text-base'
			]}
		/>
		{#if !phone}
			{#if text}
				<button
					type="button"
					aria-label="Wyczyść szukanie"
					onclick={clear}
					class="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg hover:bg-fill"
				>
					<X size={14} weight="bold" aria-hidden="true" />
				</button>
			{:else}
				<kbd class="mr-2 rounded-[5px] px-[5px] font-sans text-xs leading-[1.125rem] inset-ring inset-ring-line" aria-hidden="true">/</kbd>
			{/if}
		{/if}
	</label>
	{#if phone}
		<button
			type="button"
			aria-label="Zamknij szukanie"
			onclick={clear}
			class="grid size-11 shrink-0 cursor-pointer place-items-center rounded-[14px] hover:bg-fill"
		>
			<X size={20} weight="bold" aria-hidden="true" />
		</button>
	{/if}
</search>
