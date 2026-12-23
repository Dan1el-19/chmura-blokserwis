# Nowy interfejs: mapa prac

Tu zaczyna wykonawca. Projekt: [2026-12-22-nowy-interfejs-design.md](../specs/2026-12-22-nowy-interfejs-design.md). Makiety daje właściciel: paczka `makiety-chmury.zip` (zrzuty i źródła HTML) albo klikalna kanwa https://claude.ai/artifact/TpnaoTTsu4Tzyz7Q8ErbxR. Nie ma ich w repozytorium, bo jest publiczne. Bez makiet nie zaczynamy etapu 2.

Każdy etap to osobny pull request. Gotowe są szczegółowe plany etapów 1 i 2 oraz backendu (plan backendu leży w prywatnym repozytorium `UniSourceCFL`). Plan każdego następnego etapu wykonawca pisze tuż przed jego startem, bo opiera się na nazwach z poprzedniego.

| Etap | Co powstaje | Koniec, gdy | Ruch właściciela |
|---|---|---|---|
| [1. Technologie](2026-12-22-nowy-interfejs-etap-1.md) | najnowsze wersje i wdrażanie przez `cf`, stary wygląd | całe CI zielone, wdrożenie udane | zmiana polecenia w Cloudflare tuż przed połączeniem |
| [2. Fundament](2026-12-22-nowy-interfejs-etap-2.md) | usunięty stary interfejs; logowanie, panel, menu na telefonie, lista plików do odczytu | da się zalogować i przejść po folderach | konto testowe, sprawdzenie logowania na produkcji |
| Backend (`UniSourceCFL`: `docs/plans/2026-12-22-search-folder-trash-origin.md`) | szukanie w folderze, pochodzenie elementu w koszu | wdrożone na produkcji | połączenie PR w `UniSourceCFL` |
| [3. Pliki](2026-12-22-nowy-interfejs-etap-3.md) | wszystkie działania na plikach | część „Pliki” niżej odhaczona | dzień próby |
| [4. Udostępnij, kosz, ustawienia](2026-12-22-nowy-interfejs-etap-4.md) | okno linku, kosz, jedna strona ustawień | część „Linki, kosz, ustawienia” odhaczona | obejrzenie |
| [5. Strona klienta](2026-12-22-nowy-interfejs-etap-5.md) | `/s/...` w nowym wyglądzie, remote functions | stare linki, hasła i pobieranie działają | otwarcie prawdziwego linku na telefonie |
| [6. Wyceny](2026-12-22-nowy-interfejs-etap-6.md) | nowy wygląd na obecnym działaniu | testy wycen przechodzą na nowych ekranach | przejście jednej wyceny |

Backend można robić równolegle z etapami 1 i 2. Musi być wdrożony przed połączeniem etapu 3.

## Zasady dla wykonawcy

- Cała strona Chmury może nie działać aż do końca prac, razem z linkami klientów i wycenami.
- Backend (`UniSourceCFL`) działa cały czas. Wyłączenie wymaga wcześniejszego uzgodnienia terminu z właścicielem.
- Zmiany w `UniSourceCFL` ograniczają się do planu backendu. `UniSource` jest tylko do odczytu.
- Połączenie z `main` to wdrożenie. Łączy właściciel.
- Repozytorium jest publiczne. Haseł, kluczy tajnych, makiet i prawdziwych nazw plików firmy nie zapisujemy w nim, w opisach PR ani na zrzutach.
- Stary kod do podejrzenia: commit `4a8cb99` (`git show 4a8cb99:src/lib/components/StoragePage.svelte`).
- Brak w kontrakcie API zgłaszamy właścicielowi, zamiast go obchodzić.

## Czego potrzeba od właściciela

| Kiedy | Co |
|---|---|
| przed etapem 1 | połączenie PR #7 i PR z planem backendu, dostęp wykonawcy do obu repozytoriów i do makiet |
| etap 1, tuż przed połączeniem | polecenie wdrożenia w Cloudflare: `npx cf deploy --prebuilt` |
| przed etapem 2 | konto testowe w deweloperskiej instancji Clerk, przekazane poza repozytorium; włączone w niej klucze dostępu i wyłączona otwarta rejestracja, tak jak na produkcji |
| koniec etapu 2 | sprawdzenie na produkcji hasła, Google, klucza dostępu, kodu na nowym urządzeniu i zmiany hasła |

## Funkcje, które muszą powstać

Spis z obecnego kodu. Etap nie kończy się, dopóki jego część nie jest odhaczona w PR.

**Pliki (etap 3, gotowe)**
- foldery: otwieranie, ścieżka, tworzenie, adres `?folder=` do wysłania współpracownikowi
- sortowanie po nazwie, dacie dodania, dacie zmiany i rozmiarze; filtr typu pliku
- wyszukiwanie w otwartym folderze, doczytywanie długich list, powrót do miejsca przewinięcia
- zmiana nazwy, przenoszenie (okno i przeciąganie), także między plikami wspólnymi i prywatnymi
- zaznaczanie wielu (Shift, przytrzymanie na telefonie), zbiorcze pobieranie, przenoszenie i kosz
- podgląd zdjęć, PDF, dźwięku, wideo i tekstu; pobieranie
- przesyłanie wyborem i przeciąganiem, konflikt nazw (zachowaj oba, zastąp, pomiń), wstrzymanie, wznowienie, anulowanie, wznowienie po zamknięciu karty, ostrzeżenie przy zamykaniu karty w trakcie
- szczegóły pliku, w tym miejsce przechowywania

**Linki, kosz, ustawienia (etap 4, gotowe; bez etykiet i unieważniania, zgodnie z planem etapu)**
- link: własny adres, hasło, limit pobrań, termin, wstrzymanie, usunięcie, kopiowanie linku i bezpośredniego adresu pobierania
- kosz plików wspólnych i prywatnych z folderem, z którego pochodzi element; przywracanie z konfliktem nazwy, trwałe usuwanie, działania zbiorcze
- domyślne miejsce przechowywania; limity magazynu dla administratora

**Strona klienta (etap 5, gotowe):** plik i folder, hasło, podgląd, pobieranie, wygasły lub wyłączony link. Adresy `/s/...` wysłane przed przebudową muszą znowu działać.

**Wyceny (etap 6):** wszystko, łącznie z wyborem organizacji. Wracają trasy `/wyceny`, konfiguracje testów `quotes-*` i ich kroki w CI, usunięte w etapie 2.

## Ustalenia dla etapu 3

- **Zaczynamy od nowego kontraktu:** skopiuj `catalog.proto` z wdrożonego commita `UniSourceCFL`, uruchom `pnpm proto:generate`, potem `pnpm proto:check && pnpm proto:check:backend <ścieżka do UniSourceCFL> && pnpm check`. Commit: `Update the catalog contract`.
- **Szukanie:** na najwyższym poziomie pole nazywa się „Szukaj w plikach wspólnych” albo „Szukaj w plikach prywatnych” i obejmuje wszystko. W folderze nazywa się „Szukaj w tym folderze”, przekazuje `parentId` i obejmuje także podfoldery. Wynik pokazuje folder, w którym leży plik.
- **Filtr typu pliku** nie ma miejsca w makietach. Trafia do menu sortowania.
- **Podział listy według dat** da się zrobić w przeglądarce, bo API zwraca najpierw foldery, a potem pliki w wybranej kolejności.
