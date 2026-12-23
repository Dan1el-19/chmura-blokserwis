// The build for older browsers: files are also opened by clients, on any phone.
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

/** Scans, missing fonts and Asian text need extra files; the build gives each its own address. */
const extras = import.meta.glob<string>(
	[
		'/node_modules/pdfjs-dist/wasm/{jbig2,openjpeg,qcms_bg}.wasm',
		'/node_modules/pdfjs-dist/wasm/*_nowasm_fallback.js',
		'/node_modules/pdfjs-dist/cmaps/*.bcmap',
		'/node_modules/pdfjs-dist/standard_fonts/*.{pfb,ttf}'
	],
	{ query: '?url&no-inline', import: 'default', eager: true }
);
const addresses = new Map(Object.entries(extras).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1), url]));

class Extras {
	async fetch({ filename }: { filename: string }): Promise<Uint8Array> {
		const url = addresses.get(filename);
		const response = url && (await fetch(url));
		if (!response || !response.ok) throw new Error(`Unable to load ${filename}`);
		return new Uint8Array(await response.arrayBuffer());
	}
}

export const { TextLayer } = pdfjs;

/** Fails when the file is damaged or needs a password. */
export async function openPdf(data: Uint8Array): Promise<{ pdf: PDFDocumentProxy; close: () => void }> {
	const task = pdfjs.getDocument({ data, BinaryDataFactory: Extras, useWorkerFetch: false });
	try {
		return { pdf: await task.promise, close: () => void task.destroy() };
	} catch (cause) {
		void task.destroy();
		throw cause;
	}
}
