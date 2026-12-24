<script lang="ts">
	import { adminHref } from '../paths.js';
	import PageHeading from '../shell/PageHeading.svelte';
	import { getScreens } from '../shell/screens.js';
	import AdminGate from './AdminGate.svelte';
	import { CARDS } from './cards.js';

	const screens = getScreens();
</script>

<PageHeading name="Administracja" />

<div {@attach screens.show({ path: ['admin'] })}>
	<AdminGate>
		<ul aria-label="Karty" class="grid gap-3 pt-5 desk:grid-cols-[repeat(auto-fill,minmax(300px,1fr))] desk:gap-4 desk:px-2.5 desk:pt-2">
			{#each CARDS as { id, name, about, icon: Icon } (id)}
				<li>
					<a href={adminHref(id)} class="press flex h-full min-h-[108px] items-center gap-5 rounded-3xl bg-panel p-5 inset-ring inset-ring-line hover:bg-hover desk:min-h-[200px] desk:flex-col desk:items-start desk:justify-between desk:p-6">
						<span class="shrink-0 text-folder" aria-hidden="true"><Icon size={48} weight="duotone" /></span>
						<span class="min-w-0">
							<span class="block text-[1.25rem] leading-snug font-semibold tracking-[-0.01em]">{name}</span>
							<span class="mt-0.5 block leading-snug text-muted">{about}</span>
						</span>
					</a>
				</li>
			{/each}
		</ul>
	</AdminGate>
</div>
