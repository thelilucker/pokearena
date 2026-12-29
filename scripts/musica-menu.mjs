// Compõe e sintetiza a música do menu (tema original), sem amostras nem bibliotecas.
//   node scripts/musica-menu.mjs saida.wav
// Depois é só converter para src/assets/music/menu.mp3 (veja scripts/wav-para-mp3.ps1).
import { writeFileSync } from 'node:fs';

const SR = 44100, BPM = 112, BEAT = 60 / BPM, BAR = BEAT * 4, TAU = Math.PI * 2;
const BARS = 72, N = Math.ceil((BARS * BAR + 3) * SR);
let seed = 7;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2147483648 - 1; };

const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = (n) => STEP[n[0]] + (n[1] === '#' ? 1 : 0) + 12 * (+n.at(-1) + 1);
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

// ------------------------------------------------------------------ mesa
const bus = () => [new Float32Array(N), new Float32Array(N)];
const pads = bus(), synth = bus(), low = bus(), drums = bus(), room = bus(), echo = bus();
const kicks = [];

// escreve uma voz: f(t, i) -> amostra; pan -1..1; envios para reverberação e eco
function voice(to, at, dur, pan, f, { rev = 0, del = 0 } = {}) {
  const a = Math.max(0, Math.round(at * SR)), n = Math.min(N - a, Math.round(dur * SR));
  const l = Math.cos((pan + 1) * Math.PI / 4), r = Math.sin((pan + 1) * Math.PI / 4);
  for (let i = 0; i < n; i++) {
    const s = f(i / SR, i), k = a + i;
    to[0][k] += s * l; to[1][k] += s * r;
    if (rev) { room[0][k] += s * l * rev; room[1][k] += s * r * rev; }
    if (del) { echo[0][k] += s * l * del; echo[1][k] += s * r * del; }
  }
}
// dente de serra sem serrilhado (polyBLEP)
function saw(freq, phase = 0) {
  let p = phase;
  return (mul = 1) => {
    const d = freq * mul / SR; p += d; if (p >= 1) p -= 1;
    let v = 2 * p - 1;
    if (p < d) { const x = p / d; v -= x + x - x * x - 1; } else if (p > 1 - d) { const x = (p - 1) / d; v -= x * x + x + x + 1; }
    return v;
  };
}
// filtro de estado variável: devolve grave, faixa ou agudo
function svf(kind = 'low') {
  let a = 0, b = 0;
  return (x, fc, q = 0.7) => {
    const g = Math.tan(Math.PI * Math.min(fc, 18000) / SR), k = 1 / q, h = 1 / (1 + g * (g + k));
    const v1 = h * (a + g * (x - b)), v2 = b + g * v1; a = 2 * v1 - a; b = 2 * v2 - b;
    return kind === 'low' ? v2 : kind === 'band' ? v1 : x - k * v1 - v2;
  };
}
const gate = (t, dur, at, rel) => Math.min(1, t / at) * (t > dur ? Math.max(0, 1 - (t - dur) / rel) ** 2 : 1);

