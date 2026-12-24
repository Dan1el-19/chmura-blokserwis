# Panel administracyjny: projekt

Stan: czeka na akceptację właściciela. Kodu jeszcze nie ma. Szczegółowy plan wykonania powstanie po akceptacji.

## Cel

Właściciel ma w Chmurze jedno miejsce do zarządzania. Kolejne części dodaje agent na polecenie „dodaj do Chmury panel do administrowania X”: wypełnia gotowy szablon, zamiast wymyślać nawigację, uprawnienia, wygląd i testy od nowa.

**Nie robimy:** ekranu do wpinania kart, kart wczytywanych z zewnątrz, ról innych niż administrator, zmian na serwerach, kart na zapas.

## Co widać

- W menu nad „Ustawienia” pojawia się „Administracja”. Widzi ją tylko administrator.
- `/admin` pokazuje kafelki kart: ikona, nazwa i jedno zdanie opisu.
- `/admin/<karta>` to osobny ekran z powrotem do listy. Adres można zapisać w zakładkach.
- Osoba bez uprawnień, która wpisze adres ręcznie, widzi „Ta strona jest tylko dla administratora” i drogę do plików. Karta się wtedy nie wczytuje i o nic nie pyta serwera.

```text
Administracja

[ikona] Magazyn             [ikona] Linki klientów
Zajęte miejsce i limity     Wszystkie linki w jednym miejscu
```

## Kto jest administratorem

Dziś są dwie niezależne definicje:

| Serwer | Skąd bierze rolę | Stan dla strony |
|---|---|---|
| UniSourceCFL (pliki) | prywatne dane konta w Clerk | `GetUploadLimits` zwraca `canManage`; strona już z tego korzysta |
| UniSourceGO (wyceny, aplikacja) | rola w organizacji w Clerk | ma listę użytkowników i tryb pracy aplikacji, ale przeglądarka nie ma dziś do nich dostępu |

Panel używa `canManage`. To decyduje tylko o tym, co widać. **Dane chroni serwer:** metoda, która pokazuje lub zmienia coś tylko dla administratora, musi sama sprawdzać rolę. Jeśli karta potrzebuje metody, której nie ma albo która roli nie sprawdza, agent zgłasza brak i nie obchodzi go na stronie.

## Pierwsze karty

Obie działają na tym, co serwer plików już ma.

1. **Magazyn.** Zajęte miejsce i limity R2 oraz RustFS, największy plik. To obecna część „Ustawień”, przeniesiona bez zmiany działania. W „Ustawieniach” zostaje wybór miejsca zapisu i informacja o największym pliku, teraz dla każdego.
2. **Linki klientów.** Lista linków do plików wspólnych i własnych plików prywatnych: plik, adres, stan, liczba pobrań, ograniczenia. Filtr „Działające / Niedziałające / Wszystkie”. Przy linku: kopiuj, otwórz okno linku, wyłącz lub włącz, usuń z pytaniem. Dziś link widać tylko przy pliku, więc nie da się sprawdzić, co jest udostępnione. Prywatnych plików innych osób serwer nie pokazuje i karta tego nie zmienia. Same linki nie są tajemnicą administratora: do linków w plikach wspólnych ma już dostęp każdy zalogowany.

Magazyn sprawdza szablon na formularzu, a Linki na liście. To dwa najczęstsze rodzaje kart.

**Później, osobno:** użytkownicy i tryb pracy aplikacji (np. „tylko odczyt”). Wymagają zmian w UniSourceGO, które trzeba uzgodnić z osobą prowadzącą tam prace.

## Budowa

```text
src/lib/app/admin/
  cards.ts            lista kart: adres, nazwa, opis, ikona, komponent
  AdminPage.svelte    kafelki
  CardPage.svelte     uprawnienie, tytuł, powrót, wczytywanie, błąd
  storage/            karta Magazyn
  links/              karta Linki klientów
src/routes/(app)/admin/          dwie trasy, wspólne dla wszystkich kart
docs/admin-cards.md   instrukcja dla agentów
```

- Dodanie karty to nowy katalog i jeden wpis w `cards.ts`. Menu, tras i sprawdzania uprawnień się nie dotyka.
- Komponent karty wczytuje się dopiero po otwarciu, więc karty nie spowalniają pracy na plikach.
- Karta dostaje gotowe: tytuł, powrót, uprawnienie, szkielet i ekran błędu. Sama daje treść i zapytania.
- `showsFiles` w `paths.ts` uznaje każdy nieznany adres za listę plików, więc `/admin` trzeba tam dopisać.
- Wspólne testy przechodzą po całej liście: unikalne adresy, komplet opisów, brak wczytywania bez uprawnień. Nowa karta jest nimi objęta od razu.

## Instrukcja dla agentów

`docs/admin-cards.md` prowadzi po kolei: sprawdź, czy serwer ma potrzebne metody i sam pilnuje roli; wybierz wzór (formularz albo lista); dodaj katalog i wpis; napisz test karty; sprawdź telefon, komputer i oba motywy. Podaje też, kiedy się zatrzymać i zapytać: brak metody na serwerze, działanie nieodwracalne, dane osobowe.

`AGENTS.md` dostaje krótki odsyłacz z frazami „panel”, „karta”, „administrowanie”, żeby agent trafił na instrukcję sam.

## Rozważone sposoby

| Sposób | Ocena |
|---|---|
| **Lista kart w kodzie i wspólna rama** | wybrany: jedno miejsce do zmiany, błędy wykrywa kontrola typów i testy |
| Osobna trasa dla każdej karty, instrukcja „skopiuj poprzednią” | mniej kodu na start, ale uprawnienia i wygląd rozjeżdżają się z każdą kopią |
| Karty opisane danymi, formularze rysowane automatycznie | szybkie dla prostych pól, ale pierwsza nietypowa karta wymaga obejścia |

## Kiedy gotowe

- Obie karty działają na telefonie i komputerze, w jasnym i ciemnym motywie.
- Osoba bez uprawnień nie widzi wejścia, a pod bezpośrednim adresem dostaje odmowę.
- Limity zapisują się jak dotąd, także przy zmianie z drugiego okna.
- Próba szablonu: agent bez znajomości tej pracy dodaje na próbę kartę, mając tylko polecenie i instrukcję. Poza jej katalogiem zmienia jeden wpis. Próbnej karty nie łączymy.
