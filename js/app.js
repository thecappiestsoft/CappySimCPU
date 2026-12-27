/* CappySimCPU – interfejs. © 2026 CappySoft.pl, licencja MIT */
(function () {
'use strict';
const KC = window.KC, $ = id => document.getElementById(id), R = KC.REGS;
let store = { lang: 'pl', sound: true, src: null, input: '', best: {}, work: {} };
try { const s = JSON.parse(localStorage.getItem('kapisimcpu')); if (s && typeof s === 'object') for (const k in store) if (s[k] != null && (store[k] === null || typeof s[k] === typeof store[k])) store[k] = s[k]; } catch (e) { /* uszkodzony zapis: zaczynamy od nowa */ }
const save = () => { try { localStorage.setItem('kapisimcpu', JSON.stringify(store)); } catch (e) { /* tryb prywatny */ } };
const en = () => store.lang === 'en', L = s => { const i = s.indexOf('|'); return i < 0 ? s : en() ? s.slice(i + 1) : s.slice(0, i); };
const h = (t, a, ...kids) => { const e = document.createElement(t); for (const k in a || {}) if (a[k] != null && a[k] !== false) k.startsWith('on') ? e.addEventListener(k.slice(2), a[k]) : e.setAttribute(k, a[k]); e.append(...kids.flat(Infinity).filter(x => x != null && x !== false)); return e; };
const btn = (txt, fn, a) => h('button', Object.assign({ type: 'button', onclick: fn }, a), L(txt));
let tt; const toast = m => { const e = $('toast'); e.textContent = L(m); e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 3200); };

const m = new KC.Machine(), S = { view: 'lab', task: null, prog: null, playing: false, hz: 2, mode: 'dec', sel: 'A', bp: new Set(), by: {}, busy: false, acc: 0, dirty: true, beeps: 0, verdict: null, big: false };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const inputs = () => (store.input.match(/-?\d+/g) || []).map(x => +x & 255).slice(0, 200);

/* ---------- program ---------- */
const src = () => S.task ? (store.work[S.task.id] ?? '') : store.src ?? KC.demo(en());
const reload = () => {
  S.playing = false; S.busy = false; S.run = (S.run || 0) + 1; S.prog = KC.assemble(src()); S.by = {}; S.beeps = 0; lit([], []);
  const t = S.task && S.task.tests[0]; m.load(S.prog.ok ? S.prog.bin : new Uint8Array(256), t ? t.in : inputs());
  if (t && t.mem) for (const a in t.mem) t.mem[a].forEach((v, i) => { m.mem[+a + i] = v; });
  S.dirty = true; S.msg = null; paintCode(); why();
};
const edit = v => { if (S.task) store.work[S.task.id] = v; else store.src = v; S.verdict = null; save(); reload(); taskCard(); };

/* ---------- edytor ---------- */
const MN = new Set(KC.OPS.map(o => o.m).concat('DB', 'ORG', 'EQU')), esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const paintLine = s => { const c = s.search(/;/), body = c < 0 ? s : s.slice(0, c); return body.split(/("[^"]*"|\w+:?|\$[0-9a-fA-F]+)/).map(t => MN.has(t.toUpperCase()) ? `<span class="k">${t}</span>` : /^[A-D]$/i.test(t) ? `<span class="r">${t}</span>` : /^(\$|\d|")/.test(t) ? `<span class="n">${esc(t)}</span>` : /^\w+:?$/.test(t) ? `<span class="l">${t}</span>` : esc(t)).join('') + (c < 0 ? '' : `<span class="c">${esc(s.slice(c))}</span>`); };
const LH = 24; /* wysokość linii w edytorze (jak w css) */
const nowLine = () => S.prog && S.prog.ok ? S.prog.lineOf[m.pc] : -1;
/* cappy-a11y v1: numery linii to jeden przystanek Tab, dalej strzałki w górę i w dół */
let gutAt = 0;
const gutKey = e => {
  const n = { ArrowUp: -1, ArrowDown: 1 }[e.key], b = e.target.closest('button'); if (!b || (!n && e.key !== 'Home' && e.key !== 'End')) return; e.preventDefault();
  const all = [...$('gut').children], i = e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : Math.max(0, Math.min(all.length - 1, +b.dataset.i + n));
  b.tabIndex = -1; gutAt = i; all[i].tabIndex = 0; all[i].focus({ preventScroll: true }); const t = $('src'), y = i * LH; if (y < t.scrollTop || y > t.scrollTop + t.clientHeight - 50) { t.scrollTop = Math.max(0, y - 120); scrollSync(); }
};
const paintCode = () => {
  const ta = $('src'); if (!ta) return; const lines = ta.value.split('\n'), bad = new Map((S.prog ? S.prog.errors : []).map(e => [e.line, e.msg]));
  $('hl').innerHTML = lines.map((l, i) => `<div class="${bad.has(i) ? 'er' : ''}">${paintLine(l) || ' '}</div>`).join('');
  keepFocus($('gut'), () => $('gut').replaceChildren(...lines.map((_, i) => h('button', { type: 'button', tabindex: i === Math.min(gutAt, lines.length - 1) ? 0 : -1, 'data-i': i, 'aria-pressed': String(S.bp.has(i)), 'aria-label': L(`Punkt przerwania, linia ${i + 1}|Breakpoint, line ${i + 1}`), class: (S.bp.has(i) ? 'bp ' : '') + (bad.has(i) ? 'er' : ''), title: L('Punkt przerwania|Breakpoint'), onclick: () => { S.bp.has(i) ? S.bp.delete(i) : S.bp.add(i); gutAt = i; paintCode(); markLine(); } }, String(i + 1)))));
  scrollSync(); markLine(); tip();
};
const scrollSync = () => { const t = $('src'); $('hl').scrollTop = $('gut').scrollTop = t.scrollTop; $('hl').scrollLeft = t.scrollLeft; };
const markLine = () => { const n = nowLine(), k = $('hl').children; for (let i = 0; i < k.length; i++) k[i].classList.toggle('now', i === n); if (n >= 0 && document.activeElement !== $('src')) { const t = $('src'), y = n * LH; if (y < t.scrollTop || y > t.scrollTop + t.clientHeight - 50) { t.scrollTop = Math.max(0, y - 120); scrollSync(); } } };
let lastErr = '';
const tip = () => {
  const e = $('tip'), ta = $('src'), er = S.prog && S.prog.errors[0]; if (!e) return;
  ta.setAttribute('aria-invalid', String(!!er));
  if (er) { e.className = 'err'; e.textContent = `${L('Linia|Line')} ${er.line + 1}: ${L(er.msg)}`; if (e.textContent !== lastErr) announce(lastErr = e.textContent); return; }
  lastErr = '';
  const line = ta.value.slice(0, ta.selectionStart).split('\n').length - 1, w = (ta.value.split('\n')[line] || '').replace(/;.*/, '').replace(/^\s*\w+:/, '').trim().split(/\s/)[0].toUpperCase(), o = KC.OPS.filter(q => q.m === w); e.className = 'dim';
  e.textContent = o.length ? `${o.map(q => KC.form(q, en())).join('  /  ')} – ${L(o[0].info)} (${o.map(q => q.c).join('/')} ${L('cykl.|cyc.')})` : `${S.prog.count} ${L('rozkazów|instructions')}, ${S.prog.size} ${L('z 256 bajtów|of 256 bytes')}`;
};
const codePane = () => {
  const ta = h('textarea', { id: 'src', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', wrap: 'off', 'aria-describedby': 'tip', 'aria-label': L('Program w asemblerze|Assembly program') }); ta.value = src(); let tm;
  ta.addEventListener('input', () => { if (S.task) store.work[S.task.id] = ta.value; else store.src = ta.value; $('hl').innerHTML = ta.value.split('\n').map(l => `<div>${paintLine(l) || ' '}</div>`).join(''); scrollSync(); clearTimeout(tm); S.playing = false; tm = setTimeout(() => edit(ta.value), 250); });
  ta.addEventListener('scroll', scrollSync); ta.addEventListener('click', tip); ta.addEventListener('keyup', tip);
  $('code').replaceChildren(h('div', { id: 'task' }), h('div', { class: 'ed' }, h('div', { id: 'gut', class: 'gut', role: 'group', 'aria-label': L('Punkty przerwania – strzałki zmieniają linię|Breakpoints – arrow keys change the line'), onkeydown: gutKey }), h('div', { class: 'pad' }, h('pre', { id: 'hl', 'aria-hidden': 'true' }), ta)), h('p', { id: 'tip', class: 'dim' }),
    S.task ? '' : h('label', { class: 'dim' }, L('Dane wejściowe dla portu 0, po przecinku|Input for port 0, comma separated'), h('input', { class: 'in', style: 'width:100%;cursor:text', value: store.input, placeholder: '3, 4, 5', oninput: e => { store.input = e.target.value.slice(0, 1000); save(); reload(); } })),
    S.task ? '' : h('div', { class: 'row' }, btn('Kapibara|Capybara', () => { store.src = null; save(); keepFocus($('code'), codePane); }), btn('Zapisz|Save', saveFile), btn('Otwórz|Open', openFile), btn('Kopiuj link|Copy link', copyLink)));
  taskCard(); reload();
};

/* ---------- schemat ---------- */
const NS = 'http://www.w3.org/2000/svg';
const CH = { PC: [20, 24, 120, 58], IR: [20, 128, 120, 58], CU: [20, 232, 120, 58], M: [480, 24, 140, 162], A: [200, 128, 104, 52], B: [200, 190, 104, 52], C: [200, 252, 104, 52], D: [200, 314, 104, 52], ALU: [350, 250, 104, 74], F: [350, 352, 104, 52], IO: [480, 250, 140, 74], SP: [20, 336, 120, 58] };
const TR = { addr: 'M140 44H480', data: 'M480 66H170V150H140', dec: 'M80 186V232', ctl: 'M140 262H186V104H327', reg: 'M304 154H327V340H304M304 216H327M304 278H327', load: 'M480 104H327V154', op: 'M327 278H350', res: 'M402 250V216H327', flg: 'M402 324V352', io: 'M327 230H466V286H480', stk: 'M140 364H170V84H480' };
const picks = k => R.includes(k) || k === 'PC' || k === 'SP';
const boardPane = () => {
  const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 640 420'); s.setAttribute('role', 'group'); s.setAttribute('aria-label', L('Schemat procesora CappyTron-8|CappyTron-8 block diagram'));
  const names = { PC: 'PC', IR: L('IR – rozkaz|IR – instr.'), CU: L('Sterowanie|Control'), M: L('Pamięć|Memory'), ALU: 'ALU', F: 'Z C N V', IO: L('Porty|Ports'), SP: L('SP – stos|SP – stack') };
  s.innerHTML = Object.entries(TR).map(([k, d]) => `<path class="tr" id="t_${k}" d="${d}"/>`).join('') + Object.entries(CH).map(([k, [x, y, w, hh]]) => `<g class="chip" id="c_${k}" data-k="${k}" ${picks(k) ? 'role="button" tabindex="0"' : 'role="img"'} aria-label="${esc(names[k] || k)}"><rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="4"/><text class="nm" x="${x + 9}" y="${y + 17}">${esc(names[k] || k)}</text><text class="v" id="v_${k}" x="${x + w / 2}" y="${y + (hh > 100 ? 96 : hh > 60 ? 50 : 42)}" text-anchor="middle"></text></g>`).join('');
  const pick = e => { const g = e.target.closest('.chip'); if (!g) return; const k = g.dataset.k; if (picks(k)) { S.sel = k; S.dirty = true; } };
  s.addEventListener('click', pick);
  s.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); pick(e); } }); /* cappy-a11y v1 */
  const sp = h('select', { 'aria-label': L('Zegar|Clock'), onchange: e => { S.hz = +e.target.value; S.acc = 0; } }, [[1, '1 Hz'], [2, '2 Hz'], [5, '5 Hz'], [20, '20 Hz'], [200, '200 Hz'], [1000, '1 kHz'], [20000, '20 kHz']].map(([v, t]) => h('option', { value: v, selected: v === S.hz ? '' : null }, t)));
  const md = h('select', { 'aria-label': L('Zapis liczb|Number format'), onchange: e => { S.mode = e.target.value; S.dirty = true; } }, [['dec', 'DEC'], ['bin', 'BIN'], ['hex', 'HEX'], ['u2', L('U2|Signed')]].map(([v, t]) => h('option', { value: v, selected: v === S.mode ? '' : null }, t)));
  $('board').replaceChildren(h('div', { class: 'pcb' }, s), h('div', { class: 'keys' }, h('button', { type: 'button', id: 'play', class: 'go', onclick: play }), btn('Krok wstecz|Step back', back, { id: 'back' }), btn('Krok|Step', () => { S.playing = false; step(true); }, { id: 'step' }), btn('Od nowa|Reset', again), sp, md, h('span', { id: 'cyc', class: 'dim' })), h('div', { id: 'why', class: 'card why', 'aria-live': 'off' }), h('div', { id: 'lens', class: 'card' }));
};
/* cappy-a11y v1: po ręcznym kroku i na końcu programu czytnik słyszy opis; w czasie ciągłej pracy milczy */
const sayWhy = () => announce([...$('why').children].map(x => x.textContent.replace(/[.:]?$/, '.')).join(' '));
const again = () => { reload(); announce(L('Program od nowa|Program reset')); };
const lit = (tr, ch) => { document.querySelectorAll('.tr.on,.chip.on').forEach(e => e.classList.remove('on')); tr.forEach(t => $('t_' + t) && $('t_' + t).classList.add('on')); ch.forEach(c => $('c_' + c) && $('c_' + c).classList.add('on')); };
const execPath = ev => {
  const t = [], c = new Set(), mn = ev.op ? ev.op.m : ''; ev.reads.concat(ev.writes).forEach(x => c.add(x[0] === 'M' ? 'M' : x));
  if (ev.alu) { t.push('reg', 'op', 'flg'); c.add('ALU').add('F'); if (!ev.cmp) t.push('res'); } else if (mn === 'MOV') t.push('reg');
  if (mn === 'LDI') t.push('ctl', 'load'); if (mn === 'LD' || mn === 'ST') t.push('load', 'addr'); if (mn === 'IN' || mn === 'OUT') { t.push('io', 'reg'); c.add('IO'); }
  if (['PUSH', 'POP', 'CALL', 'RET'].includes(mn)) { t.push('stk'); c.add('SP'); } if (ev.jump) { c.add('PC'); if (mn[0] === 'J' && mn !== 'JMP') c.add('F'); } return [t, [...c]];
};
/* zdanie o ostatnim rozkazie, z powodem każdej ustawionej flagi */
const why = () => {
  const e = $('why'); if (!e) return; const ev = m.last, ps = [];
  if (S.phase) { ps.push(h('h2', { class: 'h3' }, L(S.phase === 1 ? '1. Pobierz|1. Fetch' : '2. Dekoduj|2. Decode')), h('p', null, L(S.phase === 1 ? `PC wskazuje adres ${m.pc}. Bajt spod tego adresu jedzie szyną do IR.|PC points at address ${m.pc}. The byte there travels to IR.` : 'Układ sterowania rozpoznaje rozkaz i otwiera właściwe drogi.|The control unit recognises the instruction and opens the right paths.'))); }
  else if (ev && ev.op) {
    ps.push(h('h2', { class: 'h3' }, L('3. Wykonaj: |3. Execute: ') + ev.op.m), h('p', null, L(ev.op.info))); const w = KC.why(ev); if (w) w.forEach(x => ps.push(h('p', null, L(x) + '.')));
    if (ev.jump) ps.push(h('p', null, L(ev.jump.taken ? `Skok pod adres ${ev.jump.to}.|Jump to address ${ev.jump.to}.` : 'Warunek nie jest spełniony, więc program idzie dalej.|The condition is false, so the program goes on.')));
  } else ps.push(h('p', { class: 'dim' }, L('Naciśnij „Krok”, a zobaczysz, którędy płyną bity i dlaczego zmieniają się flagi.|Press “Step” to see where the bits travel and why the flags change.')));
  if (m.error) ps.push(h('p', { class: 'err' }, L(m.error))); else if (m.halted) ps.push(h('p', { class: 'good' }, L(`Koniec programu: ${m.steps} rozkazów, ${m.cycles} cykli.|Program finished: ${m.steps} instructions, ${m.cycles} cycles.`))); e.replaceChildren(...ps);
};

