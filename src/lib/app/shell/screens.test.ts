import { expect, it } from 'vitest';
import { wayBetween, type Place, type Way } from './screens.js';

const at = (...path: string[]): Place => ({ path });
const step = (number: number): Place => ({ path: ['quotes', 'q1'], step: number });

it.each<[string, Place, Place, Way | undefined]>([
	['do folderu', at('shared'), at('shared', 'a'), 'in'],
	['dwa foldery w głąb', at('shared'), at('shared', 'a', 'b'), 'in'],
	['z folderu wyżej', at('shared', 'a', 'b'), at('shared', 'a'), 'out'],
	['z folderu na samą górę', at('shared', 'a', 'b'), at('shared'), 'out'],
	['do sąsiedniego folderu', at('shared', 'a'), at('shared', 'b'), 'across'],
	['do innego widoku', at('shared', 'a'), at('trash-shared'), 'across'],
	['do wyceny', at('quotes'), at('quotes', 'q1'), 'in'],
	['do następnego kroku', step(1), step(2), 'in'],
	['do poprzedniego kroku', step(4.5), step(4), 'out'],
	['to samo miejsce', at('shared', 'a'), at('shared', 'a'), undefined],
	['poznana ścieżka do tego samego folderu', at('shared', 'b'), at('shared', 'a', 'b'), undefined]
])('%s', (_, from, to, way) => expect(wayBetween(from, to)).toBe(way));
