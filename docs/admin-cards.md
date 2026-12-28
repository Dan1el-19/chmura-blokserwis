# Karty panelu administracyjnego

Instrukcja dla agenta, który dostał polecenie w rodzaju „dodaj do Chmury panel do administrowania X”. Panel jest pod `/admin`, każda karta pod `/admin/<id>`. Jak to działa i dlaczego, opisuje [projekt](superpowers/specs/2026-12-24-panel-administracyjny-design.md).

Panel daje karcie wejście w menu, kafelek, adres, tytuł, powrót, sprawdzenie uprawnień, szkielet i ekran błędu. Karta daje swoje dane i treść.

## 1. Sprawdź serwer

- Karta pokazuje i zmienia tylko to, na co pozwala serwer. Znajdź metodę odczytu i metodę zapisu.
- Metoda dla administratora **sama sprawdza rolę**. Ukrycie karty nie jest zabezpieczeniem.
- Nie ma metody albo nie sprawdza roli? Zatrzymaj się i powiedz właścicielowi, czego dokładnie brakuje. Nie obchodź tego na stronie i nie zmieniaj serwera bez zgody.
- Zapytaj właściciela także wtedy, gdy karta miałaby robić coś, czego nie da się cofnąć, albo pokazywać dane osobowe, o których nie było mowy.

Połączenia są gotowe, oba w `src/lib/api.ts`:

- pliki i magazyn: klienci ConnectRPC, np. `storageSettings`,
- aplikacja na telefon i jej użytkownicy (UniSourceGO): `adminRequest(ścieżka, { method, body, revision })`. Klucz zapytania zaczynaj od `keys.admin(account)`, żeby po wyborze organizacji dane wczytały się ponownie. Błędy mają te same kody co w ConnectRPC. Gdy odpowiedzią jest plik, a nie JSON, użyj `adminFetch` z tymi samymi argumentami.

Dane, które nie mogą wyjść z długo otwartej sesji, np. kody dostępu, serwer oddaje dopiero po świeżym potwierdzeniu i odpowiada `REVERIFICATION_REQUIRED`. Karta pokazuje wtedy `auth/ReverificationDialog.svelte` i ponawia prośbę. Wzór: `admin/export/ExportCard.svelte`.

## 2. Dodaj kartę

1. Katalog `src/lib/app/admin/<nazwa>/` z komponentem `<Nazwa>Card.svelte`. Komponent nie ma propsów ani nagłówka `h1`.
2. Zapytanie w `src/lib/app/data/`, z kluczem z `keys.ts`. Klucz zaczyna się od konta, żeby dane nie przeszły na inną osobę.
3. Jeden wpis w `src/lib/app/admin/cards.ts`: `id` (adres, małe litery bez polskich znaków), `name`, `about`, `icon` z `phosphor-svelte`, `load`.

Menu, tras, `AdminGate` i `CardPage` nie zmieniaj. Jeśli karta tego wymaga, brakuje czegoś w szablonie: popraw szablon dla wszystkich kart i ten dokument.

```svelte
<script lang="ts">
	import { createQuery } from '@tanstack/svelte-query';
	import { getAccount } from '../../auth/session.svelte.js';
	import { exampleOptions } from '../../data/example.js';
	import CardQuery from '../CardQuery.svelte';

	const account = getAccount();
	const example = createQuery(() => exampleOptions(account));
</script>

<section class="pt-5 desk:px-2.5 desk:pt-2" aria-labelledby="przyklad">
	<h2 id="przyklad" class="text-[1.0625rem] font-semibold">Nagłówek części</h2>
	<CardQuery query={example}>
		{#snippet children(data)}…{/snippet}
	</CardQuery>
</section>
```

`CardQuery` pokazuje szkielet, błąd z `Spróbuj ponownie`, odmowę serwera i wybór organizacji, gdy serwer go potrzebuje. Dane już wczytane zostają na ekranie, gdy odświeżenie się nie uda.

## 3. Zapis

Wzór formularza: `admin/storage/LimitsForm.svelte`. Wzór zmiany z pytaniem i historią: `admin/application/ApplicationSettings.svelte`. Wzór samej listy: `admin/users/UsersCard.svelte`.

- Wysyłaj numer wersji, którą osoba widziała. Gdy ktoś zmienił dane w międzyczasie, wczytaj nowe, powiedz o tym i nie zapisuj ponownie samodzielnie.
- Po zapisie pokaż komunikat z `getToasts()` i odśwież zapytania, na które zmiana wpływa.
- Zmiana, która działa u wszystkich albo której nie da się cofnąć, pyta przed zapisem i mówi, co się stanie. Okno: `ui/Dialog.svelte`.

## 4. Sprawdź

- Wygląd i ruch: [zasady UI](ui-guidelines.md). Kolory tylko z `app.css`, teksty po polsku.
- Test karty obok niej, wzór: `admin/storage/StorageCard.svelte.test.ts`. Obejmij odczyt, zapis, konflikt i odmowę serwera.
- `admin.svelte.test.ts` sprawdza każdą kartę z listy sam. Nie dopisuj tam nic.
- Szerokość 320 px sprawdza `e2e/admin.spec.ts`: dopisz tam adres karty.
- Szerokości 320, 390 i 1440 px, jasny i ciemny motyw.
- `pnpm check`, `pnpm lint`, `pnpm test`, `pnpm test:e2e`.

Repozytorium jest publiczne. W kodzie, testach i zrzutach nie ma haseł, kluczy, prawdziwych osób ani danych firmy.
