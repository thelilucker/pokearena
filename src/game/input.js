// Entrada de teclado/mouse com suporte a Pointer Lock e fallback de arrastar.

import { settings, normCode } from './settings.js';
import { padProfile, readPad, setActivePad } from './pads.js';

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.enabled = false;
    this.keys = new Set();
    this.pressed = new Set();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.basicQueued = 0;
    this.locked = false;
    this.wasLocked = false;
    this.dragging = false;
    this.onLockLost = null;
    this.onBlur = null;

    // Controles, já traduzidos para o padrão (pads.js). Cada um guarda os botões apertados por um instante,
    // para um toque durante o congelamento do impacto não se perder.
    this.pads = new Map();
    this.p1Pad = null;      // último controle usado pelo jogador 1
    this.p2Pad = null;      // índice do controle do jogador 2, se houver
    this.device = 'kbd';    // último aparelho usado pelo jogador 1

    window.addEventListener('keydown', (e) => {
      const code = normCode(e.code);
      if (this.enabled && (settings.keyUsed(code) || /^(Tab|Space|Arrow)/.test(code))) e.preventDefault();
      this.press(code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(normCode(e.code)));

    // os botões do mouse entram como teclas: Mouse0, Mouse2...
    window.addEventListener('mousedown', (e) => {
      if (!this.enabled) return;
      if (e.button > 2) e.preventDefault(); // voltar e avançar do navegador
      const locked = document.pointerLockElement === this.canvas;
      if (!locked && e.target !== this.canvas && e.button !== 2) return;
      if (!locked) this.dragging = true;
      this.press(`Mouse${e.button}`);
    });
    window.addEventListener('mouseup', (e) => {
      if (this.enabled && e.button > 2) e.preventDefault();
      this.dragging = false;
      this.keys.delete(`Mouse${e.button}`);
    });
    window.addEventListener('mousemove', (e) => {
      if (!this.enabled) return;
      if (document.pointerLockElement === this.canvas || this.dragging) {
        this.mouseDX += e.movementX || 0;
        this.mouseDY += e.movementY || 0;
      }
    });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    document.addEventListener('pointerlockchange', () => {
      const isLocked = document.pointerLockElement === this.canvas;
      const was = this.wasLocked;
      this.locked = isLocked;
      if (isLocked) {
        this.wasLocked = true;
      } else {
        this.wasLocked = false;
        if (was && this.onLockLost) this.onLockLost();
      }
    });
    document.addEventListener('pointerlockerror', () => { /* fallback: arrastar com o mouse */ });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.dragging = false;
      if (this.enabled && this.onBlur) this.onBlur();
    });
  }

  lockPointer() {
    try {
      const res = this.canvas.requestPointerLock?.();
      if (res && typeof res.catch === 'function') res.catch(() => {});
    } catch { /* ignore */ }
  }

  unlockPointer() {
    if (document.pointerLockElement === this.canvas) {
      try { document.exitPointerLock?.(); } catch { /* ignore */ }
    }
  }

  press(code) {
    if (!this.keys.has(code)) {
      this.pressed.add(code);
      // o combo entra numa fila curta, para cliques rápidos não se perderem
      if (this.enabled && settings.kbd.basic.includes(code)) this.basicQueued = Math.min(3, this.basicQueued + 1);
    }
    this.keys.add(code);
    this.device = 'kbd';
  }

  isDown(code) {
    return this.enabled && this.keys.has(code);
  }

  consumePressed(code) {
    if (this.pressed.has(code)) {
      this.pressed.delete(code);
      return true;
    }
    return false;
  }

  consumeMouse() {
    const out = { dx: this.mouseDX, dy: this.mouseDY };
    this.mouseDX = 0;
    this.mouseDY = 0;
    return out;
  }

  consumeBasic() {
    if (this.basicQueued > 0) {
      this.basicQueued -= 1;
      return true;
    }
    return false;
  }

  // ------------------------------------------------------------- controles
  // lê os controles; chamado uma vez no começo de cada quadro
  pollPads(dt) {
    const seen = new Set();
    const raws = [...(navigator.getGamepads?.() || [])].filter((raw) => raw?.connected);
    // sem o controle do P2, quem apertar pode ser ele voltando com outro número (main.js)
    const p2Lost = this.p2Pad !== null && !raws.some((raw) => raw.index === this.p2Pad);
    for (const raw of raws) {
      seen.add(raw.index);
      let p = this.pads.get(raw.index);
      if (!p) { p = { index: raw.index, down: new Set(), buffer: new Map(), nav: null, navKey: '', navWait: 0 }; this.pads.set(raw.index, p); }
      if (p.rev !== settings.rev || p.id !== raw.id) { p.rev = settings.rev; p.id = raw.id; Object.assign(p, padProfile(raw)); }
      p.raw = raw;
      const { down, axes } = readPad(raw, p.map);
      const ax = (i) => (Math.abs(axes[i]) < 0.2 ? 0 : axes[i]);
      p.x = ax(0); p.y = ax(1); p.rx = ax(2); p.ry = ax(3);
      for (const [b, t] of p.buffer) { if (t <= dt) p.buffer.delete(b); else p.buffer.set(b, t - dt); }
      for (const i of down) if (!p.down.has(i)) p.buffer.set(i, 0.16);
      p.down = down;
      // direção do menu: alavanca ou direcional, repetindo ao segurar
      let dx = (down.has(15) ? 1 : 0) - (down.has(14) ? 1 : 0), dy = (down.has(13) ? 1 : 0) - (down.has(12) ? 1 : 0);
      if (!dx && !dy) { if (Math.abs(p.x) > 0.55 && Math.abs(p.x) >= Math.abs(p.y)) dx = Math.sign(p.x); else if (Math.abs(p.y) > 0.55) dy = Math.sign(p.y); }
      if (dx) dy = 0;
      const key = dx || dy ? `${dx},${dy}` : '';
      p.nav = null;
      if (key !== p.navKey) { p.navKey = key; p.navWait = 0.36; if (key) p.nav = [dx, dy]; }
      else if (key && (p.navWait -= dt) <= 0) { p.navWait = 0.12; p.nav = [dx, dy]; }
      if (down.size || p.x || p.y || p.rx || p.ry) {
        setActivePad(p);
        if (raw.index !== this.p2Pad && !p2Lost) { this.device = 'pad'; this.p1Pad = raw.index; }
      }
    }
    for (const i of this.pads.keys()) if (!seen.has(i)) this.pads.delete(i);
  }

  // controle de cada jogador, para as legendas
  padOf(role) {
    if (role === 2) return this.pads.get(this.p2Pad);
    return (this.p1Pad !== this.p2Pad && this.pads.get(this.p1Pad)) || [...this.pads.values()].find((p) => p.index !== this.p2Pad);
  }

  padHit(pad, button) { return pad.buffer.delete(button); }

  // Comandos de luta de um jogador. O 1 usa teclado, mouse e todo controle que
  // não seja do 2; o 2 usa só o controle dele.
  commands(role) {
    const two = role === 2, pads = [...this.pads.values()].filter((p) => (p.index === this.p2Pad) === two);
    const { kbd, pad } = settings;
    const key = (a) => !two && kbd[a].some((c) => c && this.isDown(c));
    const button = (a) => pad[a] !== null && pads.some((p) => this.padHit(p, pad[a]));
    const hit = (a) => (!two && kbd[a].some((c) => c && this.consumePressed(c))) || button(a);
    const sum = (k) => pads.reduce((a, p) => a + p[k], 0);
    return {
      f: (key('up') ? 1 : 0) - (key('down') ? 1 : 0) - sum('y'),
      s: (key('right') ? 1 : 0) - (key('left') ? 1 : 0) + sum('x'),
      lookX: sum('rx'), lookY: sum('ry'),
      guard: key('guard') || pads.some((p) => p.down.has(pad.guard)),
      jump: () => hit('jump'),
      dash: () => hit('dash'),
      basic: () => (!two && this.consumeBasic()) || button('basic'),
      ability: (i) => hit(`a${i + 1}`),
      lock: () => hit('lock'),
    };
  }

  // pular a cutscene de entrada: clique, Espaço, Enter ou os botões de baixo e da direita
  skipPressed() {
    let hit = ['Space', 'Enter', 'Mouse0', 'Mouse2'].filter((c) => this.consumePressed(c)).length > 0;
    for (const pad of this.pads.values()) if (this.padHit(pad, 0) || this.padHit(pad, 1)) hit = true;
    return hit;
  }

  endFrame() {
    this.pressed.clear();
    this.mouseDX = 0;
    this.mouseDY = 0;
    if (!this.enabled) this.basicQueued = 0;
  }

  reset() {
    this.keys.clear();
    this.pressed.clear();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.basicQueued = 0;
    this.dragging = false;
    for (const p of this.pads.values()) p.buffer.clear();
  }
}
