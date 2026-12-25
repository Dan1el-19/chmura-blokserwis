import { createFileDigester } from './file-digester.js';

const digester = createFileDigester();

/** A Blob is the next part of the file; null asks for the digests of the whole file. */
self.onmessage = async (event: MessageEvent<Blob | null>) => {
	try {
		const digest = await digester;
		self.postMessage(event.data ? await digest.part(event.data) : digest.finish());
	} catch {
		self.postMessage({ error: 'Nie udało się odczytać części pliku.' });
	}
};
