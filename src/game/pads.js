// Tipos de controle: reconhece Xbox, PlayStation, Switch e genérico, dá o nome
// certo a cada botão e traduz aparelhos fora do padrão para o Standard Gamepad.
//
// Botões no padrão: 0 baixo, 1 direita, 2 esquerda, 3 cima, 4 e 5 ombros,
// 6 e 7 gatilhos, 8 select, 9 start, 10 e 11 alavancas, 12 a 15 direcional.
import { settings, keyLabel } from './settings.js';

export const PAD_STYLES = { xbox: 'Xbox', ps: 'PlayStation', switch: 'Switch', generico: 'Genérico' };

const PAD_NAMES = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Start', 'L3', 'R3', '↑', '↓', '←', '→'],
  ps: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', '↑', '↓', '←', '→'],
  switch: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+', 'L3', 'R3', '↑', '↓', '←', '→'],
  generico: ['1', '2', '3', '4', 'L1', 'R1', 'L2', 'R2', 'Select', 'Start', 'L3', 'R3', '↑', '↓', '←', '→'],
};

// O navegador informa nome e fabricante: 045e Microsoft, 054c Sony, 057e Nintendo.
export function detectStyle(raw) {
  const id = raw.id || '';
  if (/045e|xbox|xinput/i.test(id)) return 'xbox';
  if (/054c|dualsense|dualshock|playstation/i.test(id)) return 'ps';
  if (/057e|nintendo|joy-?con|switch|^pro controller/i.test(id)) return 'switch';
  return raw.mapping === 'standard' ? 'xbox' : 'generico';
}

