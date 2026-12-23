# Zasady UI Chmury Blokserwis

Obowiązują dla nowego interfejsu w `src/lib/app`. Decyzje opisuje
[projekt](superpowers/specs/2026-12-22-nowy-interfejs-design.md).

## Kolor i pismo

- Kolory są tylko w `src/lib/app/app.css`, osobno dla jasnego i ciemnego motywu. Komponent używa nazwy, np. `bg-panel` albo `text-muted`. Pilnuje tego `tokens.test.ts`. Jedyny wyjątek to znak Google.
- Motyw wynika z ustawień systemu.
- Niebieski oznacza zaznaczenie i najważniejszy przycisk. Szkło mogą mieć elementy, które leżą nad stroną: dolne paski, menu, okna, komunikaty i podniesiona kropla przełącznika. Tekst na szkle musi być czytelny w obu motywach. Menu, okna i komunikaty używają klasy `glass`.
- Pismo: Figtree. Tekst podstawowy 15 px, pola 16 px, bo mniejsze iPhone powiększa razem ze stroną.

## Rozmiary

| Element | Komputer | Telefon |
|---|---|---|
| Układ | od 900 px (`desk:`), panel boczny 264 px | nagłówek z rozwijanym menu |
| Przycisk | 40 px, promień 12 px | 44 px |
| Pole i przycisk formularza | 48 px, promień 16 px | 52 px |
| Wiersz listy | 44 px | 60 px |
| Wiersz kosza | 48 px | 62 px |
| Wiersz na stronie klienta | 56 px | 64 px |
| Wiersz wyceny | 48 px | 68 px |
| Górny pasek | brak | 54 px, klasa `phone-bar` |
| Pozycja menu działań | 38 px | 46 px |
| Pozycja nawigacji | 38 px | 52 px |
| Tytuł strony | 25 px | 23 px |

Rozmiary pisma podajemy w `rem`, żeby działało powiększenie tekstu w telefonie.

Na telefonie tytuł otwartej strony stoi w górnym pasku. Nazwa „Chmura Blokserwis” jest w menu i na logowaniu. To świadoma różnica względem makiet, tak samo jak większy odstęp nad nagłówkiem grupy niż pod nim.

Każda strona na telefonie, także logowanie, strona klienta i szkielet, ma górny pasek z klasy `phone-bar`. Dzięki temu nazwa stoi wszędzie na tej samej wysokości co w plikach.

Każdy wiersz plików i wycen ma na końcu menu „⋯” z tymi samymi działaniami co pasek zaznaczenia. Makiety pokazywały je dopiero po zaznaczeniu, a wycen nie dało się zaznaczać. To świadoma różnica. Na telefonie „⋯” znika, gdy coś jest zaznaczone, bo dotknięcie wiersza wtedy zaznacza.

## Wyceny

- Na komputerze działania kroku stoją w nagłówku strony, na telefonie w pasku na dole. Pasek ma mocniejsze tło niż zaznaczanie plików, bo leży na białym PDF.
- W nagłówku telefonu jest nazwa kroku, a nad nią nazwa wyceny. Pięć kresek pokazuje postęp.
- Błąd działania widać zawsze: pod nagłówkiem na komputerze i nad przyciskami na telefonie.
- Na telefonie wiersz listy ma zawsze dwie linie: nazwę, a pod nią klienta i cenę. Długie teksty są skracane. Numer i data są po otwarciu wyceny, a szkic od zatwierdzonej odróżnia kolor ikony. Makieta miała trzy linie i więcej danych. To świadoma różnica.
- Mówimy „wersja”, nie „rewizja”.
- Archiwizacja działa od razu i ma „Cofnij”. Usunięcie jest na zawsze, także dla zatwierdzonej wyceny, więc pyta i pokazuje jej numer.

## Zachowanie

- Zmianę pliku widać od razu. Po wyrzuceniu do kosza komunikat ma „Cofnij”. O usunięcie do kosza nie pytamy.
- Usunięcie na zawsze i usunięcie linku pytają i czekają na serwer.
- Okna na telefonie są kartą odsuniętą o 8 px od brzegów, na komputerze stoją na środku. Na telefonie górne rogi okna są duże, a dolne mają `rounded-b-edge` (20 px), bo leżą przy prostej krawędzi przeglądarki.
- Każde działanie dostępne przeciąganiem albo skrótem ma też przycisk lub pozycję w menu.

- Cel dotykowy na telefonie ma co najmniej 44 px. Całość działa od 320 px bez przewijania w bok.
- Długa nazwa jest skracana przed rozszerzeniem.
- To, czego nie można kliknąć, nie wygląda na klikalne. Nieczynnych przycisków nie pokazujemy, poza zapisem formularza bez zmian lub z błędem.
- Błąd mówi, co się stało, i ma drogę dalej: `Spróbuj ponownie` albo link. Wczytane dane zostają.
- Menu i okno zamyka Escape, a fokus wraca na przycisk, który je otworzył.
- Zaznaczenie przełącznika podnosi się po przytrzymaniu i daje się przeciągnąć. Wybór zapisuje się dopiero po puszczeniu. Kropla nie rozmywa tła, żeby ruch był płynny na telefonie.
- Animacje działają tylko przy `prefers-reduced-motion: no-preference`.
- Strona klienta nie pokazuje nic z wnętrza Chmury. Mówi, co zrobić, a przy awarii daje `Spróbuj ponownie`.
- Wszystkie teksty są po polsku.
