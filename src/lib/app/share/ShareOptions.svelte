<script lang="ts">
	import type { ShareLink } from '#lib/gen/unisourcecfl/catalog/v1/catalog_pb.js';
	import Field from '../ui/Field.svelte';
	import { dayOf, savedValues, type Draft, type Problems } from './draft.js';

	type Props = {
		draft: Draft;
		/** Missing while the link is not created yet. */
		link: ShareLink | undefined;
		problems: Problems;
	};
	let { draft = $bindable(), link, problems }: Props = $props();

	const saved = $derived(savedValues(link));
	const locked = $derived(Boolean(link?.hasPassword && !draft.removePassword));
</script>

<div class="grid grid-cols-2 items-start gap-x-3 gap-y-3.5">
	<div>
		<Field
			label="Hasło"
			size="compact"
			type="password"
			autocomplete="new-password"
			maxlength={256}
			placeholder={locked ? 'Ustawione' : 'Bez hasła'}
			bind:value={() => draft.password ?? '', (password) => (draft = { ...draft, password })}
		/>
		{#if locked && !draft.password}
			<button
				type="button"
				class="-mb-2 min-h-11 cursor-pointer text-sm font-medium text-ink underline desk:min-h-9"
				onclick={() => (draft = { ...draft, removePassword: true })}
			>
				Usuń hasło
			</button>
		{/if}
	</div>
	<Field
		label="Limit pobrań"
		size="compact"
		inputmode="numeric"
		autocomplete="off"
		placeholder="Bez limitu"
		error={problems.limit}
		bind:value={() => draft.limit ?? saved.limit, (limit) => (draft = { ...draft, limit })}
	/>
	<Field
		label="Ważny do"
		size="compact"
		type="date"
		min={dayOf(new Date())}
		error={problems.day}
		bind:value={() => draft.day ?? saved.day, (day) => (draft = { ...draft, day })}
	/>
	<Field
		label="Własny adres"
		size="compact"
		autocomplete="off"
		autocapitalize="off"
		spellcheck={false}
		maxlength={64}
		placeholder="Z nazwy pliku"
		error={problems.address}
		note={link && draft.address !== undefined && draft.address !== link.address ? 'Stary adres przestanie działać.' : undefined}
		bind:value={() => draft.address ?? saved.address, (address) => (draft = { ...draft, address })}
	/>
</div>
