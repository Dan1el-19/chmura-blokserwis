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
		<ul aria-label="Karty" class="grid gap-3 pt-5 desk:grid-cols-[repeat(auto-fill,minmax(260px,1fr))] desk:px-2.5 desk:pt-2">
			{#each CARDS as { id, name, about, icon: Icon } (id)}
				<li>
					<a href={adminHref(id)} class="press flex h-full min-h-[76px] items-center gap-4 rounded-[20px] bg-panel p-4 inset-ring inset-ring-line hover:bg-hover">
						<span class="shrink-0 text-folder" aria-hidden="true"><Icon size={30} weight="duotone" /></span>
						<span class="min-w-0">
							<span class="block font-semibold">{name}</span>
							<span class="block text-[0.875rem] leading-snug text-muted">{about}</span>
						</span>
					</a>
				</li>
			{/each}
		</ul>
	</AdminGate>
</div>
