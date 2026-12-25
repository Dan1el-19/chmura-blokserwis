import { Code, ConnectError } from '@connectrpc/connect';
import { unauthenticatedMessage } from './session-error.js';
export function storageErrorMessage(error: unknown): string {
	if (error instanceof ConnectError) {
		if (error.rawMessage.includes('OPERATION_IN_PROGRESS')) return 'W tym folderze trwa przesyłanie. Zakończ lub anuluj transfer i spróbuj ponownie.';
		if (error.rawMessage.includes('TREE_TOO_LARGE')) return 'Nie można jednorazowo przenieść więcej niż 500 elementów wraz z zawartością kosza.';
		if (error.rawMessage.includes('STORAGE_UPLOADS_DISABLED'))
			return 'Wybrany tryb przesyłania nie jest obecnie dostępny dla tego konta. Wybierz R2 dla nowego przesyłania.';
		if (error.rawMessage.includes('UPLOADS_PAUSED'))
			return 'Przesyłanie plików jest tymczasowo wstrzymane. Spróbuj ponownie później.';
		if (error.rawMessage.includes('STORAGE_CAPACITY_EXCEEDED'))
			return 'Brak dostępnego miejsca w wybranym magazynie. Zwiększ limit lub wybierz magazyn z wolną przestrzenią.';
		if (error.rawMessage.includes('STORAGE_MEASUREMENT_UNAVAILABLE'))
			return 'Nie można teraz potwierdzić dostępnej przestrzeni. Przesyłanie nie zostało rozpoczęte; spróbuj ponownie później.';
		// The server answers but its files do not: Direct only says that the server can be reached.
		if (error.rawMessage.includes('STORAGE_UNAVAILABLE')) return 'Magazyn plików nie odpowiada. Spróbuj ponownie za chwilę.';
		if (error.rawMessage.includes('SERVER_OFF')) return 'Serwer jest wyłączony. Ten plik otworzysz, gdy znów będzie działał.';
		if (error.code === Code.Unauthenticated) {
			return unauthenticatedMessage(error.rawMessage);
		}
		if (error.code === Code.Aborted) {
			return 'Ten element zmienił się w międzyczasie. Widok został odświeżony; ponów akcję.';
		}
		if (error.code === Code.AlreadyExists) return 'Element o tej nazwie już istnieje.';
		if (error.code === Code.NotFound) return 'Nie znaleziono elementu. Odśwież widok.';
		if (error.rawMessage.includes('TRASH_EXPIRED')) return 'Minęło 30 dni i tego elementu nie da się już przywrócić.';
		if (error.code === Code.PermissionDenied) return 'To konto nie ma dostępu do tego elementu.';
		// The browser reports a lost connection as Unknown, a stopped server as Unavailable.
		if ([Code.Unknown, Code.Unavailable, Code.DeadlineExceeded].includes(error.code))
			return 'Brak połączenia z serwerem. Sprawdź internet i spróbuj ponownie.';
		return 'Nie udało się wykonać operacji.';
	}
	// A TypeError is a fault in the code, not a message for people.
	return error instanceof Error && !(error instanceof TypeError) ? error.message : 'Nie udało się wykonać operacji.';
}
