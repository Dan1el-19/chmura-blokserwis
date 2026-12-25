import { Code, ConnectError } from '@connectrpc/connect';
import { expect, it } from 'vitest';
import { storageErrorMessage } from './storage-error.js';

it.each([
	['INTERNAL', Code.Internal, 'Nie udało się wykonać operacji.'],
	['Failed to fetch', Code.Unknown, 'Brak połączenia z serwerem. Sprawdź internet i spróbuj ponownie.'],
	['SERVER_OFF', Code.Unavailable, 'Serwer jest wyłączony. Ten plik otworzysz, gdy znów będzie działał.'],
	['STORAGE_UNAVAILABLE', Code.Unavailable, 'Magazyn plików nie odpowiada. Spróbuj ponownie za chwilę.'],
	['TRASH_EXPIRED', Code.FailedPrecondition, 'Minęło 30 dni i tego elementu nie da się już przywrócić.'],
	['TREE_TOO_LARGE', Code.FailedPrecondition, 'Nie można jednorazowo przenieść więcej niż 500 elementów wraz z zawartością kosza.']
])('kod serwera nie trafia do użytkownika: %s', (message, code, expected) => {
	expect(storageErrorMessage(new ConnectError(message, code))).toBe(expected);
});
