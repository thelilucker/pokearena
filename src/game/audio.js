// Síntese de efeitos sonoros via WebAudio — nenhum arquivo externo necessário.

import { settings } from './settings.js';

const LEVEL = 0.65;
// Canais: Música, Ambiente e Golpes; os sons de menu e avisos vão direto no Geral.
// O que não está aqui é som de golpe.
const CHANNEL = { crowd: 'ambient', propHit: 'ambient', propBreak: 'ambient' };
for (const n of ['ui', 'uiBack', 'select', 'lockOn', 'countdown', 'fightStart', 'announce', 'victory', 'defeat']) CHANNEL[n] = 'master';
const gainOf = (id) => (settings.volume[id] / 100) ** 2; // curva mais próxima do ouvido

// Músicas: arquivos soltos em src/assets/music, achados pelo nome (veja leia-me.txt lá)
const TRACKS = {};
for (const [path, url] of Object.entries(import.meta.glob('../assets/music/*.{mp3,ogg,m4a,wav}', { eager: true, query: '?url', import: 'default' }))) {
  TRACKS[path.replace(/^.*\/|\.\w+$/g, '').toLowerCase()] = url;
}

// Volume de cada música: os arquivos vêm gravados em alturas diferentes. Assim
// ficam todos parecidos, e abaixo dos golpes. Arquivo novo usa o padrão.
const TRACK_GAIN = { menu: 0.28, estadio: 0.24, nave: 0.23, floresta: 0.25, cidade: 0.18, deserto: 0.23, neve: 0.23, caverna: 0.2, praia: 0.18 };

// Fundo de cada arena: ruído filtrado que vai e vem. sway é o quanto oscila, rate a velocidade.
const AMBIENCE = {
  estadio: { type: 'bandpass', freq: 480, q: 0.6, gain: 0.06, sway: 0.25, rate: 0.17 },
  nave: { type: 'lowpass', freq: 105, q: 1.2, gain: 0.2, sway: 0.1, rate: 0.07 },
  floresta: { type: 'bandpass', freq: 760, q: 0.7, gain: 0.04, sway: 0.6, rate: 0.13 },
  cidade: { type: 'lowpass', freq: 240, q: 0.5, gain: 0.07, sway: 0.3, rate: 0.09 },
  deserto: { type: 'bandpass', freq: 430, q: 1.3, gain: 0.1, sway: 0.65, rate: 0.1 },
  neve: { type: 'bandpass', freq: 620, q: 2.4, gain: 0.13, sway: 0.7, rate: 0.15 },
  caverna: { type: 'lowpass', freq: 170, q: 0.9, gain: 0.1, sway: 0.4, rate: 0.08 },
  praia: { type: 'lowpass', freq: 850, q: 0.4, gain: 0.07, sway: 0.85, rate: 0.12 },
};

class GameAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.buses = {};
    this.bus = 'hits';
    this.arena = undefined;  // arena da luta atual, ou null no menu
    this.ambience = null;
    this.music = null;
    for (const [name, bus] of Object.entries(CHANNEL)) {
      this[name] = (...args) => {
        this.bus = bus;
        GameAudio.prototype[name].apply(this, args);
        this.bus = 'hits';
      };
    }
    this.noiseBuffer = null;
    this.muted = false;
    try {
      this.muted = localStorage.getItem('pokearena-muted') === '1';
    } catch {
      this.muted = false;
    }
  }

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.masterGain();
    this.master.connect(this.ctx.destination);
    this.buses.master = this.master;
    for (const id of ['music', 'ambient', 'hits']) {
      const g = this.buses[id] = this.ctx.createGain();
      g.gain.value = gainOf(id);
      g.connect(this.master);
    }

    const len = this.ctx.sampleRate;
    this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.startScene();
  }

  // cena sonora: a arena da luta, ou null para o menu
  scene(arena) {
    if (arena === this.arena) return;
    this.arena = arena;
    if (this.ctx) this.startScene();
  }

  startScene() {
    this.startAmbience(AMBIENCE[this.arena]);
    const id = this.arena || 'menu';
    this.startMusic(TRACKS[id] || (this.arena ? TRACKS.luta : undefined), TRACKS[id] ? TRACK_GAIN[id] : undefined);
  }

  startAmbience(a) {
    const ctx = this.ctx, t = ctx.currentTime, old = this.ambience;
    if (old) { old.out.gain.setTargetAtTime(0, t, 0.3); for (const n of old.nodes) n.stop(t + 2); }
    this.ambience = null;
    if (!a) return;
    if (!this.windBuffer) {
      // trecho longo, para a repetição não ser percebida
      this.windBuffer = ctx.createBuffer(1, ctx.sampleRate * 9, ctx.sampleRate);
      const d = this.windBuffer.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), swell = ctx.createGain(), out = ctx.createGain();
    src.buffer = this.windBuffer;
    src.loop = true;
    filter.type = a.type; filter.frequency.value = a.freq; filter.Q.value = a.q;
    swell.gain.value = 1 - a.sway / 2;
    out.gain.value = 0;
    out.gain.setTargetAtTime(a.gain * 1.9, t, 0.8);
    src.connect(filter).connect(swell).connect(out).connect(this.buses.ambient);
    const nodes = [src];
    // duas ondas de velocidades diferentes, para as rajadas não parecerem um relógio
    for (const [rate, share] of [[a.rate, 0.3], [a.rate * 2.63, 0.2]]) {
      const lfo = ctx.createOscillator(), vol = ctx.createGain(), tone = ctx.createGain();
      lfo.frequency.value = rate; vol.gain.value = a.sway * share; tone.gain.value = a.freq * a.sway * share;
      lfo.connect(vol).connect(swell.gain);
      lfo.connect(tone).connect(filter.frequency);
      nodes.push(lfo);
    }
    for (const n of nodes) n.start(t);
    this.ambience = { out, nodes };
  }

  startMusic(url, level = 0.23) {
    if (this.music?.url === url) return;
    const t = this.ctx.currentTime, old = this.music;
    if (old) { old.gain.gain.setTargetAtTime(0, t, 0.25); setTimeout(() => { old.el.pause(); old.gain.disconnect(); }, 1200); }
    this.music = null;
    if (!url) return;
    const el = new Audio(url), gain = this.ctx.createGain();
    el.loop = true;
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(level, t, 0.5);
    this.ctx.createMediaElementSource(el).connect(gain).connect(this.buses.music);
    el.play().catch(() => {}); // sem gesto ainda: resume() tenta de novo
    this.music = { url, el, gain };
  }

  resume() {
    this.init();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    if (this.music?.el.paused) this.music.el.play().catch(() => {});
  }

  masterGain() { return this.muted ? 0 : LEVEL * gainOf('master'); }

  applyVolume() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.masterGain(), t, 0.02);
    for (const [id, g] of Object.entries(this.buses)) if (g !== this.master) g.gain.setTargetAtTime(gainOf(id), t, 0.02);
  }

  setMuted(muted) {
    this.muted = muted;
    try {
      localStorage.setItem('pokearena-muted', muted ? '1' : '0');
    } catch { /* ignore */ }
    this.applyVolume();
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  _ok() {
    return this.ctx && this.ctx.state === 'running' && !this.muted;
  }

  tone({ freq, endFreq = freq, type = 'sine', dur = 0.15, gain = 0.12, delay = 0, attack = 0.006 }) {
    if (!this._ok()) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.buses[this.bus]);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  noise({ dur = 0.2, gain = 0.15, filterFreq = 1200, filterEnd = filterFreq, q = 0.8, type = 'lowpass', delay = 0, attack = 0.008 }) {
    if (!this._ok() || !this.noiseBuffer) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(filterFreq, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, filterEnd), t0 + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(g).connect(this.buses[this.bus]);
    src.start(t0);
    src.stop(t0 + dur + 0.04);
  }

  // ---- interface ----
  ui() { this.tone({ freq: 540, endFreq: 720, type: 'triangle', dur: 0.07, gain: 0.06 }); }
  uiBack() { this.tone({ freq: 380, endFreq: 250, type: 'triangle', dur: 0.08, gain: 0.055 }); }
  select() {
    this.tone({ freq: 523, endFreq: 660, type: 'triangle', dur: 0.09, gain: 0.07 });
    this.tone({ freq: 784, endFreq: 988, type: 'sine', dur: 0.12, gain: 0.055, delay: 0.06 });
  }
  lockOn(on) { this.tone({ freq: on ? 640 : 440, endFreq: on ? 880 : 320, type: 'square', dur: 0.07, gain: 0.035 }); }
  countdown() { this.tone({ freq: 330, endFreq: 330, type: 'triangle', dur: 0.13, gain: 0.12 }); }
  fightStart() {
    this.tone({ freq: 392, endFreq: 392, type: 'sawtooth', dur: 0.1, gain: 0.09 });
    this.tone({ freq: 784, endFreq: 784, type: 'triangle', dur: 0.32, gain: 0.13, delay: 0.08 });
    this.noise({ dur: 0.3, gain: 0.1, filterFreq: 400, filterEnd: 4000, type: 'bandpass' });
  }
  announce(kind = 'super') {
    if (kind === 'super') {
      this.tone({ freq: 880, endFreq: 1320, type: 'triangle', dur: 0.12, gain: 0.085 });
      this.tone({ freq: 1320, endFreq: 1760, type: 'triangle', dur: 0.16, gain: 0.075, delay: 0.08 });
    } else {
      this.tone({ freq: 300, endFreq: 220, type: 'triangle', dur: 0.16, gain: 0.06 });
    }
  }

  // ---- movimento ----
  jump() { this.tone({ freq: 230, endFreq: 470, type: 'sine', dur: 0.14, gain: 0.08 }); this.noise({ dur: 0.08, gain: 0.035, filterFreq: 1800, filterEnd: 900, type: 'highpass' }); }
  dash() { this.noise({ dur: 0.2, gain: 0.14, filterFreq: 500, filterEnd: 3200, q: 1.8, type: 'bandpass' }); this.tone({ freq: 180, endFreq: 90, type: 'sine', dur: 0.16, gain: 0.07 }); }
  crowd(level = 1) {
    this.noise({ dur: 1.1 + level, gain: 0.05 + 0.07 * level, filterFreq: 520, filterEnd: 900, q: 0.7, type: 'bandpass', attack: 0.18 });
    this.noise({ dur: 0.9 + level * 0.6, gain: 0.03 * level, filterFreq: 1500, filterEnd: 1100, q: 1.6, type: 'bandpass', attack: 0.3, delay: 0.08 });
  }
  propHit() { this.noise({ dur: 0.08, gain: 0.1, filterFreq: 900, filterEnd: 300, type: 'lowpass' }); this.tone({ freq: 210, endFreq: 120, type: 'square', dur: 0.07, gain: 0.04 }); }
  propBreak() {
    this.noise({ dur: 0.34, gain: 0.22, filterFreq: 2400, filterEnd: 260, type: 'lowpass' });
    this.tone({ freq: 150, endFreq: 48, type: 'triangle', dur: 0.24, gain: 0.12 });
    for (let i = 0; i < 4; i++) this.noise({ dur: 0.05, gain: 0.07, filterFreq: 1900 - i * 260, filterEnd: 700, type: 'bandpass', delay: 0.09 + i * 0.07 });
  }
  land() { this.noise({ dur: 0.09, gain: 0.07, filterFreq: 300, filterEnd: 120, type: 'lowpass' }); }
  swing(step = 0) {
    this.noise({ dur: 0.11, gain: 0.1 + step * 0.025, filterFreq: 900 + step * 350, filterEnd: 2600, q: 1.4, type: 'bandpass' });
    this.tone({ freq: 420 + step * 90, endFreq: 210 + step * 50, type: 'triangle', dur: 0.1, gain: 0.035 });
  }

  // ---- impacto ----
  hit(heavy = false) {
    const g = heavy ? 0.38 : 0.24;
    this.tone({ freq: heavy ? 170 : 210, endFreq: heavy ? 38 : 62, type: 'sine', dur: heavy ? 0.26 : 0.15, gain: g });
    this.noise({ dur: heavy ? 0.2 : 0.1, gain: heavy ? 0.28 : 0.17, filterFreq: heavy ? 1300 : 1800, filterEnd: 220, type: 'lowpass' });
    if (heavy) this.tone({ freq: 90, endFreq: 34, type: 'triangle', dur: 0.34, gain: 0.3 });
  }
  block() { this.tone({ freq: 880, endFreq: 520, type: 'triangle', dur: 0.1, gain: 0.06 }); }
  guardUp() {
    this.tone({ freq: 420, endFreq: 620, type: 'triangle', dur: 0.1, gain: 0.05 });
    this.noise({ dur: 0.1, gain: 0.05, filterFreq: 900, filterEnd: 1600, q: 1.2, type: 'bandpass' });
  }
  guardBreak() {
    this.tone({ freq: 320, endFreq: 70, type: 'square', dur: 0.28, gain: 0.1 });
    this.noise({ dur: 0.26, gain: 0.2, filterFreq: 2400, filterEnd: 240, q: 1.4, type: 'bandpass' });
    this.tone({ freq: 120, endFreq: 48, type: 'sine', dur: 0.3, gain: 0.14, delay: 0.04 });
  }
  grabStart() {
    this.noise({ dur: 0.18, gain: 0.14, filterFreq: 600, filterEnd: 2200, q: 1.6, type: 'bandpass' });
    this.tone({ freq: 210, endFreq: 480, type: 'sawtooth', dur: 0.22, gain: 0.08 });
  }
  grabImpact(heavy = false) {
    this.tone({ freq: heavy ? 140 : 190, endFreq: heavy ? 32 : 55, type: 'sine', dur: heavy ? 0.34 : 0.2, gain: heavy ? 0.4 : 0.26 });
    this.noise({ dur: heavy ? 0.3 : 0.16, gain: heavy ? 0.3 : 0.18, filterFreq: heavy ? 1500 : 2200, filterEnd: 160, type: 'lowpass' });
  }
  ko() {
    this.tone({ freq: 130, endFreq: 28, type: 'sine', dur: 0.9, gain: 0.55 });
    this.tone({ freq: 70, endFreq: 24, type: 'triangle', dur: 1.1, gain: 0.4, delay: 0.03 });
    this.noise({ dur: 0.7, gain: 0.3, filterFreq: 1800, filterEnd: 90, type: 'lowpass' });
  }
  victory() {
    const notes = [523, 659, 784, 1047, 1319];
    notes.forEach((f, i) => this.tone({ freq: f, endFreq: f, type: 'triangle', dur: 0.34, gain: 0.11, delay: i * 0.11 }));
    this.tone({ freq: 262, endFreq: 262, type: 'sine', dur: 0.8, gain: 0.1, delay: 0.1 });
  }
  defeat() {
    const notes = [392, 349, 294, 220];
    notes.forEach((f, i) => this.tone({ freq: f, endFreq: f * 0.94, type: 'triangle', dur: 0.42, gain: 0.1, delay: i * 0.17 }));
  }

  // ---- habilidades ----
  cast(vfx = 'generic') {
    switch (vfx) {
      case 'lightning':
      case 'lightningStorm':
        this.noise({ dur: 0.22, gain: 0.15, filterFreq: 4200, filterEnd: 1600, q: 2.2, type: 'bandpass' });
        this.tone({ freq: 1300, endFreq: 320, type: 'sawtooth', dur: 0.16, gain: 0.065 });
        break;
      case 'fire':
      case 'fireSlash':
      case 'flameAura':
        this.noise({ dur: 0.34, gain: 0.18, filterFreq: 320, filterEnd: 1500, q: 0.9, type: 'bandpass' });
        this.tone({ freq: 190, endFreq: 90, type: 'sawtooth', dur: 0.24, gain: 0.06 });
        break;
      case 'firePillar':
        this.noise({ dur: 0.75, gain: 0.27, filterFreq: 240, filterEnd: 1800, q: 0.8, type: 'lowpass' });
        this.tone({ freq: 160, endFreq: 46, type: 'sawtooth', dur: 0.6, gain: 0.13 });
        break;
      case 'water':
      case 'waterBeam':
      case 'shield':
        this.noise({ dur: 0.36, gain: 0.16, filterFreq: 1300, filterEnd: 500, q: 1.6, type: 'bandpass' });
        this.tone({ freq: 520, endFreq: 300, type: 'sine', dur: 0.22, gain: 0.07 });
        break;
      case 'steel':
        this.tone({ freq: 1250, endFreq: 780, type: 'square', dur: 0.16, gain: 0.05 });
        this.noise({ dur: 0.2, gain: 0.15, filterFreq: 2400, filterEnd: 700, q: 1.8, type: 'bandpass' });
        break;
      case 'aura':
      case 'buff':
        this.tone({ freq: 360, endFreq: 1080, type: 'triangle', dur: 0.3, gain: 0.085 });
        this.tone({ freq: 720, endFreq: 1620, type: 'sine', dur: 0.26, gain: 0.05, delay: 0.07 });
        break;
      case 'heal':
        [523, 659, 784, 1047].forEach((f, i) => this.tone({ freq: f, endFreq: f, type: 'sine', dur: 0.26, gain: 0.075, delay: i * 0.07 }));
        break;
      case 'vine':
        this.noise({ dur: 0.16, gain: 0.13, filterFreq: 1400, filterEnd: 420, q: 1.6, type: 'bandpass' });
        this.tone({ freq: 300, endFreq: 520, type: 'triangle', dur: 0.14, gain: 0.05 });
        break;
      default:
        this.tone({ freq: 480, endFreq: 820, type: 'triangle', dur: 0.16, gain: 0.07 });
    }
  }

  impact(vfx = 'generic') {
    switch (vfx) {
      case 'lightning': this.noise({ dur: 0.18, gain: 0.2, filterFreq: 3800, filterEnd: 900, q: 2, type: 'bandpass' }); break;
      case 'fire': this.noise({ dur: 0.3, gain: 0.22, filterFreq: 700, filterEnd: 140, type: 'lowpass' }); break;
      case 'water': this.noise({ dur: 0.28, gain: 0.18, filterFreq: 1100, filterEnd: 320, q: 1.5, type: 'bandpass' }); break;
      case 'seed': this.tone({ freq: 660, endFreq: 990, type: 'sine', dur: 0.18, gain: 0.075 }); break;
      default: break;
    }
  }
}

export const audio = new GameAudio();