// ---------------------------------------------------------- instrumentos
// cama de cordas: várias serras desafinadas, uma de cada lado
function pad(at, dur, notes, g, bright) {
  for (const m of notes) for (const side of [-1, 1]) {
    const v = [-0.09, 0.03, 0.11].map((c) => saw(hz(m + c * side), Math.abs(rnd()))), lp = svf();
    voice(pads, at, dur + 0.9, side * 0.75, (t) => lp(v[0]() + v[1]() + v[2](), bright * (0.75 + 0.35 * Math.sin(t * 0.9 + m)), 0.6) * gate(t, dur, 0.35, 0.9) * g, { rev: 0.4 });
  }
}
// dedilhado curto e brilhante
function pluck(at, m, g, pan, bright = 3200) {
  const a = saw(hz(m)), b = saw(hz(m + 0.08), 0.4), lp = svf();
  voice(synth, at, 0.55, pan, (t) => lp(a() + b(), 260 + bright * Math.exp(-t * 13), 1.1) * Math.min(1, t / 0.003) * Math.exp(-t * 6.5) * g, { rev: 0.22, del: 0.38 });
}
// piano elétrico / sino (FM)
function keys(at, dur, m, g, pan = 0) {
  const f = hz(m), d = 1.6 + 60 / m;
  voice(synth, at, dur + 1.6, pan, (t) => {
    const bell = Math.sin(TAU * f * 7 * t) * Math.exp(-t * 14) * 0.5, body = Math.sin(TAU * f * t) * Math.exp(-t * 2.2) * 1.1;
    return (Math.sin(TAU * f * t + bell + body) + 0.35 * Math.sin(TAU * f * 2.003 * t) * Math.exp(-t * 3)) * Math.min(1, t / 0.004) * Math.exp(-t * d) * (t > dur ? Math.exp(-(t - dur) * 5) : 1) * g;
  }, { rev: 0.4, del: 0.2 });
}
// voz principal: três serras, vibrato que entra depois e ataque de metal
function lead(at, dur, m, g, pan = 0, bright = 2600) {
  const v = [-0.07, 0, 0.07].map((c) => saw(hz(m + c), Math.abs(rnd()))), lp = svf();
  voice(synth, at, dur + 0.22, pan, (t) => {
    const vib = 1 + 0.0055 * Math.sin(TAU * 5.4 * t) * Math.min(1, Math.max(0, t - 0.22) * 4);
    return lp(v[0](vib) + v[1](vib) + v[2](vib), hz(m) * 1.2 + bright * (0.55 + 0.45 * Math.exp(-t * 5)) * Math.min(1, t / 0.035), 0.8) * gate(t, dur * 0.94, 0.012, 0.22) * g;
  }, { rev: 0.3, del: 0.26 });
}
function bass(at, dur, m, g) {
  const v = saw(hz(m)), lp = svf(), f = hz(m);
  voice(low, at, dur + 0.05, 0, (t) => (lp(v(), 220 + 900 * Math.exp(-t * 9), 0.9) * 0.6 + Math.sin(TAU * f * t) * 0.75) * gate(t, dur, 0.006, 0.05) * g);
}
function kick(at, g = 1) {
  if (g > 0.6) kicks.push(at);
  voice(drums, at, 0.38, 0, (t) => (Math.sin(TAU * (48 * t + 5.2 * (1 - Math.exp(-t * 32)))) * Math.exp(-t * 9) + rnd() * Math.exp(-t * 320) * 0.35) * g * 0.95);
}
function snare(at, g = 1) {
  const hp = svf('high'), bp = svf('band');
  voice(drums, at, 0.4, 0.05, (t) => { const n = rnd(); return (hp(n, 1700) * Math.exp(-t * 17) * 0.42 + bp(n, 950, 1.2) * Math.exp(-t * 24) * 0.5 + Math.sin(TAU * (188 * t + 1.2 * (1 - Math.exp(-t * 45)))) * Math.exp(-t * 21) * 0.5) * g; }, { rev: 0.24 });
}
function clap(at, g = 1) {
  const bp = svf('band');
  voice(drums, at, 0.3, -0.1, (t) => bp(rnd(), 1500, 1.4) * (t < 0.03 ? Math.exp(-(t % 0.01) * 190) : Math.exp(-(t - 0.03) * 19)) * g * 0.75, { rev: 0.35 });
}
function hat(at, g, open = false, pan = 0.3) {
  const hp = svf('high');
  voice(drums, at, open ? 0.28 : 0.07, pan, (t) => hp(rnd(), 8200) * Math.exp(-t * (open ? 13 : 62)) * g * 0.26);
}
// tambor grande, para as viradas
function tom(at, f, g, pan) {
  const lp = svf();
  voice(drums, at, 0.75, pan, (t) => (Math.sin(TAU * (f * t + 1.6 * (1 - Math.exp(-t * 20)))) * Math.exp(-t * 6) + lp(rnd(), 700) * Math.exp(-t * 30) * 0.6) * g * 0.6, { rev: 0.35 });
}
function crash(at, g = 1) {
  for (const p of [-0.6, 0.6]) { const hp = svf('high'); voice(drums, at, 2.6, p, (t) => hp(rnd(), 5200) * Math.exp(-t * 2.1) * g * 0.13, { rev: 0.3 }); }
}
function riser(at, dur, g = 1) {
  for (const p of [-0.7, 0.7]) { const bp = svf('band'); voice(synth, at, dur, p, (t) => { const k = t / dur; return bp(rnd(), 400 + 6500 * k * k, 1.6) * k ** 2.4 * g * 0.2; }, { rev: 0.3 }); }
}

