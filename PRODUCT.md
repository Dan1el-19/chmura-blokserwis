# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

**Główni użytkownicy:** właściciel oraz wspólnicy i biuro firmy Blokserwis. To mała grupa osób, które znają narzędzie i wracają do niego na co dzień. Ich zadanie: szybko znaleźć, wgrać i uporządkować pliki firmy, na komputerze lub telefonie.

**Odbiorcy zewnętrzni:** klienci firmy. Nie mają kont. Otwierają publiczny link do pliku lub folderu, oglądają zawartość i ją pobierają.

## Product Purpose

Chmura Blokserwis to wewnętrzne miejsce na pliki firmy. Najważniejsza jest praca na wspólnych plikach: znajdowanie, wgrywanie i porządkowanie. Wyceny i publiczne linki są funkcjami dodatkowymi wokół plików.

Redesign jest udany, jeśli codzienna praca na plikach staje się szybsza i prostsza, a żadna z obecnych funkcji nie znika.

## Positioning

Własne narzędzie jednej firmy, a nie usługa oferowana na rynku. Łączy pliki firmy, przekazywanie ich klientom i przygotowanie wycen pod jednym logowaniem i we własnej domenie.

## Operating Context

- Adres produkcyjny: `https://chmura.blokserwis.pl`. Logowanie przez Clerk.
- Widoki: pliki wspólne, pliki prywatne, wyceny, udostępnienia, kosz, panel administracyjny oraz publiczna strona linku `/s/...`.
- Typowa praca na plikach: przejście do folderu, wgranie jednego lub wielu plików, podgląd, zmiana nazwy, przeniesienie, pobranie, udostępnienie linkiem.
- Transfery trwają podczas przechodzenia między widokami. Zamknięcie lub przeładowanie karty je przerywa.
- Wycena powstaje z arkusza XLSX lub ręcznie, opcjonalnie z pomocą AI przy nazwach, opisach i zakresie, a kończy się zatwierdzonym PDF.
- Przykładowa wycena dotyczy monitoringu: sprzęt, montaż i konfiguracja.

## Capabilities and Constraints

**Stałe ograniczenia redesignu:**

- Zmienia się interfejs, a nie działanie funkcji, uprawnienia ani kontrakty API.
- Wygląd PDF wyceny jest poza zakresem. Obowiązuje wzór `docs/wyceny/wzor-glowny.pdf`.
- Telefon i komputer są równorzędne: pełna obsługa od 320 px szerokości, cele dotykowe co najmniej 44 × 44 px.
- Jasny i ciemny motyw są równorzędne i wynikają z ustawień systemu.

**Można zmienić:**

- Nawigację, podział widoków i adresy tras. Wysłane już klientom linki `/s/...` muszą nadal działać, bo należą do istniejących funkcji.
- Zasady wizualne z `docs/ui-guidelines.md`. Dokument opisuje obecny interfejs i zostanie zastąpiony.

**Fakty techniczne:**

- SvelteKit, Svelte 5, Tailwind 4 i bits-ui, wdrożenie na Cloudflare Workers.
- Pliki trafiają do R2 lub RustFS. Tryb Auto wybiera miejsce sam, a administrator może dla swoich plików wybrać w karcie Magazyn R2 albo Direct, czyli prosto na RustFS. Serwer z RustFS nie działa całą dobę, więc Direct jest wyszarzony, gdy serwer jest nieosiągalny. Duże pliki idą w częściach prosto do R2, bez serwera. Plik z RustFS otworzony przy wyłączonym serwerze mówi o tym wprost, także w linku. W sieci domowej Direct i pobieranie z RustFS mogą omijać tunel, jeśli serwer ma lokalny adres, a użytkownik zgodził się na dostęp do sieci lokalnej. Plakietka „Direct” przy postępie mówi, że plik właśnie idzie tą drogą, a „Direct-Ready” przy przycisku Dodaj, że pójdą nią nowe pliki.
- Limity przesyłania i magazynu pochodzą z backendu. Ustawienia administracyjne widzą tylko osoby z uprawnieniami.
- Linki publiczne mogą mieć hasło, datę wygaśnięcia, limit pobrań i własny adres.
- AI w wycenach nie zmienia ilości, cen, VAT ani sum, a jej propozycje wymagają akceptacji.

**Język i nazwy:** interfejs jest po polsku. Używane nazwy: Pliki wspólne, Pliki prywatne, Wyceny, Udostępnienia, Kosz, Administracja.

**Nierozstrzygnięte:** czy i jak zmienić nawigację oraz podział widoków.

## Brand Commitments

- Nazwa „Chmura Blokserwis” zostaje.
- Znak chmury z `src/lib/assets/favicon.svg` zostaje.

## Evidence on Hand

- Wzór wyceny na danych przykładowych: `docs/wyceny/wzor-glowny.pdf`. Zawiera logo firmy.
- Zapis testów interfejsu i otwartych braków z 13 listopada 2026: `docs/ui-acceptance.md`.
- Wcześniejszy plan poprawek interfejsu: `docs/superpowers/plans/2026-11-12-ui-ux-polish.md`.
- Brak badań z użytkownikami, statystyk użycia i opinii klientów. Nie należy ich wymyślać.

## Product Principles

1. Pliki są najważniejsze. Wyceny i udostępnianie nie mogą utrudniać codziennej pracy na plikach.
2. Projektujemy dla osób, które używają narzędzia stale. Szybkość powtarzalnych czynności jest ważniejsza niż wprowadzanie nowych osób.
3. Telefon to pełnoprawne miejsce pracy, a nie okrojona wersja.
4. Klient z linkiem ma od razu wiedzieć, od kogo jest plik i jak go pobrać, bez znajomości aplikacji.
5. Interfejs mówi prawdę o stanie danych: postęp, błąd i konflikt są widoczne, a praca użytkownika nie ginie.

## Accessibility & Inclusion

Nie przyjęto formalnego standardu jako wymogu. WCAG 2.2 AA było celem w `docs/ui-guidelines.md`, ale nie zostało potwierdzone jako wymaganie redesignu.