/* ---------- prawa kolumna ---------- */
let cells = [];
const rightPane = () => {
  const c = h('canvas', { id: 'scr', width: 32, height: 32, tabindex: 0, role: 'application' });
  c.addEventListener('keydown', e => { if (S.task || e.ctrlKey || e.metaKey || e.key === 'Tab') return; const k = { ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Enter: 13 }[e.key] || (e.key.length === 1 ? e.key.charCodeAt(0) & 255 : 0); if (k) { e.preventDefault(); e.stopPropagation(); m.input.push(k); } });
  cells = Array.from({ length: 256 }, (_, i) => h('i', { 'data-a': i })); const g = h('div', { class: 'mem', tabindex: 0, role: 'group', 'aria-label': L('Pamięć, 256 bajtów szesnastkowo|Memory, 256 bytes in hex'), onclick: e => { const a = e.target.dataset.a; if (a != null) { S.sel = 'M' + a; S.dirty = true; } } }, cells);
  /* cappy-a11y v1: bajt pamięci można wybrać też z klawiatury, wpisując adres (bajty są mniejsze niż 24 px) */
  const adr = h('label', { class: 'dim' }, L('Bajt pod adresem (0–255): |Byte at address (0–255): '), h('input', { id: 'adr', class: 'in', type: 'number', min: 0, max: 255, oninput: e => { const a = e.target.value === '' ? -1 : +e.target.value; if (Number.isInteger(a) && a >= 0 && a < 256) { S.sel = 'M' + a; S.dirty = true; announce(L(`Adres ${a}: |Address ${a}: `) + KC.fmt(m.mem[a], S.mode)); } } }));
  $('right').replaceChildren(c, h('div', { class: 'card' }, h('h2', { class: 'h3' }, L('Wyświetlacz (port 5)|Display (port 5)')), h('div', { id: 'out', class: 'out' })), h('div', { class: 'card' }, h('h2', { class: 'h3' }, L('Pamięć: 256 bajtów|Memory: 256 bytes')), adr, g));
};
const draw = () => {
  S.dirty = false; if (S.view !== 'lab') return; const f = v => KC.fmt(v, S.mode), T = (k, v) => { const e = $('v_' + k); e.textContent = ' ' + v; e.style.fontSize = v.length > 8 ? '14px' : ''; if (!S.playing) { const g = $('c_' + k), n = g.querySelector('.nm').textContent + ' ' + (k === 'F' ? ['Z', 'C', 'N', 'V'].map(x => x + '=' + m.f[x]).join(', ') : v); if (g.getAttribute('aria-label') !== n) g.setAttribute('aria-label', n); } };
  R.forEach((r, i) => T(r, f(m.r[i]))); T('PC', f(m.pc)); T('SP', f(m.sp)); const op = m.last && m.last.op; T('IR', op ? op.m : '–'); T('CU', m.halted ? 'STOP' : S.phase ? ['', '1', '2'][S.phase] : op ? '3' : '–');
  T('M', S.phase === 1 ? '[' + m.pc + ']' : m.last && m.last.bus.length ? '[' + m.last.bus[0][1] + ']' : '256 B'); T('ALU', m.last && m.last.alu ? m.last.alu.kind : '–'); T('F', ['Z', 'C', 'N', 'V'].map(k => m.f[k]).join(' ')); T('IO', m.last && m.last.port != null ? 'port ' + m.last.port : '–');
  document.querySelectorAll('.chip').forEach(g => { g.classList.toggle('sel', g.dataset.k === S.sel); if (picks(g.dataset.k)) g.setAttribute('aria-pressed', String(g.dataset.k === S.sel)); });
  const hit = m.last ? m.last.bus.map(b => b[1]) : []; for (let i = 0; i < 256; i++) { const t = m.mem[i].toString(16).toUpperCase().padStart(2, '0'), c = cells[i], k = (m.mem[i] ? 'x ' : '') + (i === m.pc ? 'pc ' : '') + (i === m.sp ? 'sp ' : '') + (hit.includes(i) ? 'hit ' : '') + (S.sel === 'M' + i ? 'sel' : ''); if (c.textContent !== t) c.textContent = t; if (c.className !== k) c.className = k; }
  /* najwyżej 3 duże zmiany obrazu na sekundę (2.3.1): szybsze miganie programu czeka na następny obraz */
  let zmian = 0; if (S.vramP) for (let i = 0; i < 1024; i++) if (m.vram[i] !== S.vramP[i]) zmian++; const teraz = performance.now(), wstrzymaj = S.playing && zmian > 100 && teraz - (S.vramT || 0) < 350; const VR = wstrzymaj ? S.vramP : m.vram; if (!wstrzymaj) { if (zmian > 100) S.vramT = teraz; S.vramP = m.vram.slice(); } else S.dirty = true;
  const x = $('scr').getContext('2d'), im = x.createImageData(32, 32); for (let i = 0; i < 1024; i++) { const p = parseInt(KC.PALETTE[VR[i]].slice(1), 16); im.data[i * 4] = p >> 16; im.data[i * 4 + 1] = p >> 8 & 255; im.data[i * 4 + 2] = p & 255; im.data[i * 4 + 3] = 255; } x.putImageData(im, 0, 0);
  if (!S.playing) { let n = 0; for (let i = 0; i < 1024; i++) if (m.vram[i]) n++; const t = L(`Ekran 32 na 32 piksele, zapalonych: ${n}. Klawisze trafiają do portu 0.|32 by 32 pixel screen, lit pixels: ${n}. Keys go to port 0.`); if ($('scr').getAttribute('aria-label') !== t) $('scr').setAttribute('aria-label', t); }
  $('out').textContent = m.out.slice(-40).map(f).join('  ') || ' '; $('cyc').textContent = `${m.cycles} ${L('cykli|cycles')}`; $('play').textContent = L(S.playing ? 'Pauza|Pause' : 'Uruchom|Run'); for (const [id, off] of [['back', !m.hist.length || S.busy], ['step', m.halted || !S.prog.ok], ['play', !S.prog.ok]]) $(id).setAttribute('aria-disabled', String(!!off)); /* aria-disabled: przycisk zostaje w kolejności Tab i nie gubi fokusu */
  const a = S.sel[0] === 'M' ? +S.sel.slice(1) : -1, v = a >= 0 ? m.mem[a] : S.sel === 'PC' ? m.pc : S.sel === 'SP' ? m.sp : m.r[R.indexOf(S.sel)], by = S.by[S.sel];
  $('lens').replaceChildren(h('h2', { class: 'h3' }, L('Pod lupą: |Under the lens: ') + (a >= 0 ? L('adres |address ') + a : S.sel)), h('dl', null, [['DEC', 'dec'], ['BIN', 'bin'], ['HEX', 'hex'], [L('U2|Signed'), 'u2']].map(([n, k]) => [h('dt', null, n), h('dd', null, KC.fmt(v, k))])), h('p', { class: 'dim' }, by != null ? L(`Ostatnio zmieniony w linii ${by + 1}.|Last changed on line ${by + 1}.`) : L('Wybierz rejestr albo bajt pamięci.|Choose a register or a memory byte.')));
  markLine();
};