// ------------------------------------------------------------ partitura
const CH = {
  G: ['G2', 'D4 F#4 G4 B4'], A: ['A2', 'C#4 E4 A4 B4'], Bm: ['B1', 'D4 F#4 A4 B4'], 'F#m': ['F#2', 'C#4 E4 F#4 A4'], D: ['D2', 'D4 F#4 A4 E5'],
  'D/F#': ['F#2', 'D4 F#4 A4 D5'], 'F#/A#': ['A#1', 'C#4 E4 F#4 A#4'], Em: ['E2', 'D4 E4 G4 B4'], Asus: ['A2', 'D4 E4 A4 B4'], A2: ['A2', 'C#4 E4 A4 C#5'],
};
const at = (bar, beat = 0) => (bar * 4 + beat) * BEAT;
const chord = (c) => ({ root: midi(CH[c][0]), notes: CH[c][1].split(' ').map(midi) });

// melodia escrita como "nota:tempos"; r = pausa
function tune(bar, text, play) {
  let b = 0;
  for (const w of text.replace(/\|/g, ' ').trim().split(/\s+/)) { const [n, d] = w.split(':'); if (n !== 'r') play(at(bar, b), +d * BEAT, midi(n)); b += +d; }
  if (b % 4) throw new Error(`compasso torto: ${b} tempos em ${text}`);
}

const INTRO = 'Bm G D A Bm G D Asus'.split(' ');
const VERSE = 'Bm G D A Bm G D A Em F#m G A Em F#m G Asus'.split(' ');
const THEME = 'G A Bm F#m G A D D/F# G A F#/A# Bm Em G Asus A2'.split(' ');
const REST = 'G D/F# Em Bm G D/F# Em A'.split(' ');
const OUT = 'Bm G D A Bm G D D'.split(' ');

const V_TUNE = `r:1 F#4:.5 B4:.5 C#5:.5 D5:1.5 | D5:1 B4:1 A4:.5 B4:1.5 | r:1 F#4:.5 A4:.5 B4:.5 A4:1.5 | C#5:1 B4:.5 A4:2.5
  r:1 F#4:.5 B4:.5 C#5:.5 D5:1.5 | F#5:1.5 E5:.5 D5:2 | r:1 D5:.5 E5:.5 F#5:.5 D5:1.5 | E5:1 C#5:.5 B4:.5 C#5:2
  G4:.5 B4:.5 E5:2 D5:1 | C#5:1.5 B4:.5 A4:2 | B4:.5 D5:.5 G5:2 F#5:1 | E5:3 C#5:1
  B4:.5 E5:.5 G5:2 F#5:1 | E5:1.5 C#5:.5 F#5:2 | G5:1 F#5:1 D5:1 B4:1 | D5:1 E5:1 A5:2`;
const T_TUNE = `B4:.5 D5:.5 F#5:1.5 E5:.5 D5:1 | E5:1.5 F#5:.5 E5:.5 C#5:1.5 | D5:1.5 C#5:.5 D5:.5 F#5:1.5 | A5:2 F#5:1 E5:1
  B4:.5 D5:.5 F#5:1.5 G5:.5 F#5:1 | E5:1.5 D5:.5 E5:.5 A5:1.5 | F#5:3 D5:.5 E5:.5 | F#5:1 E5:1 D5:2
  B5:2 A5:.5 G5:.5 F#5:1 | A5:1.5 G5:.5 E5:.5 C#5:1.5 | C#5:1 F#5:1.5 E5:.5 C#5:1 | D5:2.5 B4:.5 C#5:.5 D5:.5
  E5:1.5 F#5:.5 G5:1 E5:1 | B5:1.5 A5:.5 G5:1 D5:1 | E5:2 D5:2 | C#5:1 E5:1 A5:2`;
