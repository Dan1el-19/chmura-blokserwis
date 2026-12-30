import { createPartDigester } from './file-digester.js';

const digester = createPartDigester();

/** Every message is one part of the file, answered before the next one is sent. */
self.onmessage = async (event: MessageEvent<Blob>) => {
	try {
		self.postMessage(await (await digester)(event.data));
	} catch {
		self.postMessage({ error: 'Nie udało się odczytać części pliku.' });
	}
};
