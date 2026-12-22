/**
 * Copies a text that is still being prepared and says whether it worked. Safari allows this only when the
 * clipboard is asked for during the click, so the text goes in as a promise.
 */
export async function copyText(text: string | Promise<string>): Promise<boolean> {
	try {
		if (typeof ClipboardItem === 'undefined') await navigator.clipboard.writeText(await text);
		else {
			const blob = Promise.resolve(text).then((value) => new Blob([value], { type: 'text/plain' }));
			await navigator.clipboard.write([new ClipboardItem({ 'text/plain': blob })]);
		}
		return true;
	} catch {
		return false;
	}
}