// Sem o padrão, a ordem dos botões varia. Estes são os dois arranjos comuns; o
// que fugir deles se resolve em Configurações > Controles > Mapear.
function guessMap(raw) {
  const face = /0079|0810/.test(raw.id) ? [2, 1, 3, 0] : [1, 2, 0, 3];
  const hat = raw.axes.length >= 10 ? 9 : null, right = raw.axes.length >= 6 ? [2, 5] : [2, 3];
  return {
    b: [...face, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map((b, i) => (i > 11 && hat !== null ? null : { b })),
    hat,
    ax: [0, 1, ...right].map((a) => ({ a, dir: 1 })),
  };
}

// estilo e mapa em vigor para um aparelho; refeito quando as preferências mudam
export function padProfile(raw) {
  const own = settings.pads[raw.id] || {};
  return { style: PAD_STYLES[own.style] ? own.style : detectStyle(raw), map: own.map || (raw.mapping === 'standard' ? null : guessMap(raw)) };
}

// direcional num eixo só: -1 é cima e o valor cresce no sentido do relógio
function hatDirs(v) {
  if (v === undefined || v < -1.05 || v > 1.05) return [];
  const k = Math.round((v + 1) * 3.5);
  return [[12], [12, 15], [15], [15, 13], [13], [13, 14], [14], [14, 12]][k];
}

const isOn = (b) => !!b && (b.pressed || b.value > 0.4);

// botões apertados e alavancas, já no padrão
export function readPad(raw, map) {
  const down = new Set();
  if (!map) {
    raw.buttons.forEach((b, i) => { if (isOn(b)) down.add(i); });
    return { down, axes: [0, 1, 2, 3].map((i) => raw.axes[i] || 0) };
  }
  map.b?.forEach((m, i) => {
    if (m && ('b' in m ? isOn(raw.buttons[m.b]) : ((raw.axes[m.a] ?? m.base) - m.base) * m.dir > 0.5)) down.add(i);
  });
  if (Number.isInteger(map.hat)) for (const i of hatDirs(raw.axes[map.hat])) down.add(i);
  return { down, axes: [0, 1, 2, 3].map((i) => { const m = map.ax?.[i]; return m ? Math.max(-1, Math.min(1, (raw.axes[m.a] || 0) * m.dir)) : 0; }) };
}

// ------------------------------------------------------------------ legendas
// Último controle usado: é dele a legenda quando não se pede um em especial.
let active = null;
export function setActivePad(pad) { active = pad; }
export const activePad = () => active;

export function padLabel(b, pad = active) {
  if (b === null || b === undefined) return '';
  const style = pad?.style || 'xbox', raw = pad?.map?.b?.[b];
  // nos genéricos o que vem impresso é o número do botão
  if (style === 'generico' && b < 4 && raw && 'b' in raw) return `${raw.b + 1}`;
  return PAD_NAMES[style][b] || `B${b + 1}`;
}

// No Switch quem confirma é o A, à direita; nos outros, o botão de baixo.
export const okButton = (pad) => (pad?.style === 'switch' ? 1 : 0);
export const backButton = (pad) => 1 - okButton(pad);

// legenda curta de uma ação para o HUD; o agarrão é atacar segurando a guarda
export function actionLabel(id, device, pad = active) {
  if (id === 'grab') return `${actionLabel('guard', device, pad)}+${actionLabel('basic', device, pad)}`;
  if (device === 'pad') return padLabel(settings.pad[id], pad);
  return keyLabel(settings.kbd[id][0] || settings.kbd[id][1]);
}

// ---------------------------------------------------------------- mapeamento
// Pede um botão por vez e guarda onde ele chega. O que o controle não tem é
// pulado sozinho depois de alguns segundos.
const STEPS = [
  ...['Botão de baixo', 'Botão da direita', 'Botão da esquerda', 'Botão de cima', 'Ombro esquerdo', 'Ombro direito', 'Gatilho esquerdo', 'Gatilho direito',
    'Select', 'Start', 'Aperte a alavanca esquerda', 'Aperte a alavanca direita', 'Direcional ↑', 'Direcional ↓', 'Direcional ←', 'Direcional →'].map((name, i) => ({ name, b: i })),
  ...['Alavanca esquerda →', 'Alavanca esquerda ↓', 'Alavanca direita →', 'Alavanca direita ↓'].map((name, i) => ({ name, ax: i })),
];
const STEP_TIME = 8;

export class PadMapper {
  constructor(id) {
    this.id = id;
    this.step = 0;
    this.left = STEP_TIME;
    this.base = null;      // eixos em repouso
    this.release = true;   // espera soltar tudo antes do próximo
    this.map = { b: Array(16).fill(null), hat: null, ax: Array(4).fill(null) };
  }

  get done() { return this.step >= STEPS.length; }
  get prompt() { return STEPS[this.step]?.name || ''; }
  get progress() { return this.step / STEPS.length; }
  get wait() { return Math.max(0, this.left / STEP_TIME); }

  next() { this.step++; this.left = STEP_TIME; this.release = true; }

  update(raw, dt) {
    if (this.done) return;
    if (this.release) {
      const still = !raw.buttons.some(isOn) && (!this.base || raw.axes.every((v, i) => Math.abs(v - this.base[i]) < 0.3));
      if (!still) return;
      this.base ||= [...raw.axes];
      this.release = false;
    }
    const s = STEPS[this.step];
    // direcional num eixo só: um toque já resolve os quatro lados
    if (s.b >= 12 && this.map.hat !== null) { this.step = 16; this.left = STEP_TIME; return; }
    this.left -= dt;
    if (this.left <= 0) { this.next(); return; }
    const axis = raw.axes.findIndex((v, i) => Math.abs(v - this.base[i]) > 0.6), dir = axis < 0 ? 0 : Math.sign(raw.axes[axis] - this.base[axis]);
    if ('ax' in s) {
      if (axis < 0 || this.map.ax.some((m) => m?.a === axis)) return;
      this.map.ax[s.ax] = { a: axis, dir };
      this.next();
      return;
    }
    const b = raw.buttons.findIndex((x, i) => isOn(x) && !this.map.b.some((m) => m && m.b === i));
    if (b >= 0) this.map.b[s.b] = { b };
    else if (axis < 0 || this.map.b.some((m) => m && m.a === axis && m.dir === dir)) return;
    else if (s.b >= 12 && Math.abs(this.base[axis]) > 1.05) this.map.hat = axis; // em repouso, fica fora de -1 a 1
    else this.map.b[s.b] = { a: axis, base: this.base[axis], dir };
    this.next();
  }
}
