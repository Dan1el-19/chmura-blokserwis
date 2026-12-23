/** Whether a key press is meant for the file list, not for a text field, menu or dialog. One that is going away no longer counts. */
export function isForPage(event: KeyboardEvent): boolean {
	const target = event.target;
	if (event.defaultPrevented) return false;
	if (target instanceof HTMLElement) {
		if (target.isContentEditable || target.closest('textarea, select')) return false;
		if (target instanceof HTMLInputElement && target.type !== 'checkbox') return false;
	}
	return !document.querySelector(':is([role="dialog"], [role="alertdialog"], [role="menu"]):not([inert])');
}
