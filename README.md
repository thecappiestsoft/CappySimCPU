# CappySimCPU

🌐 **Opis, zrzuty ekranu i wskazówki dla nauczycieli:** [CappySimCPU na CappySoft.pl](https://cappysoft.pl/2026/12/22/cappysimcpu/)

**Symulator prostego 8-bitowego komputera CappyTron-8.** Piszesz program w asemblerze i oglądasz krok po kroku, jak procesor pobiera, dekoduje i wykonuje rozkazy. Działa w przeglądarce, bez instalacji, konta i internetu, po polsku i po angielsku. Dla liceum, technikum i kół informatycznych.

**Uruchom:** [app.cappysoft.pl/CappySimCPU](https://app.cappysoft.pl/CappySimCPU/) albo otwórz `index.html` lub jednoplikową wersję `dist/CappySimCPU.html`.

## Co jest w środku

- **Schemat procesora:** rejestry, ALU, flagi, stos i podświetlone drogi, którymi płyną bity.
- **Wyjaśnienia flag:** np. „200 + 100 = 300, a to nie mieści się w 8 bitach, więc zostaje 44 i C=1”.
- **Wykonanie:** krok, krok wstecz (do 5000 rozkazów), bieg od 1 Hz do 20 kHz, punkty przerwania.
- **Liczby w czterech postaciach:** DEC, BIN, HEX i U2.
- **Pamięć 256 bajtów i ekran 32 × 32** w 16 kolorach, klawiatura i piszczyk jako porty.
- **18 zadań** w pięciu działach. Program ocenia się po działaniu, a gwiazdki zależą od liczby rozkazów i cykli.
- **Zapis** do pliku `.cappycpu` i do linku. Nic nie trafia na serwer.

## Dla programistów

- `js/cpu.js` – procesor i asembler, `js/tasks.js` – zadania, `js/app.js` – interfejs
- `node tools/test.js` – testy procesora i wzorcowych rozwiązań
- `node tools/bundle.js` – buduje `dist/CappySimCPU.html`

To model uproszczony, nie prawdziwy układ. Licencja MIT. © 2026 [CappySoft.pl](https://cappysoft.pl)

## Program na Windows, macOS i Linux

Gotowe wersje, które działają bez internetu i przeglądarki, są w [wydaniach](https://github.com/thecappiestsoft/CappySimCPU/releases/latest). Nie mają płatnego podpisu, więc przy pierwszym uruchomieniu system pokaże ostrzeżenie.

Buduje je GitHub Actions z folderu [`desktop/`](desktop): podnieś wersję w `desktop/package.json`, scal zmianę i dodaj tag z tym samym numerem, np. `v1.0.1`. Paczki trafią do szkicu wydania.