/* ---------- wykonanie ---------- */
let ac; const beep = v => { if (!store.sound) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), g = ac.createGain(); o.type = 'square'; o.frequency.value = 80 + v * 6; g.gain.setValueAtTime(0.06, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.13); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.14); } catch (e) { /* brak dźwięku */ } };
const exec = () => { const line = S.prog.lineOf[m.pc], ev = m.step(); if (!ev) return null; ev.writes.forEach(w => { S.by[w] = line; }); S.dirty = true; if (m.beeps.length > S.beeps) beep(m.beeps[m.beeps.length - 1]); S.beeps = m.beeps.length; if (m.halted) S.playing = false; return ev; };
const wait = ms => new Promise(r => setTimeout(r, ms));
const step = async slow => {
  if (S.busy || m.halted || !S.prog.ok) return; const id = S.run;
  if (slow) { S.busy = true; const d = S.playing ? 300 / S.hz : 240; S.phase = 1; lit(['addr', 'data'], ['PC', 'M', 'IR']); why(); S.dirty = true; await wait(d); if (id === S.run) { S.phase = 2; lit(['dec'], ['IR', 'CU']); why(); S.dirty = true; await wait(d); } S.phase = 0; if (id !== S.run) return; S.busy = false; }
  const ev = exec(); if (ev) lit(...execPath(ev)); why(); if (!S.playing) sayWhy();
};
const back = () => { if (S.busy) return; S.playing = false; if (m.back()) { S.beeps = m.beeps.length; lit([], []); why(); sayWhy(); S.dirty = true; } };
const play = () => { if (!S.prog.ok) return; if (!S.playing && m.halted) reload(); S.playing = !S.playing; S.acc = S.playing ? 1 : 0; S.skip = true; S.dirty = true; };
let t0 = 0; const frame = t => {
  const dt = Math.min(0.5, (t - t0) / 1000); t0 = t;
  if (S.playing && S.busy) S.acc = Math.min(1, S.acc + dt * S.hz); /* zegar tyka też w trakcie animacji */
  else if (S.playing && S.view === 'lab') {
    S.acc += dt * S.hz; let n = Math.floor(S.acc), did = null; S.acc -= n;
    while (n-- > 0 && S.playing) { const l = S.prog.lineOf[m.pc]; if (!S.skip && S.bp.has(l) && S.prog.starts.has(m.pc)) { S.playing = false; S.dirty = true; toast(`Punkt przerwania w linii ${l + 1}|Breakpoint on line ${l + 1}`); break; } S.skip = false; if (S.hz <= 2) { step(true); break; } did = exec(); if (!did) break; }
    if (did && (S.hz <= 20 || !S.playing)) { lit(...execPath(did)); why(); if (!S.playing) sayWhy(); } else if (did) lit([], []);
  }
  if (S.dirty) draw(); requestAnimationFrame(frame);
};

