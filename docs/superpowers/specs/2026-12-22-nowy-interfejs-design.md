# Nowy interfejs Chmury Blokserwis

Status: zaakceptowany 22 grudnia 2026.

## Po co

Chmura ma dostać interfejs napisany od zera: nowy układ, nowy styl, najnowsze technologie. Codzienna praca na plikach ma być szybsza i prostsza na komputerze i telefonie. Backend i kontrakty API zostają takie, jakie są.

## Zakres

**Robimy:** pliki wspólne i prywatne, wyszukiwanie, przesyłanie, podgląd, okno „Udostępnij”, kosz, ustawienia, stronę klienta `/s/...`, nowy wygląd wycen, logowanie w nowym stylu.

**Nie robimy teraz:** zmian w działaniu wycen (osobny etap po wdrożeniu), wyglądu PDF, zmian w UniSource.

**Porażką będzie:** zniknięcie istniejącej funkcji, niedziałający link wysłany już klientowi, wersja na telefon uboższa od komputerowej, ekran przeładowany informacjami.

## Wygląd

Wzorcem są zatwierdzone makiety: https://claude.ai/artifact/TpnaoTTsu4Tzyz7Q8ErbxR (strony: pliki, wyceny, runda 9, runda 10).

- Neutralny grafit w ciemnym motywie, biel i ciepła szarość w jasnym. Motyw wynika z ustawień systemu.
- Niebieski tylko dla zaznaczenia i najważniejszego przycisku.
- Szkło tylko na dolnych paskach. Miękkie, dwutonowe ikony. Font Figtree.
- Komputer: stały panel po lewej. Telefon: nagłówek z menu, bez dolnego paska, cele dotykowe co najmniej 44 px, pełna obsługa od 320 px.
- Wartości kolorów, odstępów i rozmiarów przenosimy z makiet do jednego pliku tokenów Tailwind. Komponenty nie wpisują kolorów na sztywno.

## Zachowanie, które zmienia się względem obecnej wersji

- **Linki:** nie ma widoku zarządzania linkami. Plik ma jeden link, obsługiwany w oknie „Udostępnij” przy pliku. Kliknięcie linku na liście otwiera to samo okno.
- **Kosz:** wyrzucenie pliku działa od razu i daje „Cofnij”. Kosz pokazuje, ile dni zostało do usunięcia.
- **Strona klienta:** nazwa, podgląd, „Pobierz”. Bez liczników wyświetleń i pobrań.
- **Ustawienia:** jedna strona bez zakładek. Limity magazynu widzi tylko administrator, a największy rozmiar pliku każdy.

## Rozważone drogi

| Droga | Zysk | Koszt |
|---|---|---|
| **A. Svelte i nowa warstwa danych (wybrana)** | gotowa obsługa natychmiastowych zmian, wycofywania i doczytywania list | nowa biblioteka, przepisanie testów tej części |
| B. Svelte i obecna warstwa danych | mniej zmian na start | wycofywanie zmian piszemy i utrzymujemy sami |
| C. React lub Next.js | większy wybór komponentów | przepisanie także logiki, bez różnicy dla użytkownika |

Decyzja właściciela: najnowszy możliwy zestaw technologii. Dlatego droga A używa najnowszych wydań i funkcji eksperymentalnych tam, gdzie dają zysk.

## Technologie

| Część | Wybór |
|---|---|
| Podstawa | Svelte 5.63, SvelteKit 3.5+, Vite 8.4, Tailwind 4.3, Vitest 5 |
| `await` w komponentach | włączone (eksperymentalne) |
| Remote functions | tylko strona klienta (eksperymentalne) |
| Dane po zalogowaniu | TanStack Query 6 z obecnymi klientami ConnectRPC |
| Sprawdzanie typów | TypeScript 7.1 przez `svelte-check --tsgo` (eksperymentalne) |
| Wdrożenie | adapter Cloudflare 9 z `wrangler`, zaraz potem adapter 10 z `cf` jako osobny krok |
| Okna i menu | Bits UI |
| Ikony i font | Phosphor, Figtree z własnego serwera |

Wyjątki, z powodem:

- **TypeScript 6 zostaje obok wersji 7**, bo `typescript-eslint` obsługuje wersje poniżej 6.1.
- **ESLint zostaje**, bo Oxlint nie sprawdza jeszcze szablonów Svelte.
- **Remote functions nie obsługują zalogowanej części.** Przeglądarka łączy się dziś z API bezpośrednio, z tokenem Clerk. Pośrednik dodałby drugi skok sieciowy i drugie miejsce obsługi logowania, bez zysku dla użytkownika.

Wersje pakietów za flagami eksperymentalnymi przypinamy dokładnie i podnosimy świadomie.

### Co sprawdzono

Obecną aplikację podniesiono do tego zestawu na kopii poza repozytorium, z włączonymi flagami eksperymentalnymi:

- Typy: 0 błędów, 14 ostrzeżeń o przestarzałej składni w starych komponentach. Lint i build przechodzą.
- Testy jednostkowe i komponentów: przechodzą wszystkie (76 i 206).
- Testy w Chromium i widoku telefonu: 66 przechodzi, 18 jest pomijanych (tyle samo co w obecnej wersji).
- Potrzebne były trzy poprawki: konfiguracja Cloudflare, ustawienie `locators.exact: false` i zmiana `toHaveTextContent` na `toMatchTextContent` w dwóch plikach testów. Dwie ostatnie wynikają ze zmian w Vitest 5.
- Próbne wdrożenie (`--dry-run`) przechodzi z adapterem 9 i z adapterem 10.

