# Panel administracyjny: projekt

Stan: zaakceptowany przez właściciela 24 grudnia 2026, razem ze zmianą w UniSourceGO.

## Cel

Właściciel ma w Chmurze jedno miejsce do zarządzania. Kolejne części dodaje agent na polecenie „dodaj do Chmury panel do administrowania X”: wypełnia gotowy szablon, zamiast wymyślać nawigację, uprawnienia, wygląd i testy od nowa.

**Nie robimy:** ekranu do wpinania kart, kart wczytywanych z zewnątrz, ról innych niż administrator, zmian w aplikacji na telefon, kart na zapas.

## Co widać

- Na dole menu pojawia się „Administracja”. Widzi ją tylko administrator.
- `/admin` pokazuje kafelki kart: ikona, nazwa i jedno zdanie opisu.
- `/admin/<karta>` to osobny ekran z powrotem do listy. Adres można zapisać w zakładkach.
- Osoba bez uprawnień, która wpisze adres ręcznie, widzi „Ta strona jest tylko dla administratora” i drogę do plików. Karta się wtedy nie wczytuje i o nic nie pyta serwera.

```text
Administracja

[ikona] Aplikacja            [ikona] Użytkownicy          [ikona] Magazyn
Tryb pracy i funkcje         Role, wersje i aktywność     Zajęte miejsce i limity
```

## Skąd biorą się dane

Aplikacja na telefon (`blokserwis-native`) ma już część dla administratora, ale nie trzyma tych danych u siebie. Czyta je i zmienia przez UniSourceGO. Panel łączy się więc z dwoma serwerami, a w aplikacji nic się nie zmienia.

| Serwer | Co ma dla administratora | Czy strona może z tego korzystać dziś |
|---|---|---|
| UniSourceCFL (pliki) | zajęte miejsce i limity | tak, robi to w „Ustawieniach” |
| UniSourceGO (wyceny, aplikacja) | tryb pracy aplikacji, przełączniki funkcji, historia ich zmian, lista użytkowników | nie, te funkcje przyjmują tylko aplikację z telefonu |

Każdy serwer sam rozpoznaje administratora i robi to po swojemu: UniSourceCFL po roli zapisanej przy koncie, UniSourceGO po roli w organizacji. Wejście „Administracja” pokazuje się na podstawie `canManage` z UniSourceCFL. To decyduje tylko o tym, co widać. **Dane chroni serwer:** metoda dla administratora sama sprawdza rolę. Gdy odmówi, karta pokazuje wspólny komunikat o braku uprawnień.

## Zmiana w UniSourceGO

Osobny PR, wdrożony przed kartami, które go potrzebują. Dodaje wejście dla strony do funkcji, które już są:

- odczyt i zmiana trybu pracy oraz przełączników, powrót do wcześniejszej wersji, historia zmian,
- lista użytkowników.

Wejście wymaga ważnego logowania z adresu Chmury i roli administratora, sprawdzanych przy każdym żądaniu. Nie luzuje zasad dla aplikacji i nie rejestruje przeglądarki jako telefonu. Zapis ma podać numer wersji, tak jak dziś, więc dwie osoby nie nadpiszą sobie zmian. W historii zostaje, kto zmienił.

## Pierwsze karty

1. **Magazyn.** Zajęte miejsce, limity R2 oraz RustFS i największy plik. To obecna część „Ustawień”, przeniesiona bez zmiany działania. Od 2026-12-24 jest tu też wybór miejsca zapisu, a „Ustawień” nie ma w menu (decyzja właściciela). Zwykłe konta zapisują zawsze w trybie Auto.
2. **Aplikacja.** Tryb pracy: normalny, tylko na telefonie (bez synchronizacji), tylko odczyt, przerwa techniczna z komunikatem. Przełączniki: konflikty, wyszukiwanie w Fakturowni, cofanie zmian. Pod spodem historia zmian z przyciskiem `Przywróć`. Zmiana trybu działa u wszystkich, więc przed zapisem jest pytanie, które mówi, co przestanie działać.
3. **Użytkownicy.** Osoba, rola, stan konta, ostatnia aktywność, wersja aplikacji. Tylko podgląd, bo serwer nie ma zmiany roli ani blokowania. Konta i role zmienia się nadal w Clerk.

**Później, osobno:** lista wszystkich linków klientów, wydania aplikacji, blokowanie telefonów.

## Kolejność

1. Chmura: panel, instrukcja dla agentów i karta Magazyn. Działa bez zmian na serwerze.
2. UniSourceGO: wejście dla strony.
3. Chmura: karty Aplikacja i Użytkownicy, dodane już według instrukcji. To zarazem próba szablonu.

## Budowa

```text
src/lib/app/admin/
  cards.ts            lista kart: adres, nazwa, opis, ikona, komponent
  AdminPage.svelte    kafelki
  CardPage.svelte     tytuł, powrót, wczytanie karty
  AdminGate.svelte    uprawnienie
  CardQuery.svelte    szkielet, błąd i odmowa serwera
  storage/            karta Magazyn
  app/                karta Aplikacja
  users/              karta Użytkownicy
src/routes/(app)/admin/          dwie trasy, wspólne dla wszystkich kart
docs/admin-cards.md   instrukcja dla agentów
```

- Dodanie karty to nowy katalog i jeden wpis w `cards.ts`. Menu, tras i sprawdzania uprawnień się nie dotyka.
- Komponent karty wczytuje się dopiero po otwarciu, więc karty nie spowalniają pracy na plikach.
- Karta dostaje gotowe: tytuł, powrót, uprawnienie, szkielet i ekran błędu. Sama daje treść i zapytania.
- Wpis mówi, z którego serwera karta korzysta. Połączenie z UniSourceGO jest jedno, wspólne dla kart.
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

- Karty działają na telefonie i komputerze, w jasnym i ciemnym motywie.
- Osoba bez uprawnień nie widzi wejścia, a pod bezpośrednim adresem dostaje odmowę.
- Limity zapisują się jak dotąd, także przy zmianie z drugiego okna.
- Tryb zmieniony w Chmurze widać w aplikacji na telefonie, a zmianę w historii.
- Karty Aplikacja i Użytkownicy zmieniają poza swoimi katalogami tylko listę kart i wspólne połączenie z UniSourceGO. Jeśli trzeba ruszyć więcej, poprawiamy szablon.
