# Nowy interfejs Chmury Blokserwis

Status: zaakceptowany 22 grudnia 2026. Tego samego dnia zmieniony po ustaleniach właściciela: strona może nie działać do końca prac, logowanie powstaje od nowa, backend dostaje dwie zmiany. Wygląd logowania zaakceptowany.

Wykonuje osobny projekt Claude. Zaczyna od [mapy prac](../plans/2026-12-22-nowy-interfejs-mapa.md).

## Po co

Chmura ma dostać interfejs napisany od zera: nowy układ, nowy styl, najnowsze technologie. Codzienna praca na plikach ma być szybsza i prostsza na komputerze i telefonie. Backend zostaje ten sam, z dwoma małymi dodatkami.

## Zakres

**Robimy:** pliki wspólne i prywatne, wyszukiwanie, przesyłanie, podgląd, okno „Udostępnij”, kosz, ustawienia, stronę klienta `/s/...`, nowy wygląd wycen, własny ekran logowania ze świeżą integracją Clerk, szukanie w folderze i pochodzenie elementu w koszu (dwie zmiany w UniSourceCFL).

**Nie robimy teraz:** zmian w działaniu wycen (osobny etap po wdrożeniu), wyglądu PDF, zmian w UniSource.

**W trakcie prac** cała strona Chmury może nie działać, razem z linkami klientów i wycenami. Backend działa cały czas. Jego wyłączenie wymaga wcześniejszego uzgodnienia z właścicielem.

**Porażką będzie:** brak istniejącej funkcji po zakończeniu prac, link wysłany wcześniej klientowi, który po etapie 5 nadal nie działa, wersja na telefon uboższa od komputerowej, ekran przeładowany informacjami.

## Wygląd

Wzorcem są zatwierdzone makiety: https://claude.ai/artifact/TpnaoTTsu4Tzyz7Q8ErbxR (strony: pliki, wyceny, runda 9, runda 10, runda 11 z logowaniem).

- Neutralny grafit w ciemnym motywie, biel i ciepła szarość w jasnym. Motyw wynika z ustawień systemu.
- Niebieski tylko dla zaznaczenia i najważniejszego przycisku.
- Szkło na elementach nad stroną: dolnych paskach, menu, oknach, komunikatach i kropli przełącznika (zmiana z 2026-12-23, wcześniej tylko dolne paski). Miękkie, dwutonowe ikony. Font Figtree.
- Komputer: stały panel po lewej. Telefon: nagłówek z menu, bez dolnego paska, cele dotykowe co najmniej 44 px, pełna obsługa od 320 px.
- Wartości kolorów, odstępów i rozmiarów przenosimy z makiet do jednego pliku tokenów Tailwind. Komponenty nie wpisują kolorów na sztywno.

## Zachowanie, które zmienia się względem obecnej wersji

- **Linki:** nie ma widoku zarządzania linkami. Plik ma jeden link, obsługiwany w oknie „Udostępnij” przy pliku. Kliknięcie linku na liście otwiera to samo okno.
- **Kosz:** wyrzucenie pliku działa od razu i daje „Cofnij”. Kosz pokazuje, ile dni zostało do usunięcia.
- **Strona klienta:** nazwa, podgląd, „Pobierz”. Bez liczników wyświetleń i pobrań.
- **Ustawienia:** jedna strona bez zakładek. Limity magazynu widzi tylko administrator, a największy rozmiar pliku każdy.

## Logowanie

- Własny formularz: e-mail i hasło, Google, klucz dostępu. Krok z kodem z e-maila przy pierwszym logowaniu na nowym urządzeniu. Zmiana zapomnianego hasła kodem z e-maila.
- Rejestracji nie ma. Konta zakłada administrator w Clerk.
- Zły e-mail i złe hasło dają ten sam komunikat. Po 10 nieudanych próbach Clerk blokuje konto na godzinę i ekran to mówi.
- Po zalogowaniu wracamy pod adres, od którego ktoś zaczął, np. do folderu z linku od współpracownika.
- Backend sprawdza tylko token sesji Clerk, więc logowanie nie wymaga w nim zmian.

**Jak łączymy się z Clerk:** oficjalny skrypt `clerk-js` z domeny Clerk, bez gotowych okien. Sprawdzono dwie inne drogi:

| Droga | Wynik próby |
|---|---|
| oficjalny skrypt i własny formularz (wybrana) | działa, 326 kB samego Clerka |
| `svelte-clerk` 1.3.0 | odrzucona: `useSignIn()` nigdy nie dostaje obiektu logowania, a tryb bez gotowych okien kończy się błędem |
| pakiet `@clerk/clerk-js` w naszym buildzie | działa, ale strona rośnie z 450 do 1619 kB |

Nie sprawdzono logowania prawdziwym kontem, kluczem dostępu, przez Google ani kodu na nowym urządzeniu. Wymaga to konta testowego i jest częścią etapu 2.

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
| Logowanie i sesja | `clerk-js` 6.50 ze skryptu Clerk, własny formularz |
| Wdrożenie | adapter Cloudflare 10 i `cf` |
| Okna i menu | Bits UI |
| Ikony i font | Phosphor, Figtree z własnego serwera |

Wyjątki, z powodem:

- **TypeScript 6 zostaje obok wersji 7**, bo `typescript-eslint` obsługuje wersje poniżej 6.1.
- **ESLint zostaje**, bo Oxlint nie sprawdza jeszcze szablonów Svelte.
- **Remote functions nie obsługują zalogowanej części.** Przeglądarka łączy się dziś z API bezpośrednio, z tokenem Clerk. Pośrednik dodałby drugi skok sieciowy i drugie miejsce obsługi sesji, bez zysku dla użytkownika.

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

- **Nowy kod** powstaje w `src/lib/app`. Stare komponenty i ekrany znikają na początku etapu 2, a wspólna logika bez widoku zostaje. Każdy ekran składa się z małych części: lista, wiersz, pasek zaznaczenia, okno. Obecny `StoragePage.svelte` ma 1347 linii i nie jest wzorem.
- **Dane:** listy, kosz, linki i ustawienia to zapytania TanStack Query z kluczem zawierającym użytkownika. Zmiana konta lub sesji czyści pamięć podręczną, zanim pokaże się nowy widok.
- **Natychmiastowe zmiany:** zmiana nazwy, przeniesienie, wyrzucenie do kosza i przywrócenie widać od razu. Błąd cofa zmianę i mówi dlaczego. Trwałe usunięcie czeka na serwer.
- **Konflikty:** numer wersji wpisu nadal idzie z każdą zmianą. Gdy ktoś inny zmienił plik, lista się odświeża i użytkownik dostaje komunikat.
- **Przesyłanie:** logika z `src/lib/multipart` zostaje. Wysyłanie trwa podczas przechodzenia między widokami, a przerwane można wznowić.
- **Link na liście plików:** `Entry` nie zawiera linków, więc listę linków przestrzeni pobiera `ListSpaceShares` i łączy z plikami po `entry_id`.
- **Strona klienta:** dane i hasło przez remote functions, pobieranie nadal przez obecny endpoint. Ciasteczko z dostępem ma dziś ścieżkę `/s/<adres>`, a remote functions mają inny adres, więc ścieżkę trzeba rozszerzyć. Nagłówki `no-store` i `noindex` muszą zostać.

## Braki w API i co z nimi robimy

| Brak | Decyzja |
|---|---|
| Klient nie pobierze całego folderu naraz | pobieranie pojedyncze, zmiana odłożona na później |
| Brak liczby plików w folderze (jest w makiecie) | pokazujemy rozmiar folderu, który API już podaje |
| Brak podglądu DWG (jest w makiecie) | ikona i „Pobierz” |
| Plik może mieć dziś kilka linków | okno pokazuje najnowszy, a w menu „⋯” jest „Usuń starsze linki”, tylko gdy istnieją |
| Kosz nie podaje folderu, z którego pochodzi plik | dodajemy w backendzie |
| Wyszukiwanie obejmuje całą przestrzeń, nie jeden folder | dodajemy w backendzie; w folderze szukamy w nim i w jego podfolderach |

## Kolejność prac

Nowy interfejs zastępuje stary od razu, na głównych adresach. Każdy etap to osobny pull request.

1. **Technologie:** aktualizacja przy starym wyglądzie, bo jego testy pokazują, że nic się nie zepsuło.
2. **Fundament:** usunięcie starego interfejsu, tokeny, font, logowanie, sesja, panel, nagłówek, menu, okna, lista do odczytu.
3. **Pliki:** zaznaczanie, wyszukiwanie, sortowanie, przesyłanie, podgląd, nazwa, przenoszenie, kosz z „Cofnij”.
4. **Udostępnij, kosz, ustawienia.**
5. **Strona klienta.** Od tego etapu stare linki `/s/...` znów działają.
6. **Wyceny:** nowy wygląd na obecnym działaniu.
7. **Później, osobny projekt:** działanie wycen.

Zmiany w backendzie to osobny pull request w UniSourceCFL, wdrożony przed etapem 3. Nie wymagają migracji bazy ani przerwy.

### Wdrażanie

Adapter 10 nie czyta `wrangler.jsonc`, tylko `cloudflare.config.ts`, i opiera się na wtyczce Cloudflare w wersji RC. Cloudflare po każdym połączeniu z `main` uruchamia `npx wrangler deploy`, a tak zbudowanej aplikacji `wrangler` nie wdroży. Właściciel zmienia polecenie w panelu Cloudflare na `npx cf deploy --prebuilt` tuż przed połączeniem etapu 1. Powrót to stare polecenie i cofnięcie zmiany w repozytorium.

Narzędzie `cf` przy automatycznej migracji zgłosiło, że nie obsługuje jeszcze projektów SvelteKit, choć dokumentacja SvelteKit je zaleca. Dlatego konfigurację piszemy ręcznie.

## Testy

- Każdy etap przechodzi całe CI: typy, lint, testy jednostkowe i komponentów, testy w Chromium, Firefoksie i widoku telefonu.
- Nowe ekrany dostają testy tych samych zachowań, które miały stare. Stare testy ekranów znikają razem ze starym kodem w etapie 2 i są wzorem w historii gita. Testy wspólnej logiki i wycen (`src/lib/quotes`) zostają przez cały czas.
- Każdy ekran sprawdzamy w obu motywach, przy 320, 390 i 1440 px, klawiaturą i dotykiem.
- Po etapie 3 właściciel przechodzi typowy dzień pracy na komputerze i telefonie.

## Decyzje zostawione wykonawcy

Nazwy komponentów i katalogów, podział zapytań, czas ważności pamięci podręcznej, szczegóły animacji (z poszanowaniem ustawienia ograniczonego ruchu).