// segunda voz do tema, por baixo, na volta final
const T_LOW = `G4:1 B4:2 B4:1 | C#5:2 A4:2 | B4:2 B4:.5 D5:1.5 | F#5:2 C#5:2
  G4:1 B4:2 D5:1 | C#5:2 C#5:2 | D5:4 | D5:1 A4:1 A4:2
  G5:2 D5:2 | E5:2 A4:2 | A#4:1 C#5:2 A#4:1 | B4:4
  B4:2 E5:1 B4:1 | G5:2 D5:1 B4:1 | A4:4 | A4:1 C#5:1 E5:2`;
const R_TUNE = `D5:1.5 F#5:.5 B5:2 | A5:3 F#5:1 | G5:1.5 F#5:.5 E5:1 B4:1 | D5:4 | D5:1.5 F#5:.5 B5:2 | A5:2 D6:1 A5:1 | G5:1 F#5:1 E5:1 G5:1 | E5:2 A5:2`;

function comp(bar, names, { padG = 0.03, bright = 1500, arp = 0, arpBright = 3000, bassMode = null, beat = null }) {
  names.forEach((c, i) => {
    const b = bar + i, { root, notes } = chord(c);
    if (padG) pad(at(b), BAR, notes, padG, bright);
    if (arp) for (let k = 0; k < 16; k++) { // 3+3+4+3+3: o acento anda e o dedilhado não fica quadrado
      const n = notes[[0, 2, 3, 1, 2, 3, 0, 2, 1, 3, 2, 0, 3, 1, 2, 3][k]] + (k % 5 === 4 ? 12 : 0);
      pluck(at(b, k / 4), n, arp * ([0, 3, 6, 10, 13].includes(k) ? 1 : 0.55), Math.sin(k * 1.9) * 0.55, arpBright);
    }
    if (bassMode === 'longo') bass(at(b), BAR * 0.96, root, 0.3);
    if (bassMode === 'pulso') for (const [q, d, o] of [[0, 1.4, 0], [1.5, 0.9, 0], [2.5, 0.45, 12], [3, 0.45, 0], [3.5, 0.45, 7]]) bass(at(b, q), d * BEAT, root + (o === 7 && c === 'F#/A#' ? 8 : o), 0.3);
    if (bassMode === 'corrida') for (let k = 0; k < 8; k++) bass(at(b, k / 2), 0.42 * BEAT, root + (k % 4 === 3 ? 12 : 0), k % 2 ? 0.25 : 0.32);
    beat?.(b, i, names.length);
  });
}
const swing = (k) => (k % 2 ? 0.02 : 0); // semicolcheias levemente atrasadas
function beatLight(b, i) {
  kick(at(b), 0.8); if (i % 2) kick(at(b, 2.5), 0.65);
  clap(at(b, 2), 0.42);
  for (let k = 0; k < 8; k++) hat(at(b, k / 2), k % 2 ? 0.8 : 0.4);
}
function beatFull(b, i, n) {
  const last = i % 8 === 7;
  if (i === 0 || i === 8) crash(at(b));
  kick(at(b)); kick(at(b, 1.5), 0.85); kick(at(b, 2.5), 0.85); if (i % 2) kick(at(b, 3.75), 0.62);
  snare(at(b, 1)); if (!last) { snare(at(b, 3)); clap(at(b, 3), 0.4); }
  for (let k = 0; k < 16; k++) if (!last || k < 11) hat(at(b, k / 4) + swing(k), k % 4 === 2 ? 0.95 : k % 2 ? 0.32 : 0.55, k === 14, k % 2 ? 0.4 : 0.2);
  if (last) [[2.75, 150, -0.4], [3, 150, -0.4], [3.25, 122, 0], [3.5, 122, 0.1], [3.75, 96, 0.4]].forEach(([q, f, p], j) => { tom(at(b, q), f, 0.75 + j * 0.06, p); if (j % 2) snare(at(b, q), 0.35); });
}
function build(b, i, n) {
  if (i < n - 2) { if (i % 2 === 0) kick(at(b), 0.75); hat(at(b, 2), 0.5, true); return; }
  for (let k = 0; k < (i === n - 1 ? 14 : 8); k++) snare(at(b, i === n - 1 ? k / 4 : k / 2), 0.18 + 0.035 * k + (i === n - 1 ? 0.12 : 0));
}

