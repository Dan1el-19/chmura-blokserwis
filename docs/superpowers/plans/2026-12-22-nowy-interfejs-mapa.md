# Nowy interfejs: mapa prac

Projekt: [2026-12-22-nowy-interfejs-design.md](../specs/2026-12-22-nowy-interfejs-design.md). Każdy etap to osobny pull request i osobny szczegółowy plan. Plany etapów 1 i 2 są gotowe. Plan każdego następnego powstaje tuż przed jego startem, bo opiera się na nazwach i kształcie kodu z poprzedniego.

| Etap | Co powstaje | Koniec, gdy | Ruch właściciela |
|---|---|---|---|
| [1a. Biblioteki](2026-12-22-nowy-interfejs-etap-1.md) | najnowsze wersje, wygląd bez zmian | całe CI zielone, produkcja działa jak dotąd | połączenie PR |
| [1b. Wdrażanie przez `cf`](2026-12-22-nowy-interfejs-etap-1.md) | adapter 10, `cloudflare.config.ts` | nowa wersja wdrożona nowym poleceniem | zmiana polecenia w Cloudflare tuż przed połączeniem |
| [2. Fundament](2026-12-22-nowy-interfejs-etap-2.md) | `/nowa`: logowanie, panel, menu na telefonie, lista plików do odczytu | da się przejść po folderach w nowym wyglądzie | obejrzenie `/nowa` |
| 3. Pliki | wszystkie działania na plikach | lista funkcji niżej, część „Pliki”, odhaczona | dzień próby na `/nowa` |
| 4. Udostępnij, kosz, ustawienia | okno linku, kosz, jedna strona ustawień | część „Linki, kosz, ustawienia” odhaczona | obejrzenie |
| 5. Strona klienta | `/s/...` w nowym wyglądzie, remote functions | stare linki, hasła i pobieranie działają | otwarcie prawdziwego linku na telefonie |
| 6. Wyceny | nowy wygląd na obecnym działaniu | testy wycen przechodzą na nowych ekranach | przejście jednej wyceny |
| 7. Podmiana | nowy interfejs na głównych adresach, usunięty stary kod | brak starego kodu, dokumentacja aktualna | zgoda na podmianę |

Etap 1b może poczekać. Etapy 2–7 od niego nie zależą.

## Funkcje, które muszą przetrwać

Spis z obecnego kodu. Etap nie kończy się, dopóki jego część nie jest odhaczona w PR.

**Pliki (etap 3)**
- foldery: otwieranie, ścieżka, tworzenie, adres `?folder=` do wysłania współpracownikowi
- sortowanie po nazwie, dacie dodania, dacie zmiany i rozmiarze; filtr typu pliku
- wyszukiwanie, doczytywanie długich list, powrót do miejsca przewinięcia
- zmiana nazwy, przenoszenie (okno i przeciąganie), także między plikami wspólnymi i prywatnymi
- zaznaczanie wielu (Shift, przytrzymanie na telefonie), zbiorcze pobieranie, przenoszenie i kosz
- podgląd zdjęć, PDF, dźwięku, wideo i tekstu; pobieranie
- przesyłanie wyborem i przeciąganiem, konflikt nazw (zachowaj oba, zastąp, pomiń), wstrzymanie, wznowienie, anulowanie, wznowienie po zamknięciu karty, ostrzeżenie przy zamykaniu karty w trakcie
- szczegóły pliku, w tym miejsce przechowywania

**Linki, kosz, ustawienia (etap 4)**
- link: własny adres, etykieta, hasło, limit pobrań, termin, wstrzymanie, unieważnienie, usunięcie, kopiowanie linku i bezpośredniego adresu pobierania
- kosz plików wspólnych i prywatnych, przywracanie z konfliktem nazwy, trwałe usuwanie, działania zbiorcze
- domyślne miejsce przechowywania; limity magazynu dla administratora

**Strona klienta (etap 5):** plik i folder, hasło, podgląd, pobieranie, wygasły lub wyłączony link.

**Wyceny (etap 6):** wszystko, łącznie z wyborem organizacji.

## Ustalenia dla etapu 3 wynikające z API

- **Wyszukiwanie obejmuje całą przestrzeń.** `SearchEntries` nie zna folderu. Pole nazywa się „Szukaj w plikach wspólnych” albo „Szukaj w plikach prywatnych”, a nie „Szukaj w tym folderze” jak w makiecie. Wynik pokazuje folder, w którym leży plik.
- **Filtr typu pliku** nie ma miejsca w makietach. Trafia do menu sortowania.
- **Podział listy według dat** da się zrobić w przeglądarce, bo API zwraca najpierw foldery, a potem pliki w wybranej kolejności.
