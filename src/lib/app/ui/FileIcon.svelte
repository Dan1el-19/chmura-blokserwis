<script lang="ts" module>
	const PAGE = 'M4 3.5A1.5 1.5 0 0 1 5.5 2H12l4.5 4.5v10A1.5 1.5 0 0 1 15 18H5.5A1.5 1.5 0 0 1 4 16.5Z';
	const CARD =
		'M3.7 3.8h12.6A1.7 1.7 0 0 1 18 5.5v9a1.7 1.7 0 0 1-1.7 1.7H3.7A1.7 1.7 0 0 1 2 14.5v-9a1.7 1.7 0 0 1 1.7-1.7Z';

	// Full class names, so Tailwind finds them.
	const KINDS = {
		pdf: { color: 'text-file-pdf', body: PAGE, lines: 'M7 9.6h6.5M7 12.2h6.5M7.2 15.2c1-1.4 1.6-1.2 1.8-.4s1 .6 1.7-.2' },
		doc: { color: 'text-file-doc', body: PAGE, lines: 'M7 9.6h6.5M7 12.2h6.5M7 14.8h4' },
		sheet: { color: 'text-file-sheet', body: PAGE, lines: 'M7 9.4h6.5v5.6H7ZM7 12.2h6.5M10.2 9.4V15' },
		text: { color: 'text-file-text', body: PAGE, lines: 'M7 9.8h6.5M7 12.4h3.6' },
		archive: {
			color: 'text-file-text',
			body: CARD,
			lines: 'M8.9 5.5H10M10 7.4h1.1M8.9 9.3H10M8.9 11.5h2.2v2.6H8.9Z'
		},
		other: { color: 'text-file-text', body: PAGE, lines: '' },
		dwg: { color: 'text-file-dwg', body: CARD, lines: 'M5 6.8h10v6.4H5ZM9.4 6.8v2.4M9.4 13.2v-1.6M9.4 9.4H7.6' },
		video: { color: 'text-file-video', body: CARD, lines: '' },
		image: { color: 'text-file-image', body: CARD, lines: 'm4.6 13.6 3.5-4 2.6 2.8 1.6-1.7 3.1 2.9' }
	};
	type Kind = keyof typeof KINDS;

	const EXTENSIONS: Record<Kind, string> = {
		pdf: 'pdf',
		doc: 'doc docx odt rtf',
		sheet: 'xls xlsx xlsm ods csv',
		dwg: 'dwg dxf dwf rvt ifc skp',
		video: 'mp4 mov avi mkv webm m4v',
		image: 'jpg jpeg png gif webp avif heic svg bmp tif tiff',
		text: 'txt md log xml json',
		archive: 'zip rar 7z tar gz tgz bz2 xz',
		other: ''
	};
	const KIND_BY_EXTENSION = new Map(
		(Object.keys(EXTENSIONS) as Kind[]).flatMap((kind) =>
			EXTENSIONS[kind].split(' ').map((extension) => [extension, kind] as const)
		)
	);

	function kindOf(name: string): Kind {
		const dot = name.lastIndexOf('.');
		return (dot > 0 && KIND_BY_EXTENSION.get(name.slice(dot + 1).toLowerCase())) || 'other';
	}
</script>

<script lang="ts">
	let { name, folder, size = 25 }: { name: string; folder: boolean; size?: number } = $props();

	const kind = $derived(kindOf(name));
	const shape = $derived(KINDS[kind]);
</script>

<svg
	width={size}
	height={size}
	viewBox="0 0 20 20"
	fill="none"
	aria-hidden="true"
	class={['block shrink-0', folder ? 'text-folder' : shape.color]}
>
	{#if folder}
		<path
			d="M2 5.4A1.6 1.6 0 0 1 3.6 3.8h3.7l2 2h7.1A1.6 1.6 0 0 1 18 7.4v7.2a1.6 1.6 0 0 1-1.6 1.6H3.6A1.6 1.6 0 0 1 2 14.6Z"
			fill="currentColor"
			opacity=".45"
		/>
		<path
			d="M2 9.6A1.4 1.4 0 0 1 3.4 8.2h13.2A1.4 1.4 0 0 1 18 9.6v5a1.6 1.6 0 0 1-1.6 1.6H3.6A1.6 1.6 0 0 1 2 14.6Z"
			fill="currentColor"
		/>
	{:else}
		<path d={shape.body} fill="currentColor" opacity=".3" />
		{#if shape.body === PAGE}
			<path d="M12 2v3a1.5 1.5 0 0 0 1.5 1.5h3Z" fill="currentColor" opacity=".75" />
		{/if}
		{#if kind === 'video'}
			<path d="M8.4 7.2v5.6l4.6-2.8Z" fill="currentColor" />
		{/if}
		<g stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">
			<path d={shape.lines} />
			{#if kind === 'image'}<path d="M13.4 7.4h.01" stroke-width="2.2" />{/if}
		</g>
	{/if}
</svg>
