<script lang="ts">
	import Skeleton from '../ui/Skeleton.svelte';
</script>

<Skeleton label="Wczytuję…" class="grid max-w-[900px] gap-5 pt-5 desk:grid-cols-3 desk:px-2.5 desk:pt-2">
	{#each { length: 3 }}<div class="h-[100px] rounded-2xl bg-fill"></div>{/each}
</Skeleton>
