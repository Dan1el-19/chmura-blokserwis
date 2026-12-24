<script lang="ts">
	import { createQuery } from '@tanstack/svelte-query';
	import { getAccount } from '../../auth/session.svelte.js';
	import { usersOptions, type User } from '../../data/admin.js';
	import CardQuery from '../CardQuery.svelte';

	const account = getAccount();
	const users = createQuery(() => usersOptions(account));

	const time = new Intl.DateTimeFormat('pl-PL', { dateStyle: 'medium', timeStyle: 'short' });
	const byName = new Intl.Collator('pl');
	const nameOf = (user: User) => user.fullName || user.email || 'Bez nazwy';
	const STATUSES: Record<string, string> = { disabled: 'Konto wyłączone', deleted: 'Konto usunięte' };

	const activity = ({ lastSeenAt, appVersion }: User) =>
		[lastSeenAt ? `Ostatnio ${time.format(new Date(lastSeenAt))}` : 'Bez aplikacji na telefonie', appVersion && `wersja ${appVersion}`]
			.filter(Boolean)
			.join(', ');
</script>

<section class="pt-5 desk:px-2.5 desk:pt-2" aria-labelledby="osoby">
	<h2 id="osoby" class="text-[1.0625rem] font-semibold">Osoby w aplikacji</h2>
	<p class="mt-1 mb-2 max-w-[62ch] leading-normal text-muted">Tylko podgląd. Konta i role zmienia się w Clerk.</p>
	<CardQuery query={users}>
		{#snippet children(data)}
			<ul class="max-w-[760px]">
				{#each data.toSorted((a, b) => byName.compare(nameOf(a), nameOf(b))) as user (user.userId)}
					<li class="border-b border-line py-3">
						<div class="flex items-baseline justify-between gap-3">
							<p class="min-w-0 truncate font-medium" title={nameOf(user)}>{nameOf(user)}</p>
							{#if user.role === 'admin'}<p class="shrink-0 text-sm font-medium">Administrator</p>{/if}
						</div>
						{#if user.fullName && user.email}<p class="truncate text-sm text-muted" title={user.email}>{user.email}</p>{/if}
						<p class="text-sm text-muted">{activity(user)}</p>
						{#if user.status !== 'active'}<p class="text-sm text-danger">{STATUSES[user.status] ?? user.status}</p>{/if}
					</li>
				{:else}
					<li class="text-muted">Nikogo tu jeszcze nie ma.</li>
				{/each}
			</ul>
		{/snippet}
	</CardQuery>
</section>
