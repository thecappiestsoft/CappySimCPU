/* CappySimCPU – zadania. Sprawdzamy zachowanie programu (wejście → wyjście, ekran), nigdy jego tekst. */
(function (root) {
'use strict';
const KC = root.KC;
KC.SECTIONS = ['Pierwsze rozkazy|First instructions', 'Flagi i liczby|Flags and numbers', 'Pętle|Loops', 'Pamięć i stos|Memory and the stack', 'Ekran|The screen'];
const rnd = (n, lo, hi, seed) => { let s = seed; return Array.from({ length: n }, () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return lo + s % (hi - lo + 1); }); };
const io = (f, sets) => sets.map(i => ({ in: i, out: [].concat(f(...i)) }));
const px = (x, y) => y * 32 + x;
/* par – progi na 3★: [rozkazy, cykle]; 2★ dostaje się za samo rozwiązanie mieszczące się w 1,5× progu */
KC.TASKS = [
  { id: 'hello', s: 0, title: 'Pierwsza liczba|The first number', goal: 'Wyślij liczbę 7 na wyświetlacz (port 5).|Send the number 7 to the display (port 5).',
    tests: [{ in: [], out: [7] }], par: [3, 5], hint: 'LDI wpisuje liczbę do rejestru, OUT 5, A wysyła ją na wyświetlacz.|LDI puts a number in a register; OUT 5, A sends it to the display.',
    solution: 'LDI A, 7\nOUT 5, A\nHLT' },
  { id: 'sum2', s: 0, title: 'Kalkulator|Calculator', goal: 'Wczytaj dwie liczby z portu 0 i wyślij ich sumę.|Read two numbers from port 0 and output their sum.',
    tests: io((a, b) => (a + b) & 255, [[2, 3], [10, 20], [100, 27]]), par: [5, 10], hint: 'IN A, 0 wczytuje kolejną liczbę.|IN A, 0 reads the next number.',
    solution: 'IN A, 0\nIN B, 0\nADD A, B\nOUT 5, A\nHLT' },
  { id: 'diff', s: 0, title: 'Kto ma więcej?|Who has more?', goal: 'Wczytaj a i b. Wyślij a − b, a potem b − a.|Read a and b. Output a − b, then b − a.',
    tests: io((a, b) => [(a - b) & 255, (b - a) & 255], [[9, 4], [4, 9], [50, 50]]), par: [9, 17], hint: 'SUB zmienia pierwszy rejestr. Zrób kopię przez MOV.|SUB changes the first register. Make a copy with MOV.',
    solution: 'IN A, 0\nIN B, 0\nMOV C, A\nSUB A, B\nOUT 5, A\nSUB B, C\nOUT 5, B\nHLT' },
  { id: 'carry', s: 1, title: 'Czy się zmieści?|Will it fit?', goal: 'Wczytaj dwie liczby. Wyślij 1, jeśli ich suma nie mieści się w bajcie, w przeciwnym razie 0.|Read two numbers. Output 1 if their sum does not fit in a byte, otherwise 0.',
    tests: io((a, b) => a + b > 255 ? 1 : 0, [[200, 100], [100, 100], [255, 1], [128, 127]]), par: [8, 14], hint: 'Po ADD flaga C mówi, czy było przeniesienie. JC skacze, gdy C=1.|After ADD the C flag tells you whether there was a carry. JC jumps when C=1.',
    solution: 'IN A, 0\nIN B, 0\nLDI C, 0\nADD A, B\nJNC no\nINC C\nno: OUT 5, C\nHLT' },
  { id: 'neg', s: 1, title: 'Minus w U2|Minus in two’s complement', goal: 'Wczytaj liczbę i wyślij liczbę przeciwną w kodzie U2.|Read a number and output its negative in two’s complement.',
    tests: io(a => (-a) & 255, [[1], [5], [0], [128], [200]]), par: [5, 8], hint: 'W U2: odwróć bity i dodaj 1.|In two’s complement: flip the bits and add 1.',
    solution: 'IN A, 0\nNOT A\nINC A\nOUT 5, A\nHLT' },
  { id: 'times10', s: 1, title: 'Razy 10 bez mnożenia|Times 10 without multiplying', goal: 'Wczytaj liczbę 0–25 i wyślij ją razy 10.|Read a number 0–25 and output it times 10.',
    tests: io(a => a * 10, [[0], [1], [7], [25]]), par: [8, 12], hint: '10a = 8a + 2a. SHL mnoży przez 2.|10a = 8a + 2a. SHL multiplies by 2.',
    solution: 'IN A, 0\nSHL A\nMOV B, A\nSHL A\nSHL A\nADD A, B\nOUT 5, A\nHLT' },
  { id: 'odd', s: 1, title: 'Parzysta czy nie?|Even or odd?', goal: 'Dla każdej z 4 liczb wyślij 1, gdy jest nieparzysta, i 0, gdy parzysta.|For each of 4 numbers output 1 if it is odd and 0 if it is even.',
    tests: [{ in: [3, 8, 255, 0], out: [1, 0, 1, 0] }, { in: [12, 13, 14, 15], out: [0, 1, 0, 1] }], par: [8, 40], hint: 'Liczba jest nieparzysta, gdy jej najmłodszy bit to 1. Pomoże AND A, 1.|A number is odd when its lowest bit is 1. AND A, 1 helps.',
    solution: 'LDI C, 4\nl: IN A, 0\nAND A, 1\nOUT 5, A\nDEC C\nJNZ l\nHLT' },
  { id: 'countdown', s: 2, title: 'Odliczanie|Countdown', goal: 'Wczytaj n (1–20) i wyślij n, n−1, …, 1.|Read n (1–20) and output n, n−1, …, 1.',
    tests: io(n => Array.from({ length: n }, (_, i) => n - i), [[3], [1], [10]]), par: [5, 50], hint: 'DEC ustawia Z=1, gdy dojdzie do zera.|DEC sets Z=1 when it reaches zero.',
    solution: 'IN A, 0\nl: OUT 5, A\nDEC A\nJNZ l\nHLT' },
  { id: 'gauss', s: 2, title: 'Mały Gauss|Little Gauss', goal: 'Wczytaj n (1–22) i wyślij 1 + 2 + … + n.|Read n (1–22) and output 1 + 2 + … + n.',
    tests: io(n => n * (n + 1) / 2, [[1], [4], [10], [22]]), par: [7, 100], hint: 'Jeden rejestr liczy w dół, drugi zbiera sumę.|One register counts down, another collects the sum.',
    solution: 'IN C, 0\nLDI A, 0\nl: ADD A, C\nDEC C\nJNZ l\nOUT 5, A\nHLT' },
  { id: 'mul', s: 2, title: 'Mnożenie bez MUL|Multiplying without MUL', goal: 'Wczytaj a i b (wynik < 256) i wyślij a · b.|Read a and b (product < 256) and output a · b.',
    tests: io((a, b) => a * b, [[3, 4], [0, 9], [9, 0], [15, 17], [1, 1]]), par: [10, 80], hint: 'Dodawaj a tyle razy, ile wynosi b. Uważaj na b = 0.|Add a to itself b times. Watch out for b = 0.',
    solution: 'IN A, 0\nIN B, 0\nLDI C, 0\nCMP B, 0\nJZ e\nl: ADD C, A\nDEC B\nJNZ l\ne: OUT 5, C\nHLT' },
  { id: 'max', s: 2, title: 'Największa|The largest', goal: 'Wczytuj liczby, aż trafisz na 0. Wyślij największą.|Read numbers until you meet 0. Output the largest one.',
    tests: [{ in: [3, 9, 2, 0], out: [9] }, { in: [200, 7, 255, 1, 0], out: [255] }, { in: [5, 0], out: [5] }], par: [10, 60], hint: 'CMP A, B i JC: gdy A < B, flaga C będzie 1.|CMP A, B and JC: when A < B the C flag is 1.',
    solution: 'LDI A, 0\nl: IN B, 0\nCMP B, 0\nJZ e\nCMP A, B\nJNC l\nMOV A, B\nJMP l\ne: OUT 5, A\nHLT' },
  { id: 'reverse', s: 3, title: 'Na wspak|Backwards', goal: 'Wczytuj liczby do 0, a potem wyślij je w odwrotnej kolejności (bez zera).|Read numbers until 0, then output them in reverse order (without the zero).',
    tests: [{ in: [1, 2, 3, 0], out: [3, 2, 1] }, { in: [9, 0], out: [9] }, { in: [5, 4, 3, 2, 1, 0], out: [1, 2, 3, 4, 5] }], par: [14, 130], hint: 'Stos oddaje rzeczy w odwrotnej kolejności. Policz, ile położyłeś.|A stack gives things back in reverse order. Count how many you pushed.',
    solution: 'LDI C, 0\nl: IN A, 0\nCMP A, 0\nJZ o\nPUSH A\nINC C\nJMP l\no: CMP C, 0\nJZ e\nPOP A\nOUT 5, A\nDEC C\nJMP o\ne: HLT' },
  { id: 'table', s: 3, title: 'Suma tablicy|Sum of an array', goal: 'Pod adresami 200–204 leży 5 liczb. Wyślij ich sumę.|Addresses 200–204 hold 5 numbers. Output their sum.',
    tests: [[1, 2, 3, 4, 5], [10, 20, 30, 40, 50], [0, 0, 0, 0, 255]].map(d => ({ in: [], mem: { 200: d }, out: [d.reduce((a, b) => a + b, 0) & 255] })), par: [10, 70], hint: 'LD A, [C] czyta spod adresu, który jest w C. Zwiększaj C w pętli.|LD A, [C] reads from the address held in C. Increase C in a loop.',
    solution: 'LDI C, 200\nLDI D, 5\nLDI B, 0\nl: LD A, [C]\nADD B, A\nINC C\nDEC D\nJNZ l\nOUT 5, B\nHLT' },
  { id: 'sub', s: 3, title: 'Podprogram|A subroutine', goal: 'Wczytaj 3 liczby i wyślij kwadrat każdej (wyniki < 256). Napisz mnożenie raz i wołaj je przez CALL.|Read 3 numbers and output the square of each (results < 256). Write multiplication once and use CALL.',
    tests: io((a, b, c) => [a * a, b * b, c * c], [[2, 3, 4], [0, 1, 15]]), par: [16, 400], hint: 'Podprogram kończy się RET. Używane rejestry odłóż na stos.|A subroutine ends with RET. Save the registers it uses on the stack.',
    solution: 'LDI D, 3\nl: IN A, 0\nCALL sq\nOUT 5, B\nDEC D\nJNZ l\nHLT\nsq: LDI B, 0\nMOV C, A\nCMP C, 0\nJZ r\nm: ADD B, A\nDEC C\nJNZ m\nr: RET' },
  { id: 'dot', s: 4, title: 'Jeden piksel|One pixel', goal: 'Zapal na pomarańczowo (kolor 3) piksel w samym środku ekranu: x=16, y=16.|Light the pixel in the middle of the screen orange (colour 3): x=16, y=16.',
    tests: [{ in: [], screen: v => v[px(16, 16)] === 3 && v.reduce((a, b) => a + (b ? 1 : 0), 0) === 1 }], par: [7, 12], hint: 'Port 2 to X, port 3 to Y, a port 4 zapala piksel kolorem.|Port 2 is X, port 3 is Y, and port 4 lights the pixel with a colour.',
    solution: 'LDI A, 16\nOUT 2, A\nOUT 3, A\nLDI A, 3\nOUT 4, A\nHLT' },
  { id: 'line', s: 4, title: 'Horyzont|The horizon', goal: 'Narysuj zieloną (kolor 5) poziomą linię przez cały ekran w wierszu y=24.|Draw a green (colour 5) horizontal line across the whole screen at row y=24.',
    tests: [{ in: [], screen: v => { for (let x = 0; x < 32; x++) if (v[px(x, 24)] !== 5) return false; return v.reduce((a, b) => a + (b ? 1 : 0), 0) === 32; } }], par: [10, 200], hint: 'Ustaw Y raz, a potem zmieniaj X w pętli od 0 do 31.|Set Y once, then change X in a loop from 0 to 31.',
    solution: 'LDI A, 24\nOUT 3, A\nLDI B, 5\nLDI C, 0\nl: OUT 2, C\nOUT 4, B\nINC C\nCMP C, 32\nJNZ l\nHLT' },
  { id: 'diag', s: 4, title: 'Po skosie|Diagonal', goal: 'Narysuj przekątną z lewego górnego rogu do prawego dolnego dowolnym kolorem.|Draw the diagonal from the top left to the bottom right in any colour.',
    tests: [{ in: [], screen: v => { for (let i = 0; i < 32; i++) if (!v[px(i, i)]) return false; return v.reduce((a, b) => a + (b ? 1 : 0), 0) === 32; } }], par: [9, 200], hint: 'Na przekątnej x = y.|On the diagonal x = y.',
    solution: 'LDI B, 7\nLDI C, 0\nl: OUT 2, C\nOUT 3, C\nOUT 4, B\nINC C\nCMP C, 32\nJNZ l\nHLT' },
  { id: 'fill', s: 4, title: 'Prostokąt|A rectangle', goal: 'Zamaluj prostokąt 8 × 4 kolorem 11 (brązowy), lewy górny róg w (4, 20). Reszta ekranu ma zostać czarna.|Fill an 8 × 4 rectangle with colour 11 (brown), top left corner at (4, 20). Leave the rest of the screen black.',
    tests: [{ in: [], screen: v => { let n = 0; for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const inR = x >= 4 && x < 12 && y >= 20 && y < 24; if (inR && v[px(x, y)] !== 11) return false; if (v[px(x, y)]) n++; } return n === 32; } }], par: [16, 400], hint: 'Dwie pętle, jedna w drugiej: wiersze i kolumny.|Two loops, one inside the other: rows and columns.',
    solution: 'LDI B, 11\nLDI D, 20\nr: OUT 3, D\nLDI C, 4\nk: OUT 2, C\nOUT 4, B\nINC C\nCMP C, 12\nJNZ k\nINC D\nCMP D, 24\nJNZ r\nHLT' }
];

