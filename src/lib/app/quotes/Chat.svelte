<script lang="ts">
	import { PaperPlaneTilt } from 'phosphor-svelte';
	import type { QuoteAssistant } from '#lib/quotes/assistant.svelte.js';
	import Button from '../ui/Button.svelte';
	import Disclosure from '../ui/Disclosure.svelte';
	import { bareField } from '../ui/field.js';
	import Markdown from './Markdown.svelte';

	let { assistant, disabled }: { assistant: QuoteAssistant; disabled: boolean } = $props();

	let text = $state('');
	const latest = $derived(assistant.active ? undefined : assistant.messages.at(-1));

	async function send() {
		const message = text.trim();
		if (!message || disabled) return;
		// Typing can go on while the message is on its way.
		if ((await assistant.send(message)) && text.trim() === message) text = '';
	}
</script>

<section aria-label="Rozmowa z asystentem">
	{#if latest?.role === 'assistant'}
		<div class="pb-4 text-muted"><Markdown text={latest.text} /></div>
	{/if}
	{#if assistant.messages.length > 1}
		<Disclosure label="Cała rozmowa">
			<ul class="grid gap-3">
				{#each assistant.messages as message (message.id)}
					<li class={message.role === 'user' ? 'ml-6 rounded-2xl bg-fill px-4 py-2.5' : 'text-muted'}>
						<span class="sr-only">{message.role === 'user' ? 'Ty:' : 'Asystent:'}</span>
						<Markdown text={message.text} />
					</li>
				{/each}
			</ul>
		</Disclosure>
	{/if}
	<form
		class="grid gap-[7px] pt-1"
		onsubmit={(event) => {
			event.preventDefault();
			void send();
		}}
	>
		<label for="wiadomosc" class="text-sm text-muted">Co chcesz zmienić?</label>
		<div class="flex items-end gap-2">
			<textarea
				id="wiadomosc"
				rows="1"
				maxlength="4000"
				placeholder="Np. skróć opis zakresu"
				bind:value={text}
				class={[bareField, 'field-sizing-content max-h-60 min-h-11 grow resize-none px-3.5 py-2.5 leading-[1.45] placeholder:text-muted']}
			></textarea>
			<Button
				type="submit"
				aria-label="Wyślij wiadomość"
				disabled={disabled || !text.trim()}
				class="size-11! shrink-0 rounded-[14px]! px-0!"
			>
				<PaperPlaneTilt size={18} weight="bold" aria-hidden="true" />
			</Button>
		</div>
	</form>
</section>
