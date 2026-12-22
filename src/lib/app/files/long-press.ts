const HOLD_MS = 500;
const MOVED_PX = 10;

/** Runs after a finger rests on the element. Scrolling cancels it, and the tap that ends it does nothing else. */
export function longPress(run: () => void) {
	return (element: HTMLElement) => {
		let timer: ReturnType<typeof setTimeout> | undefined;
		let start = { x: 0, y: 0 };
		let held = false;

		const cancel = () => clearTimeout(timer);
		const down = (event: PointerEvent) => {
			cancel();
			held = false;
			if (event.pointerType !== 'touch') return;
			start = { x: event.clientX, y: event.clientY };
			timer = setTimeout(() => {
				held = true;
				run();
			}, HOLD_MS);
		};
		const move = (event: PointerEvent) => {
			if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > MOVED_PX) cancel();
		};
		const click = (event: MouseEvent) => {
			if (!held) return;
			held = false;
			event.preventDefault();
			event.stopPropagation();
		};
		const menu = (event: Event) => {
			// The browser's own menu for a held link.
			if ((event as PointerEvent).pointerType === 'touch') event.preventDefault();
		};

		const controller = new AbortController();
		const { signal } = controller;
		element.addEventListener('pointerdown', down, { signal });
		element.addEventListener('pointermove', move, { signal });
		element.addEventListener('pointerup', cancel, { signal });
		element.addEventListener('pointercancel', cancel, { signal });
		element.addEventListener('contextmenu', menu, { signal });
		element.addEventListener('click', click, { signal, capture: true });
		return () => {
			cancel();
			controller.abort();
		};
	};
}
