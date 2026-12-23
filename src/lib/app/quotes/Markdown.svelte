<script lang="ts">
	/** Text from the assistant. HTML inside it stays plain text. */
	let { text }: { text: string } = $props();

	const TOKENS = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;
	const LINK = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/;
	const BULLET = /^\s*[-*+]\s+/;
	const NUMBER = /^\s*\d+[.)]\s+/;
	const HEADING = /^#{1,6}\s+/;

	const blocks = $derived(text.replace(/\r\n/g, '\n').split(/\n\s*\n/).map((block) => block.split('\n').filter((line) => line.trim())));
</script>

{#snippet content(value: string)}
	{#each value.split(TOKENS).filter(Boolean) as token, index (index)}
		{const link = $derived(LINK.exec(token))}
		{#if link}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- an address outside the app -->
			<a href={link[2]} target="_blank" rel="noopener noreferrer" class="text-link underline underline-offset-2">{link[1]}</a>
		{:else if token.length > 4 && token.startsWith('**') && token.endsWith('**')}<strong class="font-semibold">{token.slice(2, -2)}</strong>
		{:else if token.length > 2 && token.startsWith('`') && token.endsWith('`')}<code>{token.slice(1, -1)}</code>
		{:else if token.length > 2 && token.startsWith('*') && token.endsWith('*')}<em>{token.slice(1, -1)}</em>
		{:else}{token}{/if}
	{/each}
{/snippet}

<div class="grid max-w-[66ch] gap-2 leading-normal wrap-anywhere">
	{#each blocks as lines, index (index)}
		{#if lines.length && lines.every((line) => BULLET.test(line))}
			<ul class="list-disc pl-5">
				{#each lines as line, item (item)}<li>{@render content(line.replace(BULLET, ''))}</li>{/each}
			</ul>
		{:else if lines.length && lines.every((line) => NUMBER.test(line))}
			<ol class="list-decimal pl-5">
				{#each lines as line, item (item)}<li>{@render content(line.replace(NUMBER, ''))}</li>{/each}
			</ol>
		{:else}
			{#each lines as line, item (item)}
				<p class={HEADING.test(line) ? 'font-semibold' : undefined}>{@render content(line.replace(HEADING, ''))}</p>
			{/each}
		{/if}
	{/each}
</div>
