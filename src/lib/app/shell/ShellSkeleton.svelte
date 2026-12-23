<script lang="ts">
	import Logo from '../ui/Logo.svelte';
	import RowsSkeleton from '../ui/RowsSkeleton.svelte';
</script>

<!-- The outline of `Shell` until the session is known. Only CSS picks the layout, because the server draws it too. -->
<div class="flex min-h-dvh flex-col desk:flex-row">
	<div
		class="phone-bar shrink-0 bg-panel px-5 desk:h-dvh desk:w-[264px] desk:items-start desk:border-r desk:border-line desk:px-6 desk:pt-[25px]"
	>
		<Logo />
	</div>
	<div class="min-w-0 grow px-5 pt-2.5 desk:px-[18px] desk:pt-[134px]">
		<RowsSkeleton kind="files" label="Wczytuję…" />
	</div>
</div>