Nie sprawdzono: Firefoksa, osobnych zestawów testów wycen (`quotes-layout`, `quotes-wizard`) i prawdziwego wdrożenia. Robi to etap 1.

## Budowa

- **Nowy kod** powstaje w osobnym katalogu i nie importuje starych komponentów. Każdy ekran składa się z małych części: lista, wiersz, pasek zaznaczenia, okno. Obecny `StoragePage.svelte` ma 1347 linii i nie jest wzorem.
- **Dane:** listy, kosz, linki i ustawienia to zapytania TanStack Query z kluczem zawierającym użytkownika. Zmiana konta lub sesji czyści pamięć podręczną, zanim pokaże się nowy widok.
- **Natychmiastowe zmiany:** zmiana nazwy, przeniesienie, wyrzucenie do kosza i przywrócenie widać od razu. Błąd cofa zmianę i mówi dlaczego. Trwałe usunięcie czeka na serwer.
- **Konflikty:** numer wersji wpisu nadal idzie z każdą zmianą. Gdy ktoś inny zmienił plik, lista się odświeża i użytkownik dostaje komunikat.
- **Przesyłanie:** logika z `src/lib/multipart` zostaje. Wysyłanie trwa podczas przechodzenia między widokami, a przerwane można wznowić.
- **Link na liście plików:** `Entry` nie zawiera linków, więc listę linków przestrzeni pobiera `ListSpaceShares` i łączy z plikami po `entry_id`.
- **Strona klienta:** dane i hasło przez remote functions, pobieranie nadal przez obecny endpoint. Ciasteczko z dostępem ma dziś ścieżkę `/s/<adres>`, a remote functions mają inny adres, więc ścieżkę trzeba rozszerzyć. Nagłówki `no-store` i `noindex` muszą zostać.

## Braki w API i co z nimi robimy

| Brak | Decyzja |
|---|---|
| Klient nie pobierze całego folderu naraz | pobieranie pojedyncze, osobne zadanie dla UniSource |
| Brak liczby plików w folderze (jest w makiecie) | pokazujemy rozmiar folderu, który API już podaje |
| Brak podglądu DWG (jest w makiecie) | ikona i „Pobierz” |
| Plik może mieć dziś kilka linków | okno pokazuje najnowszy, a w menu „⋯” jest „Usuń starsze linki”, tylko gdy istnieją |
| Kosz nie podaje folderu, z którego pochodzi plik | nie pokazujemy go |
| Wyszukiwanie obejmuje całą przestrzeń, nie jeden folder (makieta mówi „w tym folderze”) | pole nazywa się „Szukaj w plikach wspólnych” lub „prywatnych”, wynik pokazuje folder |

## Kolejność prac

Obecny interfejs działa do końca. Nowy powstaje obok, pod adresem `/nowa`, na prawdziwych danych i za tym samym logowaniem. Każdy etap to osobny pull request.

1. **Aktualizacja technologii** bez zmian w wyglądzie, w dwóch krokach opisanych niżej.
2. **Fundament:** tokeny, font, panel, nagłówek, menu, okna, warstwa danych.
3. **Pliki:** lista, zaznaczanie, wyszukiwanie, sortowanie, przesyłanie, podgląd, nazwa, przenoszenie, kosz z „Cofnij”.
4. **Udostępnij, kosz, ustawienia.**
5. **Strona klienta.**
6. **Wyceny:** nowy wygląd na obecnym działaniu.
7. **Podmiana:** nowy interfejs przechodzi na główne adresy, stary kod znika, dokumentacja jest aktualizowana. Linki `/s/...` działają bez zmian, a stary adres udostępnień prowadzi do plików.
8. **Później, osobny projekt:** działanie wycen.

### Etap 1 dzielimy na dwa kroki

**1a. Biblioteki.** Adapter 9 działa z obecnym poleceniem wdrożenia. Z `wrangler.jsonc` znika tylko wpis `main`, bo adapter ustawia go sam.

**1b. Nowe narzędzie wdrożeniowe.** Adapter 10 nie czyta `wrangler.jsonc`, tylko `cloudflare.config.ts`, i opiera się na wtyczce Cloudflare w wersji RC. Cloudflare po każdym połączeniu z `main` uruchamia `npx wrangler deploy`, a tak zbudowanej aplikacji `wrangler` nie wdroży. Właściciel musi zmienić polecenie w panelu Cloudflare na `npx cf deploy --prebuilt` tuż przed połączeniem. Powrót to stare polecenie i cofnięcie zmiany w repozytorium.

Narzędzie `cf` przy automatycznej migracji zgłosiło, że nie obsługuje jeszcze projektów SvelteKit, choć dokumentacja SvelteKit je zaleca. Dlatego krok 1b jest osobny i nie blokuje dalszych etapów.

## Testy

- Każdy etap przechodzi całe obecne CI: typy, lint, testy jednostkowe i komponentów, testy w Chromium, Firefoksie i widoku telefonu.
- Nowe ekrany dostają testy tych samych zachowań, które mają stare. Stare testy znikają dopiero razem ze starym kodem.
- Każdy ekran sprawdzamy w obu motywach, przy 320, 390 i 1440 px, klawiaturą i dotykiem.
- Przed podmianą właściciel przechodzi na `/nowa` typowy dzień pracy na komputerze i telefonie.

## Decyzje zostawione wykonawcy

Nazwy komponentów i katalogów, podział zapytań, czas ważności pamięci podręcznej, szczegóły animacji (z poszanowaniem ustawienia ograniczonego ruchu).
