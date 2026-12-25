/* CappySimCPU – procesor CappyTron-8 i jego asembler. Działa w przeglądarce i w Node (testy). © 2026 CappySoft.pl, licencja MIT */
(function (root) {
'use strict';
const KC = root.KC = root.KC || {};
const REGS = ['A', 'B', 'C', 'D'];

/* Rozkazy. f – postać operandów: r (rejestr), rr (dwa rejestry), ri (rejestr i liczba), rm (rejestr i [adres]), mr ([adres] i rejestr),
   rp (rejestr i [rejestr]), pr ([rejestr] i rejestr), a (adres skoku), n (port), – (brak). c – liczba cykli. */
const OPS = [
  ['NOP', '-', 1, 'Nic nie robi.|Does nothing.'],
  ['HLT', '-', 1, 'Zatrzymuje procesor.|Stops the processor.'],
  ['MOV', 'rr', 1, 'Kopiuje drugi rejestr do pierwszego.|Copies the second register into the first.'],
  ['LDI', 'ri', 2, 'Wpisuje liczbę do rejestru.|Puts a number into a register.'],
  ['LD', 'rm', 3, 'Czyta bajt z pamięci do rejestru.|Reads a byte from memory into a register.'],
  ['LD', 'rp', 2, 'Czyta bajt spod adresu z rejestru.|Reads a byte from the address held in a register.'],
  ['ST', 'mr', 3, 'Zapisuje rejestr do pamięci.|Writes a register to memory.'],
  ['ST', 'pr', 2, 'Zapisuje rejestr pod adres z rejestru.|Writes a register to the address held in a register.'],
  ['ADD', 'rr', 1, 'Dodaje. Ustawia flagi Z, C, N, V.|Adds. Sets the Z, C, N and V flags.'],
  ['ADD', 'ri', 2, 'Dodaje liczbę.|Adds a number.'],
  ['SUB', 'rr', 1, 'Odejmuje. C=1 oznacza pożyczkę.|Subtracts. C=1 means a borrow.'],
  ['SUB', 'ri', 2, 'Odejmuje liczbę.|Subtracts a number.'],
  ['CMP', 'rr', 1, 'Odejmuje tylko „na próbę”: zmienia flagi, a rejestru nie.|Subtracts only to set the flags; the register stays.'],
  ['CMP', 'ri', 2, 'Porównuje z liczbą.|Compares with a number.'],
  ['AND', 'rr', 1, 'Iloczyn bitowy.|Bitwise AND.'],
  ['AND', 'ri', 2, 'Iloczyn bitowy z maską.|Bitwise AND with a mask.'],
  ['OR', 'rr', 1, 'Suma bitowa.|Bitwise OR.'],
  ['OR', 'ri', 2, 'Suma bitowa z maską.|Bitwise OR with a mask.'],
  ['XOR', 'rr', 1, 'Różnica symetryczna bitów.|Bitwise XOR.'],
  ['XOR', 'ri', 2, 'XOR z maską.|XOR with a mask.'],
  ['INC', 'r', 1, 'Zwiększa o 1.|Adds 1.'],
  ['DEC', 'r', 1, 'Zmniejsza o 1.|Subtracts 1.'],
  ['NOT', 'r', 1, 'Odwraca wszystkie bity.|Flips every bit.'],
  ['SHL', 'r', 1, 'Przesuwa bity w lewo (mnoży przez 2). Wypadający bit trafia do C.|Shifts bits left (times 2). The bit that falls out goes to C.'],
  ['SHR', 'r', 1, 'Przesuwa bity w prawo (dzieli przez 2). Wypadający bit trafia do C.|Shifts bits right (divides by 2). The bit that falls out goes to C.'],
  ['JMP', 'a', 2, 'Skacze zawsze.|Always jumps.'],
  ['JZ', 'a', 2, 'Skacze, gdy Z=1 (wynik był zerem).|Jumps when Z=1 (the result was zero).'],
  ['JNZ', 'a', 2, 'Skacze, gdy Z=0.|Jumps when Z=0.'],
  ['JC', 'a', 2, 'Skacze, gdy C=1 (przeniesienie albo pożyczka).|Jumps when C=1 (carry or borrow).'],
  ['JNC', 'a', 2, 'Skacze, gdy C=0.|Jumps when C=0.'],
  ['JN', 'a', 2, 'Skacze, gdy N=1 (wynik ujemny w U2).|Jumps when N=1 (negative in two’s complement).'],
  ['IN', 'rn', 2, 'Czyta bajt z portu.|Reads a byte from a port.'],
  ['OUT', 'nr', 2, 'Wysyła rejestr do portu.|Sends a register to a port.'],
  ['PUSH', 'r', 2, 'Kładzie rejestr na stos.|Pushes a register onto the stack.'],
  ['POP', 'r', 2, 'Zdejmuje bajt ze stosu do rejestru.|Pops a byte from the stack into a register.'],
  ['CALL', 'a', 3, 'Wywołuje podprogram: adres powrotu idzie na stos.|Calls a subroutine: the return address goes on the stack.'],
  ['RET', '-', 3, 'Wraca z podprogramu.|Returns from a subroutine.']
].map(([m, f, c, info], code) => ({ m, f, c, info, code, size: f === '-' || f === 'r' || f === 'rr' || f === 'rp' || f === 'pr' ? (f === '-' ? 1 : 2) : f === 'a' ? 2 : 3 }));
OPS.forEach(o => { if (o.f === 'r' || o.f === 'rr' || o.f === 'rp' || o.f === 'pr') o.size = 2; });
KC.OPS = OPS; KC.REGS = REGS;
KC.PORTS = { 0: 'Klawiatura / dane wejściowe|Keyboard / input data', 1: 'Piszczyk (wysokość tonu)|Beeper (pitch)', 2: 'Ekran: X|Screen: X', 3: 'Ekran: Y|Screen: Y', 4: 'Ekran: kolor piksela X,Y|Screen: colour of pixel X,Y', 5: 'Wynik (liczba na wyświetlacz)|Result (number display)' };
KC.PALETTE = ['#141b26', '#f4efe6', '#c8553d', '#e89a4f', '#f2cf5b', '#7fb069', '#2f7469', '#5fb3c9', '#3a5ba0', '#8e6cc1', '#e07ab0', '#8a5a3b', '#b98a5e', '#6d7280', '#b8bec9', '#000000'];

/* ---------- asembler ---------- */
const num = t => {
  t = t.trim(); let m;
  if ((m = /^'(.)'$/.exec(t))) return m[1].charCodeAt(0);
  if (/^-?\d+$/.test(t)) return parseInt(t, 10);
  if (/^0x[0-9a-f]+$/i.test(t)) return parseInt(t.slice(2), 16);
  if (/^0b[01]+$/i.test(t)) return parseInt(t.slice(2), 2);
  if (/^\$[0-9a-f]+$/i.test(t)) return parseInt(t.slice(1), 16);
  return null;
};
const kind = t => {
  t = t.trim(); const u = t.toUpperCase();
  if (REGS.includes(u)) return { k: 'r', v: REGS.indexOf(u) };
  if (/^\[.*\]$/.test(t)) { const inner = t.slice(1, -1).trim(), iu = inner.toUpperCase(); return REGS.includes(iu) ? { k: 'p', v: REGS.indexOf(iu) } : { k: 'm', t: inner }; }
  return { k: 'i', t };
};
KC.assemble = src => {
  const lines = src.split('\n'), errors = [], items = [], symbols = {}, err = (ln, pl, en) => errors.push({ line: ln, msg: pl + '|' + en });
  let addr = 0;
  lines.forEach((raw, ln) => {
    let s = raw.replace(/;.*$/, '').trim(); if (!s) return;
    let m; while ((m = /^([A-Za-z_][\w]*):\s*/.exec(s))) { const l = m[1].toLowerCase(); if (REGS.includes(m[1].toUpperCase())) err(ln, `„${m[1]}” to nazwa rejestru, wybierz inną etykietę`, `"${m[1]}" is a register name, pick another label`); if (symbols[l] != null) err(ln, `Etykieta „${m[1]}” jest już użyta`, `Label "${m[1]}" is already used`); symbols[l] = addr; s = s.slice(m[0].length); }
    if (!s) return;
    if ((m = /^(\w+)\s+EQU\s+(.+)$/i.exec(s))) { const v = num(m[2]); if (v == null) err(ln, 'EQU wymaga liczby', 'EQU needs a number'); else symbols[m[1].toLowerCase()] = v & 255; return; }
    const sp = s.search(/\s/), mn = (sp < 0 ? s : s.slice(0, sp)).toUpperCase(), rest = sp < 0 ? '' : s.slice(sp).trim();
    if (mn === 'DB') {
      const bytes = []; for (const part of rest.match(/"[^"]*"|[^,]+/g) || []) { const p = part.trim(); if (p.startsWith('"')) for (const ch of p.slice(1, -1)) bytes.push(ch.charCodeAt(0) & 255); else bytes.push({ t: p }); }
      if (!bytes.length) err(ln, 'DB wymaga danych', 'DB needs data'); items.push({ ln, addr, db: bytes }); addr += bytes.length; return;
    }
    if (mn === 'ORG') { const v = num(rest); if (v == null || v > 255) err(ln, 'ORG wymaga adresu 0–255', 'ORG needs an address 0–255'); else addr = v; return; }
    const args = rest ? rest.split(',').map(kind) : [], sig = args.map(a => a.k).join('');
    const want = { '-': '', r: 'r', rr: 'rr', ri: 'ri', rm: 'rm', rp: 'rp', mr: 'mr', pr: 'pr', a: 'i', rn: 'ri', nr: 'ir' };
    const cand = OPS.filter(o => o.m === mn); if (!cand.length) { err(ln, `Nieznany rozkaz „${mn}”`, `Unknown instruction "${mn}"`); return; }
    const op = cand.find(o => want[o.f] === sig);
    if (!op) { err(ln, `${mn}: złe argumenty. Możliwe: ${cand.map(o => form(o)).join(', ')}`, `${mn}: wrong operands. Allowed: ${cand.map(o => form(o, true)).join(', ')}`); return; }
    items.push({ ln, addr, op, args }); addr += op.size;
  });
  if (addr > 256) err(lines.length - 1, 'Program nie mieści się w 256 bajtach', 'The program does not fit in 256 bytes');
  const val = (t, ln) => { const n = num(t); if (n != null) { if (n < -128 || n > 255) err(ln, `Liczba ${t} nie mieści się w bajcie`, `Number ${t} does not fit in a byte`); return n & 255; } const s = symbols[t.toLowerCase()]; if (s == null) { err(ln, `Nie ma etykiety „${t}”`, `There is no label "${t}"`); return 0; } return s & 255; };
  const bin = new Uint8Array(256), lineOf = new Int16Array(256).fill(-1), starts = new Set(); let code = 0;
  for (const it of items) {
    if (it.db) { it.db.forEach((b, i) => { bin[(it.addr + i) & 255] = typeof b === 'number' ? b : val(b.t, it.ln); lineOf[(it.addr + i) & 255] = it.ln; }); continue; }
    const { op, args } = it, out = [op.code]; code++;
    const r = i => args[i].v;
    switch (op.f) {
      case 'r': out.push(r(0) << 2); break; case 'rr': out.push(r(0) << 2 | r(1)); break;
      case 'ri': out.push(r(0) << 2, val(args[1].t, it.ln)); break; case 'rm': out.push(r(0) << 2, val(args[1].t, it.ln)); break;
      case 'rp': out.push(r(0) << 2 | r(1)); break; case 'mr': out.push(r(1) << 2, val(args[0].t, it.ln)); break; case 'pr': out.push(r(1) << 2 | r(0)); break;
      case 'a': out.push(val(args[0].t, it.ln)); break; case 'rn': out.push(r(0) << 2, val(args[1].t, it.ln)); break; case 'nr': out.push(r(1) << 2, val(args[0].t, it.ln)); break;
    }
    out.forEach((b, i) => { bin[(it.addr + i) & 255] = b; lineOf[(it.addr + i) & 255] = it.ln; }); starts.add(it.addr);
  }
  errors.sort((a, b) => a.line - b.line);
  return { ok: !errors.length, errors, bin, lineOf, starts, symbols, size: addr, count: code };
};
const form = (o, en) => o.m + ' ' + ({ '-': '', r: 'r', rr: 'r, r', ri: 'r, n', rm: en ? 'r, [addr]' : 'r, [adr]', rp: 'r, [r]', mr: en ? '[addr], r' : '[adr], r', pr: '[r], r', a: en ? 'label' : 'etykieta', rn: 'r, port', nr: 'port, r' })[o.f];
KC.form = form;

/* ---------- procesor ---------- */
class Machine {
  constructor() { this.mem = new Uint8Array(256); this.vram = new Uint8Array(1024); this.reset(); }
  reset(bin) {
    if (bin) this.mem.set(bin); this.r = new Uint8Array(4); this.pc = 0; this.sp = 0xff; this.f = { Z: 0, C: 0, N: 0, V: 0 };
    this.cycles = 0; this.steps = 0; this.halted = false; this.error = ''; this.out = []; this.input = []; this.inPos = 0; this.beeps = [];
    this.px = 0; this.py = 0; this.vram.fill(0); this.hist = []; this.last = null;
  }
  load(bin, input) { this.mem.fill(0); this.reset(bin); this.input = (input || []).slice(); }
  /* jeden rozkaz; zwraca opis tego, co się stało (do animacji i wyjaśnień) */
  step() {
    if (this.halted) return null;
    const m = this.mem, at = this.pc, code = m[at], op = OPS[code];
    const undo = { pc: at, r: this.r.slice(), f: Object.assign({}, this.f), sp: this.sp, cycles: this.cycles, mem: [], vram: [], out: this.out.length, inPos: this.inPos, px: this.px, py: this.py, beeps: this.beeps.length };
    const ev = { at, op, line: -1, reads: [], writes: [], flags: null, alu: null, bus: [] };
    if (!op) { this.halted = true; this.error = `Pod adresem ${at} nie ma rozkazu (bajt ${code})|There is no instruction at address ${at} (byte ${code})`; return ev; }
    const b1 = m[(at + 1) & 255], b2 = m[(at + 2) & 255], ra = b1 >> 2 & 3, rb = b1 & 3, R = this.r;
    let next = (at + op.size) & 255;
    const setReg = (i, v) => { R[i] = v & 255; ev.writes.push(REGS[i]); };
    const poke = (a, v) => { undo.mem.push([a, m[a]]); m[a] = v & 255; ev.writes.push('M' + a); ev.bus.push(['mem', a]); };
    const peek = a => { ev.reads.push('M' + a); ev.bus.push(['mem', a]); return m[a]; };
    const alu = (kind, a, b) => {
      let r, C = 0, V = 0;
      if (kind === 'ADD') { r = a + b; C = r > 255 ? 1 : 0; V = (~(a ^ b) & (a ^ r) & 0x80) ? 1 : 0; }
      else if (kind === 'SUB') { r = a - b; C = r < 0 ? 1 : 0; V = ((a ^ b) & (a ^ r) & 0x80) ? 1 : 0; }
      else if (kind === 'AND') r = a & b; else if (kind === 'OR') r = a | b; else if (kind === 'XOR') r = a ^ b; else if (kind === 'NOT') r = ~a;
      else if (kind === 'SHL') { r = a << 1; C = a >> 7 & 1; } else if (kind === 'SHR') { r = a >> 1; C = a & 1; }
      r &= 255; const before = Object.assign({}, this.f);
      this.f = { Z: r === 0 ? 1 : 0, C, N: r >> 7, V }; ev.alu = { kind, a, b, r, raw: kind === 'ADD' ? a + b : kind === 'SUB' ? a - b : null }; ev.flags = { before, after: Object.assign({}, this.f) }; return r;
    };
    const jump = c => { if (c) next = b1; ev.jump = { taken: !!c, to: b1 }; };
    switch (op.m) {
      case 'NOP': break;
      case 'HLT': this.halted = true; next = at; break;
      case 'MOV': setReg(ra, R[rb]); ev.reads.push(REGS[rb]); break;
      case 'LDI': setReg(ra, b2); break;
      case 'LD': setReg(ra, op.f === 'rm' ? peek(b2) : (ev.reads.push(REGS[rb]), peek(R[rb]))); break;
      case 'ST': ev.reads.push(REGS[ra]); if (op.f === 'mr') poke(b2, R[ra]); else { ev.reads.push(REGS[rb]); poke(R[rb], R[ra]); } break;
      case 'ADD': case 'SUB': case 'AND': case 'OR': case 'XOR': { const v = op.f === 'rr' ? (ev.reads.push(REGS[rb]), R[rb]) : b2; ev.reads.push(REGS[ra]); setReg(ra, alu(op.m, R[ra], v)); break; }
      case 'CMP': { const v = op.f === 'rr' ? (ev.reads.push(REGS[rb]), R[rb]) : b2; ev.reads.push(REGS[ra]); alu('SUB', R[ra], v); ev.cmp = true; break; }
      case 'INC': case 'DEC': { ev.reads.push(REGS[ra]); const c = this.f.C; setReg(ra, alu(op.m === 'INC' ? 'ADD' : 'SUB', R[ra], 1)); this.f.C = c; ev.flags.after.C = c; break; }
      case 'NOT': case 'SHL': case 'SHR': ev.reads.push(REGS[ra]); setReg(ra, alu(op.m, R[ra], 0)); break;
      case 'JMP': jump(1); break; case 'JZ': jump(this.f.Z); break; case 'JNZ': jump(!this.f.Z); break;
      case 'JC': jump(this.f.C); break; case 'JNC': jump(!this.f.C); break; case 'JN': jump(this.f.N); break;
      case 'IN': { const p = b2; let v = 0; if (p === 0) { v = this.inPos < this.input.length ? this.input[this.inPos++] : 0; } else if (p === 2) v = this.px; else if (p === 3) v = this.py; setReg(ra, v); ev.port = p; break; }
      case 'OUT': { const p = b2, v = R[ra]; ev.reads.push(REGS[ra]); ev.port = p;
        if (p === 1) this.beeps.push(v); else if (p === 2) this.px = v & 31; else if (p === 3) this.py = v & 31;
        else if (p === 4) { const i = this.py * 32 + this.px; undo.vram.push([i, this.vram[i]]); this.vram[i] = v & 15; ev.pixel = i; }
        else if (p === 5) this.out.push(v); break; }
      case 'PUSH': ev.reads.push(REGS[ra]); poke(this.sp, R[ra]); this.sp = (this.sp - 1) & 255; break;
      case 'POP': this.sp = (this.sp + 1) & 255; setReg(ra, peek(this.sp)); break;
      case 'CALL': poke(this.sp, next); this.sp = (this.sp - 1) & 255; next = b1; ev.jump = { taken: true, to: b1 }; break;
      case 'RET': this.sp = (this.sp + 1) & 255; next = peek(this.sp); ev.jump = { taken: true, to: next }; break;
    }
    this.pc = next; this.cycles += op.c; this.steps++; this.hist.push(undo); if (this.hist.length > 5000) this.hist.shift(); this.last = ev; return ev;
  }
  /* krok wstecz: cofamy zapamiętaną różnicę, bez kopiowania całej pamięci */
  back() {
    const u = this.hist.pop(); if (!u) return false;
    for (let k = u.mem.length - 1; k >= 0; k--) this.mem[u.mem[k][0]] = u.mem[k][1];
    for (let k = u.vram.length - 1; k >= 0; k--) this.vram[u.vram[k][0]] = u.vram[k][1];
    this.pc = u.pc; this.r = u.r; this.f = u.f; this.sp = u.sp; this.cycles = u.cycles; this.out.length = u.out; this.inPos = u.inPos; this.px = u.px; this.py = u.py; this.beeps.length = u.beeps;
    this.halted = false; this.error = ''; this.steps--; this.last = null; return true;
  }
  run(limit = 100000) { let n = 0; while (!this.halted && n++ < limit) this.step(); return !this.halted ? 'limit' : this.error ? 'error' : 'halt'; }
}
KC.Machine = Machine;

/* liczba w czterech postaciach */
KC.fmt = (v, mode) => mode === 'bin' ? v.toString(2).padStart(8, '0').replace(/^(\d{4})/, '$1 ') : mode === 'hex' ? '$' + v.toString(16).toUpperCase().padStart(2, '0') : mode === 'u2' ? String(v > 127 ? v - 256 : v) : String(v);

/* dlaczego flagi są takie, jakie są – zdanie dla ucznia */
KC.why = ev => {
  if (!ev || !ev.alu) return '';
  const { kind, a, b, r, raw } = ev.alu, f = ev.flags.after, s = (v) => v > 127 ? v - 256 : v, out = [];
  if (kind === 'ADD' && ev.op.m !== 'INC') out.push(`${a} + ${b} = ${raw}` + (f.C ? `, a to nie mieści się w 8 bitach, więc zostaje ${r} i C=1|, which does not fit in 8 bits, so ${r} remains and C=1` : '|'));
  else if (kind === 'SUB' && !['DEC'].includes(ev.op.m)) out.push(`${a} − ${b} = ${raw}` + (f.C ? `: trzeba było pożyczyć, więc C=1 i zostaje ${r}|: a borrow was needed, so C=1 and ${r} remains` : '|'));
  if (f.Z) out.push('Wynik to zero, więc Z=1|The result is zero, so Z=1');
  if (f.N) out.push(`Najstarszy bit to 1, więc N=1 (w U2 to ${s(r)})|The top bit is 1, so N=1 (in two’s complement that is ${s(r)})`);
  if (f.V) out.push(`V=1: w U2 wyszło ${s(a)} ${kind === 'ADD' ? '+' : '−'} ${s(b)} = ${s(r)}, czyli znak się „przekręcił”|V=1: in two’s complement ${s(a)} ${kind === 'ADD' ? '+' : '−'} ${s(b)} gave ${s(r)}, so the sign wrapped around`);
  if ((kind === 'SHL' || kind === 'SHR') && f.C) out.push('Wypadający bit 1 trafił do C|The bit that fell out was 1, so it went to C');
  return out;
};
})(typeof window !== 'undefined' ? window : globalThis);
