<script lang="ts" generics="Value extends string | number">
	import { onDestroy } from 'svelte';
	import { Droplet, type Box } from './droplet.svelte.js';

	type Props = {
		label: string;
		options: { value: Value; label: string; disabled?: boolean }[];
		value: Value;
		onchange: (value: Value) => void;
		/** Takes the whole width also on the desktop. */
		wide?: boolean;
	};
	let { label, options, value, onchange, wide = false }: Props = $props();

	/** A finger moved less than this still taps. */
	const TAP = 6;

	const name = $props.id();
	const droplet = new Droplet();
	onDestroy(() => droplet.stop());

	/** Like the radio itself, changes before the page passes the new `value`. */
	let chosen = $derived(value);
	/** The option under the finger; chosen only when the finger goes up. */
	let held = $state.raw<Value>();
	const active = $derived(held ?? chosen);

	let boxes = $state.raw<Box[]>([]);
	const box = $derived(boxes[options.findIndex((option) => option.value === active)]);
	$effect(() => {
		if (box) droplet.moveTo(box);
	});

	let press: { id: number; x: number; grip: number; dragged: boolean } | undefined;
	let byPointer = false;

	function measure(track: HTMLElement) {
		void options.length;
		const labels = [...track.querySelectorAll('label')];
		const observer = new ResizeObserver(() => {
			boxes = labels.map((item) => ({
				center: item.offsetLeft + item.offsetWidth / 2,
				width: item.offsetWidth,
				height: item.offsetHeight
			}));
			if (box) droplet.place(box, track.offsetWidth);
		});
		for (const item of [track, ...labels]) observer.observe(item);
		return () => observer.disconnect();
	}

	function down(event: PointerEvent & { currentTarget: HTMLElement }) {
		if (press) return;
		byPointer = false;
		const item = (event.target as Element).closest('label');
		if (!item || !event.isPrimary || event.button !== 0 || !boxes.length) return;
		const index = [...event.currentTarget.querySelectorAll('label')].indexOf(item);
		if (options[index].disabled) return;
		byPointer = true;
		item.setPointerCapture(event.pointerId);
		press = {
			id: event.pointerId,
			x: event.clientX,
			grip: event.clientX - event.currentTarget.getBoundingClientRect().left - boxes[index].center,
			dragged: false
		};
		held = options[index].value;
		droplet.hold();
	}

	function move(event: PointerEvent & { currentTarget: HTMLElement }) {
		if (event.pointerId !== press?.id) return;
		press.dragged ||= Math.abs(event.clientX - press.x) > TAP;
		if (!press.dragged) return;
		const wanted = event.clientX - event.currentTarget.getBoundingClientRect().left - press.grip;
		const center = Math.min(Math.max(wanted, boxes[0].center), boxes[boxes.length - 1].center);
		const distances = boxes.map((item, index) => (options[index]?.disabled ? Infinity : Math.abs(item.center - center)));
		held = options[distances.indexOf(Math.min(...distances))]?.value;
		droplet.follow(center);
	}

	function up(event: PointerEvent & { currentTarget: HTMLElement }) {
		if (event.pointerId !== press?.id) return;
		const area = event.currentTarget.getBoundingClientRect();
		const inside =
			event.clientX >= area.left && event.clientX <= area.right && event.clientY >= area.top && event.clientY <= area.bottom;
		if (press.dragged || inside) {
			const radio = event.currentTarget.querySelectorAll('input')[options.findIndex((option) => option.value === held)];
			radio?.focus({ preventScroll: true });
			radio?.click();
		}
		finish(event);
	}

	function finish(event: PointerEvent) {
		if (event.pointerId !== press?.id) return;
		press = undefined;
		held = undefined;
		droplet.release();
	}
</script>

<!-- The radios inside take the keyboard; the group only follows the finger. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_interactive_supports_focus -->
<div
	role="radiogroup"
	aria-label={label}
	class={[
		'relative flex touch-pan-y touch-pinch-zoom rounded-[13px] bg-hover p-[3px] inset-ring inset-ring-line select-none [-webkit-touch-callout:none]',
		!wide && 'desk:inline-flex'
	]}
	onpointerdown={down}
	onpointermove={move}
	onpointerup={up}
	onpointercancel={finish}
	onlostpointercapture={finish}
	onclick={(event) => {
		// `up` has already chosen; a click without a pointer has no `detail`.
		if (byPointer && event.detail) event.preventDefault();
	}}
	{@attach measure}
>
	{#if droplet.shape && box}
		{const { left, width, height, radius, lift } = $derived(droplet.shape)}
		<div
			aria-hidden="true"
			data-lift={lift.toFixed(2)}
			class="pointer-events-none absolute top-1/2 left-0 will-change-transform"
			style:width="{width}px"
			style:height="{height}px"
			style:transform="translate({left}px, -50%)"
		>
			<div class="absolute inset-0 bg-fill" style:border-radius="{radius}px" style:opacity={1 - lift}></div>
			<div
				class="absolute inset-0 bg-glass shadow-drop ring-1 ring-edge inset-ring inset-ring-glint"
				style:border-radius="{radius}px"
				style:opacity={lift}
			></div>
		</div>
	{/if}
	{#each options as option (option.value)}
		<!-- The hidden bold copy keeps the width, so choosing does not move the other options. -->
		<label
			data-label={option.label}
			class={[
				'relative grid min-h-11 grow basis-0 content-center justify-items-center rounded-[10px] px-1 text-center font-medium after:invisible after:h-0 after:overflow-hidden after:font-semibold after:content-[attr(data-label)] has-focus-visible:outline-2 has-focus-visible:outline-focus motion-safe:transition-colors desk:min-h-[34px] desk:basis-auto desk:px-4',
				option.disabled ? 'cursor-default opacity-50' : 'cursor-pointer',
				option.value === active ? 'font-semibold text-ink' : 'text-muted',
				!boxes.length && 'has-checked:bg-fill'
			]}
		>
			<input
				type="radio"
				{name}
				class="sr-only top-1/2 left-1/2"
				checked={option.value === value}
				disabled={option.disabled}
				onchange={() => {
					chosen = option.value;
					onchange(option.value);
				}}
			/>
			{option.label}
		</label>
	{/each}
</div>
