#!/usr/bin/env node
/* Testy procesora, asemblera i wzorcowych rozwiązań zadań. Użycie: node tools/test.js */
require('../js/cpu.js'); try { require('../js/tasks.js'); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; }
const KC = globalThis.KC; let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log((c ? '  ok   ' : '  BŁĄD ') + m); };
const go = (src, input) => { const p = KC.assemble(src); if (!p.ok) return { p }; const m = new KC.Machine(); m.load(p.bin, input); const end = m.run(); return { p, m, end }; };
console.log('Procesor');
let t = go('LDI A, 200\nLDI B, 100\nADD A, B\nHLT'); ok(t.m.r[0] === 44 && t.m.f.C === 1 && t.m.f.Z === 0, '200 + 100 = 44 i C=1');
t = go('LDI A, 5\nSUB A, 5\nHLT'); ok(t.m.r[0] === 0 && t.m.f.Z === 1 && t.m.f.C === 0, '5 − 5 = 0, Z=1');
t = go('LDI A, 3\nSUB A, 5\nHLT'); ok(t.m.r[0] === 254 && t.m.f.C === 1 && t.m.f.N === 1, '3 − 5 = 254 (−2 w U2), C=1, N=1');
t = go('LDI A, 100\nADD A, 100\nHLT'); ok(t.m.f.V === 1 && t.m.f.C === 0, '100 + 100 przepełnia U2: V=1');
t = go('LDI A, 0b10000001\nSHL A\nHLT'); ok(t.m.r[0] === 2 && t.m.f.C === 1, 'SHL wypycha bit do C');
t = go('LDI A, 255\nLDI B, 7\nINC A\nHLT'); ok(t.m.r[0] === 0 && t.m.f.Z === 1, 'INC 255 → 0');
t = go('LDI C, 10\nLDI A, 0\nloop: ADD A, C\nDEC C\nJNZ loop\nOUT 5, A\nHLT'); ok(t.m.out[0] === 55, `pętla 10+9+…+1 = ${t.m.out[0]}`);
t = go('LDI A, 42\nST [x], A\nLD B, [x]\nLDI C, x\nLD D, [C]\nHLT\nx: DB 0'); ok(t.m.r[1] === 42 && t.m.r[3] === 42, 'ST/LD bezpośrednio i przez rejestr');
t = go('LDI A, 7\nCALL dbl\nOUT 5, A\nHLT\ndbl: PUSH B\nMOV B, A\nADD A, B\nPOP B\nRET'); ok(t.m.out[0] === 14 && t.m.sp === 0xff, 'CALL/RET i stos');
t = go('IN A, 0\nIN B, 0\nADD A, B\nOUT 5, A\nHLT', [3, 4]); ok(t.m.out[0] === 7, 'wejście z portu 0');
t = go('LDI A, 3\nOUT 2, A\nLDI A, 4\nOUT 3, A\nLDI A, 9\nOUT 4, A\nHLT'); ok(t.m.vram[4 * 32 + 3] === 9, 'piksel na ekranie');
t = go('LDI A, 1\nLDI B, 2\nADD A, B\nST [9], A\nHLT'); const m = t.m, snap = [m.r.slice(), m.mem[9], m.cycles]; m.back(); m.back(); m.back(); ok(m.r[0] === 1 && m.mem[9] === 0 && m.pc === 6, 'krok wstecz cofa rejestry i pamięć'); m.step(); m.step(); m.step(); ok(m.r[0] === snap[0][0] && m.mem[9] === 3 && m.cycles === snap[2], 'i znów do przodu');
let p = KC.assemble('LDX A, 1\nADD A\nJMP nigdzie\nLDI A, 300'); ok(p.errors.length === 4 && p.errors.map(e => e.line).join() === '0,1,2,3', 'błędy w odpowiednich liniach: ' + p.errors.map(e => e.msg.split('|')[0]).join(' / '));
t = go('JMP 200'); ok(t.end === 'limit' || t.end === 'error', 'skok w pustą pamięć nie wiesza przeglądarki');
p = KC.assemble('x: DB "Hi", 3, x'); ok(p.bin[0] === 72 && p.bin[2] === 3 && p.bin[3] === 0, 'DB z tekstem i etykietą');
if (KC.demo) { t = go(KC.demo()); ok(t.p.ok && t.end === 'halt' && t.m.vram.filter(Boolean).length > 120, `kapibara się rysuje (${t.p.size} B)`); ok(KC.assemble(KC.demo(true)).ok, 'wersja angielska też'); }
if (KC.TASKS) { console.log('Zadania'); for (const T of KC.TASKS) { const r = KC.check(T, T.solution); ok(r.pass, `${T.id}: ${r.pass ? `${r.count} rozk., ${r.cycles} cykli, ${r.bytes} B` : r.why}`); if (T.solution && T.par) ok(r.count <= T.par[0], `${T.id}: wzór mieści się w progu 3★`); } }
console.log(bad ? `\nBłędy: ${bad}` : '\nWszystko w porządku'); process.exit(bad ? 1 : 0);