/* uruchamia program na wszystkich testach zadania; zwraca wynik i najgorszą liczbę cykli */
KC.check = (T, src) => {
  const p = KC.assemble(src); if (!p.ok) return { pass: false, why: 'Program ma błędy|The program has errors', errors: p.errors };
  let cycles = 0;
  for (const [k, t] of T.tests.entries()) {
    const m = new KC.Machine(); m.load(p.bin, t.in); if (t.mem) for (const a in t.mem) t.mem[a].forEach((v, i) => { m.mem[+a + i] = v; });
    const end = m.run(20000); cycles = Math.max(cycles, m.cycles);
    if (end === 'limit') return { pass: false, test: k, why: 'Program nie dochodzi do HLT (może pętla bez końca?)|The program never reaches HLT (an endless loop?)', m };
    if (end === 'error') return { pass: false, test: k, why: m.error, m };
    if (t.out && (m.out.length !== t.out.length || m.out.some((v, i) => v !== t.out[i]))) return { pass: false, test: k, why: `Dla wejścia [${t.in.join(', ')}] oczekiwano [${t.out.join(', ')}], a wyszło [${m.out.join(', ')}]|For input [${t.in.join(', ')}] expected [${t.out.join(', ')}] but got [${m.out.join(', ')}]`, m };
    if (t.screen && !t.screen(m.vram)) return { pass: false, test: k, why: 'Obrazek na ekranie jest inny niż w zadaniu|The picture on the screen is not what the task asks for', m };
  }
  return { pass: true, count: p.count, cycles, bytes: p.size };
};
KC.stars = (T, r) => !r.pass ? 0 : r.count <= T.par[0] && r.cycles <= T.par[1] ? 3 : r.count <= T.par[0] * 1.5 || r.cycles <= T.par[1] * 1.5 ? 2 : 1;