/* ---------- zadania ---------- */
const starsEl = n => h('span', { role: 'img', 'aria-label': L(`Gwiazdki: ${n} z 3|Stars: ${n} of 3`) }, stars(n));
const stars = n => '★'.repeat(n) + '☆'.repeat(3 - n);
const openTask = T => { S.task = T; S.verdict = null; S.bp.clear(); if (store.work[T.id] == null) store.work[T.id] = '; ' + L(T.title) + '\n\n        HLT\n'; show('lab'); };
const check = () => {
  const T = S.task, r = KC.check(T, src()); S.verdict = r; if (r.pass) { r.stars = KC.stars(T, r); const b = store.best[T.id] || {}; store.best[T.id] = { stars: Math.max(b.stars || 0, r.stars), count: Math.min(b.count || 1e9, r.count), cycles: Math.min(b.cycles || 1e9, r.cycles), bytes: Math.min(b.bytes || 1e9, r.bytes) }; save(); } taskCard();
  announce(r.pass ? L(`Zaliczone, gwiazdki: ${r.stars} z 3|Passed, stars: ${r.stars} of 3`) : L(r.why));
};
const taskCard = () => {
  const e = $('task'), T = S.task; if (!e) return; if (!T) return e.replaceChildren(); const v = S.verdict, b = store.best[T.id], next = KC.TASKS[KC.TASKS.indexOf(T) + 1];
  keepFocus(e, () => e.replaceChildren(h('div', { class: 'card' }, h('div', { class: 'row' }, btn('Wszystkie zadania|All tasks', () => show('tasks')), btn('Zamknij zadanie|Leave task', () => { S.task = null; show('lab'); })), h('h2', null, L(T.title)), h('p', null, L(T.goal)), T.tests[0].in.length ? h('p', { class: 'dim' }, L('Przykład: |Example: ') + `${T.tests[0].in.join(', ')} → ${T.tests[0].out.join(', ')}`) : '',
    h('p', { class: 'dim' }, L(`3★: najwyżej ${T.par[0]} rozkazów i ${T.par[1]} cykli|3★: at most ${T.par[0]} instructions and ${T.par[1]} cycles`)), h('div', { class: 'row' }, btn('Sprawdź|Check', check, { class: 'go' }), h('details', null, h('summary', null, L('Podpowiedź|Hint')), L(T.hint))),
    v && h('p', { class: v.pass ? 'good' : 'err' }, v.pass && starsEl(v.stars), v.pass ? `  ${v.count} ${L('rozkazów|instructions')}, ${v.cycles} ${L('cykli|cycles')}, ${v.bytes} B` : L(v.why)), b && h('p', { class: 'dim' }, L('Rekordy: |Records: ') + `${b.count} / ${b.cycles} / ${b.bytes} B`), v && v.pass && next && btn('Następne zadanie|Next task', () => openTask(next), { class: 'go' }))));
};
const pages = {
  tasks: () => [h('div', null, h('h2', null, L('Zadania|Tasks')), h('p', { class: 'dim' }, L('Liczy się to, co program robi. Krótszy i szybszy kod daje więcej gwiazdek.|What counts is what the program does. Shorter, faster code earns more stars.'))), ...KC.SECTIONS.map((s, i) => h('section', null, h('h3', null, L(s)), h('div', { class: 'grid' }, KC.TASKS.filter(t => t.s === i).map(t => h('button', { type: 'button', onclick: () => openTask(t) }, h('b', null, `${KC.TASKS.indexOf(t) + 1}. ${L(t.title)}`), h('span', { class: 'dim' }, L(t.goal)), h('span', { class: 'st' }, starsEl((store.best[t.id] || {}).stars || 0)))))))],
  ops: () => [h('h2', null, L('Rozkazy CappyTrona-8|CappyTron-8 instructions')), h('table', { 'aria-label': L('Rozkazy|Instructions') }, h('tbody', null, KC.OPS.map(o => h('tr', null, h('th', { scope: 'row' }, KC.form(o, en())), h('td', null, L(o.info)), h('td', null, `${o.c} ${L('cykl.|cyc.')}`))))), h('h3', null, L('Porty|Ports')), h('table', { 'aria-label': L('Porty|Ports') }, h('tbody', null, Object.entries(KC.PORTS).map(([k, v]) => h('tr', null, h('th', { scope: 'row' }, k), h('td', null, L(v)))))),
    h('h3', null, L('Kolory|Colours')), h('div', { class: 'row' }, KC.PALETTE.map((c, i) => h('span', { style: `background:${c};border:1px solid #7f90b8;padding:4px 9px;color:${[1, 3, 4, 5, 7, 10, 12, 14].includes(i) ? '#000' : '#fff'}` }, String(i)))),
    h('p', { class: 'dim' }, L('r – rejestr A, B, C lub D. n – liczba: 12, 0b1100, 0x0C albo \'k\'. DB wpisuje dane, ORG zmienia adres, EQU nazywa liczbę, średnik zaczyna komentarz.|r – register A, B, C or D. n – number: 12, 0b1100, 0x0C or \'k\'. DB stores data, ORG changes the address, EQU names a number, a semicolon starts a comment.')), h('p', { class: 'dim' }, L('Klawisze poza edytorem: spacja – uruchom lub pauza, kropka – krok, przecinek – krok wstecz, R – od nowa.|Keys outside the editor: space – run or pause, full stop – step, comma – step back, R – reset.')),
    /* cappy-a11y v1: 2.1.4 – skróty jednoznakowe można wyłączyć */
    h('label', { class: 'dim' }, h('input', { type: 'checkbox', id: 'skroty', checked: shortcuts.enabled ? '' : null, onchange: e => { shortcuts.setEnabled(e.target.checked); announce(L(e.target.checked ? 'Skróty włączone|Shortcuts on' : 'Skróty wyłączone|Shortcuts off')); } }), ' ', L('Skróty klawiszowe włączone|Keyboard shortcuts on'))]
};
const show = v => {
  S.view = v; S.playing = false; $('lab').hidden = v !== 'lab'; $('page').hidden = v === 'lab'; if (v === 'lab') codePane(); else $('page').replaceChildren(...pages[v]()); nav(); scrollTo(0, 0); title();
  /* cappy-a11y v1: gdy przycisk, który zmienił ekran, zniknął, fokus trafia na początek nowego ekranu */
  if (ready && (!document.activeElement || document.activeElement === document.body)) $(v === 'lab' ? 'lab' : 'page').focus({ preventScroll: true });
};
let ready = false;
const title = () => { document.title = S.view === 'lab' && !S.task ? L('CappySimCPU – zobacz, jak procesor wykonuje program|CappySimCPU – watch a processor run your program') : L(S.view === 'lab' ? S.task.title : S.view === 'tasks' ? 'Zadania|Tasks' : 'Rozkazy|Instructions') + ' – CappySimCPU'; };
const nav = () => { keepFocus($('nav'), navBar); keepFocus($('tools'), toolBar); };
const navBar = () => {
  $('nav').setAttribute('aria-label', L('Ekrany|Screens'));
  $('nav').replaceChildren(...[['lab', 'Warsztat|Workshop'], ['tasks', 'Zadania|Tasks'], ['ops', 'Rozkazy|Instructions']].map(([v, t]) => btn(t, () => show(v), { 'aria-current': S.view === v ? 'page' : null })));
};
const toolBar = () => {
  $('tools').replaceChildren(btn('Tablica|Projector', () => { S.big = !S.big; document.body.classList.toggle('big', S.big); nav(); }, { 'aria-pressed': S.big }), btn(store.sound ? 'Dźwięk: tak|Sound: on' : 'Dźwięk: nie|Sound: off', () => { store.sound = !store.sound; save(); nav(); }), h('button', { type: 'button', lang: en() ? 'pl' : 'en', onclick: () => { store.lang = en() ? 'pl' : 'en'; save(); start(); } }, en() ? 'Polski' : 'English'));
};

