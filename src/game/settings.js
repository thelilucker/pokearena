// Preferências do jogador: volumes e comandos, guardados no navegador.

import { CAST, DEFAULT_TRAINERS } from './trainer-cast.js';

const KEY = 'pokearena-config';

// Ações remapeáveis. kbd: tecla principal e alternativa (botões do mouse são
// Mouse0, Mouse2...). pad: botão no padrão Standard Gamepad.
export const ACTIONS = {
  up: { name: 'Frente', kbd: ['KeyW', null] },
  down: { name: 'Trás', kbd: ['KeyS', null] },
  left: { name: 'Esquerda', kbd: ['KeyA', null] },
  right: { name: 'Direita', kbd: ['KeyD', null] },
  basic: { name: 'Combo', kbd: ['Mouse0', null], pad: 2 },
  a1: { name: 'Habilidade 1', kbd: ['KeyQ', null], pad: 4 },
  a2: { name: 'Habilidade 2', kbd: ['KeyE', null], pad: 5 },
  a3: { name: 'Habilidade 3', kbd: ['KeyR', null], pad: 7 },
  a4: { name: 'Habilidade 4', kbd: ['KeyF', null], pad: 3 },
  jump: { name: 'Pulo', kbd: ['Space', null], pad: 0 },
  dash: { name: 'Esquiva', kbd: ['ShiftLeft', null], pad: 1 },
  guard: { name: 'Guarda', kbd: ['KeyG', 'Mouse2'], pad: 6 },
  lock: { name: 'Travar câmera', kbd: ['Tab', null], pad: 11 },
  mute: { name: 'Mudo', kbd: ['KeyM', null] },
};

export const VOLUMES = { master: 'Geral', music: 'Música', ambient: 'Ambiente', hits: 'Golpes' };

const defaults = () => {
  const kbd = {}, pad = {};
  for (const [id, a] of Object.entries(ACTIONS)) { kbd[id] = [...a.kbd]; if ('pad' in a) pad[id] = a.pad; }
  return { kbd, pad };
};

// as duas teclas Shift valem como uma só
export const normCode = (code) => (code === 'ShiftRight' ? 'ShiftLeft' : code);

// teclas que o navegador ou o próprio jogo já usam
export const canBind = (code) => !!code && !/^(Escape|Backspace|Control|Alt|Meta|OS|F\d|ContextMenu|PrintScreen)/.test(code);

export const ROUNDS = [1, 3, 5]; // melhor de

export const settings = {
  volume: { master: 100, music: 100, ambient: 100, hits: 100 },
  rounds: 1,
  trainers: { ...DEFAULT_TRAINERS }, // último treinador de cada lado
  pads: {}, // por aparelho: { style, map }, só do que a pessoa mudou (pads.js)
  ...defaults(),
  rev: 0, // muda a cada remapeamento, para o HUD atualizar as legendas

  load() {
    let saved;
    try { saved = JSON.parse(localStorage.getItem(KEY)); } catch { /* sem armazenamento */ }
    if (!saved || typeof saved !== 'object') return;
    for (const id of Object.keys(VOLUMES)) { const v = Number(saved.volume?.[id]); if (v >= 0 && v <= 100) this.volume[id] = v; }
    if (ROUNDS.includes(saved.rounds)) this.rounds = saved.rounds;
    for (const side of Object.keys(DEFAULT_TRAINERS)) if (Object.hasOwn(CAST, saved.trainers?.[side] ?? '')) this.trainers[side] = saved.trainers[side];
    if (saved.pads && typeof saved.pads === 'object') this.pads = saved.pads;
    for (const id of Object.keys(ACTIONS)) {
      const k = saved.kbd?.[id], b = saved.pad?.[id];
      if (Array.isArray(k)) this.kbd[id] = [0, 1].map((i) => (typeof k[i] === 'string' && canBind(k[i]) ? k[i] : null));
      if (id in this.pad && (b === null || (Number.isInteger(b) && b >= 0 && b < 32 && b !== 9))) this.pad[id] = b;
    }
  },

  save() {
    try { localStorage.setItem(KEY, JSON.stringify({ volume: this.volume, kbd: this.kbd, pad: this.pad, rounds: this.rounds, trainers: this.trainers, pads: this.pads })); } catch { /* sem armazenamento */ }
  },

  get(id, slot) { return slot === 'pad' ? this.pad[id] : this.kbd[id][slot]; },

  // liga a entrada à ação; se ela já era de outra ação, as duas trocam
  bind(id, slot, value) {
    const old = this.get(id, slot), set = (a, s, v) => { if (s === 'pad') this.pad[a] = v; else this.kbd[a][s] = v; };
    if (value !== null) {
      for (const a of Object.keys(slot === 'pad' ? this.pad : this.kbd)) for (const s of slot === 'pad' ? ['pad'] : [0, 1]) if (this.get(a, s) === value) set(a, s, old);
    }
    set(id, slot, value);
    this.rev++;
    this.save();
  },

  // estilo ou mapa próprio de um controle; undefined volta ao automático
  setPad(id, change) {
    this.pads[id] = { ...this.pads[id], ...change };
    this.rev++;
    this.save();
  },

  resetBinds() { Object.assign(this, defaults()); this.rev++; this.save(); },

  keyUsed(code) { return Object.values(this.kbd).some((k) => k.includes(code)); },
};

// ------------------------------------------------------------------ legendas
const KEY_NAMES = {
  Space: 'Espaço', ShiftLeft: 'Shift', Enter: 'Enter', NumpadEnter: 'Num Enter', CapsLock: 'Caps', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
  Mouse0: 'Clique', Mouse1: 'Roda', Mouse2: 'Clique dir.', Mouse3: 'Mouse 4', Mouse4: 'Mouse 5',
};

// nomes impressos no teclado da pessoa (o Ç do ABNT2, por exemplo), quando o navegador informa
let layout = null;
navigator.keyboard?.getLayoutMap?.().then((map) => { layout = map; settings.rev++; }).catch(() => {});

export function keyLabel(code) {
  if (!code) return '';
  if (KEY_NAMES[code]) return KEY_NAMES[code];
  const printed = layout?.get(code);
  if (printed) return printed.toUpperCase();
  return code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
}

settings.load();
