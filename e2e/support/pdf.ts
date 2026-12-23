/** A PDF with a line of text on every page. */
export function pdfFile(pages = 1, line = 'Montaz domofonu'): Buffer {
	const numbers = Array.from({ length: pages }, (_, index) => index + 4);
	const text = `BT /F1 40 Tf 60 700 Td (${line}) Tj ET`;
	return Buffer.from(
		[
			'%PDF-1.4',
			'1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj',
			`2 0 obj<</Type/Pages/Count ${pages}/Kids[${numbers.map((number) => `${number} 0 R`).join(' ')}]>>endobj`,
			`3 0 obj<</Length ${text.length}>>stream\n${text}\nendstream endobj`,
			...numbers.map(
				(number) =>
					`${number} 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 3 0 R/Resources<</Font<</F1<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>>>>>>>endobj`
			),
			'trailer<</Root 1 0 R>>',
			'%%EOF'
		].join('\n')
	);
}
