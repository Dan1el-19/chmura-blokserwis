/** Runs when the element comes close to the visible part, and looks again whenever `count` changes. */
export function loadAhead(count: number, run: () => void) {
	return (element: HTMLElement) => {
		void count;
		const observer = new IntersectionObserver(([{ isIntersecting }]) => isIntersecting && run(), {
			rootMargin: '600px'
		});
		observer.observe(element);
		return () => observer.disconnect();
	};
}