let b = 0;
comp(b, INTRO, { padG: 0.026, bright: 900, arp: 0.05, arpBright: 1300 });
for (const [bar, n] of [[4, 'F#5'], [5, 'D5'], [6, 'A5'], [7, 'E5']]) keys(at(bar), BAR * 0.9, midi(n), 0.11, 0.2);
riser(at(6), BAR * 2, 0.7);
b += 8; crash(at(b), 0.6);
comp(b, VERSE.slice(0, 8), { padG: 0.026, bright: 1300, arp: 0.055, arpBright: 2000, bassMode: 'pulso', beat: beatLight });
comp(b + 8, VERSE.slice(8), { padG: 0.031, bright: 1900, arp: 0.065, arpBright: 2900, bassMode: 'pulso', beat: beatLight });
tune(b, V_TUNE, (t, d, m) => keys(t, d, m, 0.24));
riser(at(b + 14), BAR * 2);
for (let k = 0; k < 8; k++) snare(at(b + 15, 2 + k / 4), 0.2 + k * 0.06);
b += 16;
comp(b, THEME, { padG: 0.036, bright: 2600, arp: 0.05, arpBright: 3600, bassMode: 'corrida', beat: beatFull });
tune(b, T_TUNE, (t, d, m) => { lead(t, d, m, 0.125, 0, 3600); keys(t, d, m, 0.07, -0.2); });
b += 16; crash(at(b), 0.8);
comp(b, REST, { padG: 0.034, bright: 1100, arp: 0.032, arpBright: 1500, bassMode: 'longo', beat: build });
tune(b, R_TUNE, (t, d, m) => { keys(t, d, m, 0.2); keys(t + 0.012, d, m - 12, 0.08, 0.3); });
riser(at(b + 5), BAR * 3, 1.2);
b += 8;
comp(b, THEME, { padG: 0.04, bright: 3200, arp: 0.055, arpBright: 4200, bassMode: 'corrida', beat: beatFull });
tune(b, T_TUNE, (t, d, m) => { lead(t, d, m, 0.125, 0, 3800); lead(t, d, m + 12, 0.034, 0.25, 4600); });
tune(b, T_LOW, (t, d, m) => lead(t, d, m, 0.045, -0.45, 1700));
b += 16; crash(at(b)); kick(at(b));
comp(b, OUT.slice(0, 4), { padG: 0.034, bright: 1500, arp: 0.055, arpBright: 2000, bassMode: 'longo' });
comp(b + 4, OUT.slice(4, 7), { padG: 0.028, bright: 950, arp: 0.045, arpBright: 1200, bassMode: 'longo' });
tune(b, 'r:1 F#4:.5 B4:.5 C#5:.5 D5:1.5 | D5:1 B4:1 A4:.5 B4:1.5 | r:1 F#4:.5 A4:.5 B4:.5 A4:1.5 | C#5:1 B4:.5 A4:2.5 | r:4 | F#5:2 E5:2 | D5:4', (t, d, m) => keys(t, d, m, 0.17));
// último acorde, soando até sumir: a repetição recomeça do silêncio
pad(at(b + 7), BAR * 0.5, chord('D').notes, 0.024, 800);
b += 8;
if (b !== BARS) throw new Error(`forma com ${b} compassos`);