/* program startowy w piaskownicy: kapibara z odcinków (y, x, długość, kolor) */
KC.demo = en => {
  const cap = ['.........ee', '..bbbbbbbbbb', '.bbbbbbbbkbbb', 'bbbbbbbbbbbbk', 'bbbbbbbbbbbbb', 'bbbbbbbbbbb', '.dd.....dd'], C = { b: 11, e: 12, k: 15, d: 12 }, rows = [];
  cap.forEach((r, y) => { for (const m of r.matchAll(/([a-z])\1*/g)) rows.push([y + 14, m.index + 9, m[0].length, C[m[1]]]); });
  rows.push([21, 0, 32, 5], [22, 0, 32, 6], [4, 24, 4, 4], [5, 23, 6, 4], [6, 23, 6, 4], [7, 24, 4, 4]);
  const c = (a, b) => '; ' + (en ? b : a);
  return `${c('CappyTron-8 rysuje kapibarę.', 'CappyTron-8 draws a capybara.')}
${c('Dane to odcinki: y, x, długość, kolor. 255 kończy.', 'Data: segments y, x, length, colour. 255 ends.')}
        LDI C, pic
next:   LD A, [C]
        CMP A, 255
        JZ end
        OUT 3, A     ${c('wiersz Y', 'row Y')}
        INC C
        LD A, [C]    ${c('początek X', 'start X')}
        INC C
        LD B, [C]    ${c('długość', 'length')}
        INC C
        LD D, [C]    ${c('kolor', 'colour')}
        INC C
dot:    OUT 2, A
        OUT 4, D     ${c('piksel się zapala', 'the pixel lights up')}
        INC A
        DEC B
        JNZ dot
        JMP next
end:    HLT
pic:
` + rows.map(r => '        DB ' + r.join(', ')).join('\n') + '\n        DB 255\n';
};
})(typeof window !== 'undefined' ? window : globalThis);
