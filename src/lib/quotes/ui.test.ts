import { describe, expect, it } from 'vitest';
import { formatQuoteLineValue, formatQuotePrice, formatQuoteTotal, shouldPollQuote } from './ui.js';

describe('quote line display values', () => {
	it('multiplies decimal strings exactly and rounds each line to grosze', () => {
		expect(formatQuoteLineValue('0.5', '0.01')).toBe('0,01 zł');
		expect(formatQuoteLineValue('2,5', '19,99')).toBe('49,98 zł');
		expect(formatQuoteLineValue('999999999999', '999999999999')).toBe('999 999 999 998 000 000 000 001,00 zł');
	});
	it('does not invent a value for incomplete or invalid inputs', () => {
		for (const [quantity, price] of [['', '10'], ['0', '5'], ['-1', '5'], ['1', ''], ['1.123456789', '1']]) {
			expect(formatQuoteLineValue(quantity, price)).toBe('—');
		}
	});
});

describe('quote status polling', () => {
	it('waits without polling when there are no pending tasks', () => {
		expect(shouldPollQuote([undefined, 'succeeded', 'failed'], false)).toBe(false);
	});
	it('polls while a task is queued or running, or after a status read failed', () => {
		expect(shouldPollQuote(['succeeded', 'queued'], false)).toBe(true);
		expect(shouldPollQuote(['running'], false)).toBe(true);
		expect(shouldPollQuote([], true)).toBe(true);
	});
});

it('totals individually rounded lines exactly and rejects incomplete input',()=>{
 expect(formatQuoteTotal([{quantity:'1',unitPrice:'441'},{quantity:'1',unitPrice:'330'},{quantity:'1',unitPrice:'145'},{quantity:'1',unitPrice:'116'},{quantity:'1',unitPrice:'119'},{quantity:'1',unitPrice:'97'},{quantity:'1',unitPrice:'220'},{quantity:'1',unitPrice:'1100'}])).toBe('2 568,00 zł');
 expect(formatQuoteTotal([{quantity:'0.5',unitPrice:'0.01'},{quantity:'0.5',unitPrice:'0.01'}])).toBe('0,02 zł');
 expect(formatQuoteTotal([{quantity:'',unitPrice:'10'}])).toBe('—');
});

describe('price', () => {
	it('gets groszes, but keeps digits that count', () => {
		expect(formatQuotePrice('1290')).toBe('1\u00a0290,00 zł');
		expect(formatQuotePrice('12,5')).toBe('12,50 zł');
		expect(formatQuotePrice('0.1234')).toBe('0.1234 zł');
		expect(formatQuotePrice('')).toBe('—');
	});
});