/* ---------- plik i link (dane z zewnątrz: tylko teksty o ograniczonej długości) ---------- */
const accept = o => { if (!o || o.app !== 'KapiSimCPU' || typeof o.src !== 'string' || o.src.length > 20000) throw 0; S.task = null; store.src = o.src; store.input = typeof o.input === 'string' ? o.input.slice(0, 1000) : ''; save(); show('lab'); toast('Program wczytany|Program loaded'); };
const pack = () => JSON.stringify({ app: 'KapiSimCPU', version: 1, src: src(), input: store.input });
const saveFile = () => { const a = h('a', { href: URL.createObjectURL(new Blob([pack()], { type: 'application/json' })), download: 'program.cappycpu' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
const openFile = () => { const i = h('input', { type: 'file', accept: '.cappycpu,.kapicpu,.json' }); i.onchange = async () => { try { if (i.files[0].size > 1e5) throw 0; accept(JSON.parse(await i.files[0].text())); } catch (e) { toast('To nie jest plik CappySimCPU|This is not a CappySimCPU file'); } }; i.click(); };
const copyLink = async () => { const b = btoa(String.fromCharCode(...new TextEncoder().encode(pack()))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), u = location.href.split('#')[0] + '#p=' + b; try { await navigator.clipboard.writeText(u); toast('Link skopiowany|Link copied'); } catch (e) { prompt(L('Skopiuj link:|Copy the link:'), u); } };
const fromHash = () => { const q = /^#p=([\w-]{1,60000})$/.exec(location.hash); if (!q) return; try { accept(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(q[1].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))))); } catch (e) { toast('Ten link jest uszkodzony|This link is damaged'); } history.replaceState(null, '', location.pathname + location.search); };

const start = () => {
  document.documentElement.lang = store.lang; for (const id of ['a11y-polite', 'a11y-alert', 'toast']) $(id).textContent = ''; $('skip').textContent = L('Przejdź do treści|Skip to content'); $('note').textContent = L('Uproszczony procesor do nauki. Wszystko zostaje w Twojej przeglądarce.|A simplified processor for learning. Everything stays in your browser.'); boardPane(); rightPane(); show(S.view);
};
document.addEventListener('keydown', e => { if (!shortcuts.enabled || S.view !== 'lab' || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT|SUMMARY/.test(e.target.tagName) || (e.key === ' ' && e.target.tagName === 'BUTTON')) return; const f = { ' ': play, '.': () => { S.playing = false; step(true); }, ',': back, r: again, R: again }[e.key]; if (f) { e.preventDefault(); f(); } });
const lg = $('logo').getContext('2d'); ['.........ee', '..bbbbbbbbbb', '.bbbbbbbbkbbb', 'bbbbbbbbbbbbk', 'bbbbbbbbbbbbb', 'bbbbbbbbbbb', '.dd.....dd'].forEach((r, y) => [...r].forEach((c, x) => { if (c !== '.') { lg.fillStyle = { b: '#b98a5e', e: '#8a5a3b', d: '#8a5a3b', k: '#101a33' }[c]; lg.fillRect(x + 1, y + 1, 1, 1); } }));
KC.app = { S, m, store, show, openTask, reload };
$('skip').addEventListener('click', e => { e.preventDefault(); $(S.view === 'lab' ? 'lab' : 'page').focus(); });
start(); ready = true; fromHash(); addEventListener('hashchange', fromHash); requestAnimationFrame(frame);
})();