// ------------------------------------------------------------ efeitos
// eco de colcheia pontuada, alternando os lados
{
  const d = Math.round(BEAT * 0.75 * SR), lp = [svf(), svf()], out = bus();
  for (let i = 0; i < N; i++) for (const c of [0, 1]) out[c][i] = i < d ? 0 : lp[c](echo[1 - c][i - d] + out[1 - c][i - d] * 0.42, 3400);
  for (const c of [0, 1]) for (let i = 0; i < N; i++) { synth[c][i] += out[c][i] * 0.75; room[c][i] += out[c][i] * 0.2; }
}
// reverberação: combs com abafamento e passa-tudo em série
const wet = [0, 1].map((c) => {
  const src = room[c], out = new Float32Array(N), add = c * 23;
  for (const len of [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116]) {
    const buf = new Float32Array(len + add); let k = 0, damp = 0;
    for (let i = 0; i < N; i++) { const y = buf[k]; damp = y * 0.7 + damp * 0.3; buf[k] = src[i] + damp * 0.86; if (++k === buf.length) k = 0; out[i] += y * 0.125; }
  }
  for (const len of [225, 556, 441, 341]) {
    const buf = new Float32Array(len + add); let k = 0;
    for (let i = 0; i < N; i++) { const y = buf[k], x = out[i]; buf[k] = x + y * 0.5; out[i] = y - x * 0.5; if (++k === buf.length) k = 0; }
  }
  const hp = svf('high'); for (let i = 0; i < N; i++) out[i] = hp(out[i], 220);
  return out;
});

// bumbo abre espaço: cama e baixo recuam um instante a cada batida
const duck = new Float32Array(N).fill(1);
for (const t of kicks) for (let i = 0, a = Math.round(t * SR), n = Math.round(0.26 * SR); i < n && a + i < N; i++) duck[a + i] = Math.min(duck[a + i], 0.45 + 0.55 * (i / n) ** 0.8);

const mix = [0, 1].map((c) => {
  const o = new Float32Array(N), hp = svf('high'), cut = svf('high'), air = svf('high');
  for (let i = 0; i < N; i++) { const x = hp(cut(pads[c][i], 300) * (0.35 + 0.65 * duck[i]) * 0.95 + synth[c][i] + low[c][i] * duck[i] * 0.95 + drums[c][i] * 0.62 + wet[c][i] * 0.85, 28); o[i] = x + air(x, 3200) * 0.8; } // brilho
  return o;
});
// cola final: compressor suave nos dois lados e teto arredondado
let env = 0, peak = 0, sum = 0;
const up = 1 - Math.exp(-1 / (0.012 * SR)), down = 1 - Math.exp(-1 / (0.18 * SR)), end = BARS * BAR + 2.6;
for (let i = 0; i < N; i++) {
  const x = Math.max(Math.abs(mix[0][i]), Math.abs(mix[1][i])); env += (x - env) * (x > env ? up : down);
  const g = (env > 0.4 ? (0.4 / env) ** 0.55 : 1) * 1.5 * Math.min(1, i / (0.05 * SR)) * Math.min(1, Math.max(0, (end - i / SR) / 2.2));
  for (const c of [0, 1]) { const y = Math.tanh(mix[c][i] * g * 1.05) * 0.95; mix[c][i] = y; peak = Math.max(peak, Math.abs(y)); sum += y * y / 2; }
}
const wav = Buffer.alloc(44 + N * 4);
wav.write('RIFF', 0); wav.writeUInt32LE(36 + N * 4, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22);
wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 4, 28); wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) for (const c of [0, 1]) wav.writeInt16LE(Math.round(mix[c][i] * 32760), 44 + i * 4 + c * 2);
writeFileSync(process.argv[2] || 'menu.wav', wav);

// medidas para conferir a mixagem sem ouvir
console.log(`${(N / SR).toFixed(1)} s, pico ${peak.toFixed(2)}, volume médio ${Math.sqrt(sum / N).toFixed(3)}`);
const rms = (a, p, q) => { let s = 0; const i0 = Math.floor(at(p) * SR), i1 = Math.floor(at(q) * SR); for (let i = i0; i < i1; i++) s += a[i] * a[i]; return Math.sqrt(s / (i1 - i0)); };
for (const [n, p, q] of [['abertura', 0, 8], ['verso A', 8, 16], ['verso B', 16, 24], ['tema', 24, 40], ['respiro', 40, 48], ['tema 2', 48, 64], ['saída', 64, 72]])
  console.log(n.padEnd(9), Object.entries({ cama: pads[0], melodia: synth[0], baixo: low[0], bateria: drums[0], reverb: wet[0], final: mix[0] }).map(([k, a]) => `${k} ${rms(a, p, q).toFixed(3)}`).join('  '));
