import * as THREE from 'three';
import { rand } from './utils.js';
import { FxSprites, K } from './fx-sprites.js';
import { ShapePool } from './fx-shapes.js';

const RING_GEO = new THREE.RingGeometry(0.84, 1, 64);
const DISC_GEO = new THREE.CircleGeometry(1, 48);
const SPIN_GEO = new THREE.RingGeometry(0.9, 1, 24, 1, 0, Math.PI * 0.55);
const TAU = Math.PI * 2;

// Cada tipo de Pokémon quebra o golpe de um jeito
const ELEMENT = {
  fogo: 'fire', agua: 'water', planta: 'leaf', inseto: 'leaf', eletrico: 'volt', gelo: 'ice', fantasma: 'dark', sombrio: 'dark', veneno: 'dark',
  psiquico: 'psy', fada: 'psy', dragao: 'dragon', aco: 'metal', pedra: 'rock', terrestre: 'rock', normal: 'hit', lutador: 'hit', voador: 'wind',
};
const BY_VFX = { fire: 'fire', firePillar: 'fire', fireSlash: 'fire', flameAura: 'fire', water: 'water', waterBeam: 'water', lightning: 'volt', lightningStorm: 'volt', seed: 'leaf', vine: 'leaf', solarBeam: 'leaf', steel: 'metal' };
export const elementOf = (actor, ability) => BY_VFX[ability?.vfx] || ELEMENT[actor?.type] || 'hit';

// a = tom claro, b = borda; puff = tufos, bits = o que voa
const LOOK = {
  fire: { a: '#ffd23f', b: '#ff4a12', puff: 10, bits: K.FLAME }, water: { a: '#bdf0ff', b: '#1f86ff', puff: 0, bits: K.DROP }, leaf: { a: '#c8f56a', b: '#2f9e45', puff: 0, bits: K.LEAF },
  volt: { a: '#fff27a', b: '#ffb300', puff: 0, bits: K.SPARK }, ice: { a: '#d9fbff', b: '#58b9ec', puff: 2, bits: K.SHARD }, dark: { a: '#b98cff', b: '#3d1c6e', puff: 9, bits: K.SPARK },
  psy: { a: '#ffd0f2', b: '#f0509c', puff: 0, bits: K.STAR }, dragon: { a: '#a7b6ff', b: '#5a2ce6', puff: 6, bits: K.FLAME }, metal: { a: '#ffffff', b: '#9fb0d6', puff: 0, bits: K.SPARK },
  rock: { a: '#e3c48a', b: '#8a6236', puff: 6, bits: K.SHARD }, wind: { a: '#ffffff', b: '#b9c8ff', puff: 3, bits: K.SPARK }, hit: { a: '#ffe9a8', b: '#ff9a3c', puff: 2, bits: K.SPARK },
};
const SHAPE = { spark: K.SPARK, orb: K.DROP, shard: K.SHARD, ember: K.FLAME, star: K.STAR };

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'effects';
    scene.add(this.group);
    this.timed = [];
    this.beams = new Set();
    this.fx = new FxSprites(this.group);
    this.shapes = new ShapePool(this.group);
    // uma luz fixa para tudo: criar e apagar luzes no meio da luta obrigaria a
    // recompilar todos os materiais da cena
    this.light = new THREE.PointLight(0xffffff, 0, 12, 2);
    this.group.add(this.light);
  }

  // Desenha uma vez cada tipo de efeito (na tela de carregamento), para o primeiro
  // golpe da luta não engasgar.
  warm(render) {
    const p = new THREE.Vector3(0, 1, 0), q = new THREE.Vector3(2, 1, 2);
    this.explosion(p); this.pillar(p); this.lightning(p, q); this.spikes(p, 2); this.telegraph(p, 2);
    const beam = this.createBeam(); beam.update(p, q, { width: 1 });
    this.update(0.016);
    render();
    beam.dispose(); this.light.intensity = 0; this.clear();
  }

  // ---------------------------------------------------------------- partículas
  spawnParticles(pos, opts = {}) {
    const {
      count = 12, colors = ['#ffffff', '#ffd66b'], speed = [2, 5.5], size = [0.07, 0.2], life = [0.25, 0.55],
      gravity = 0, drag = 2.2, spread = 1, up = 0.35, direction = null, shape = 'spark', radius = 0.2, sizeEnd = 0.15,
    } = opts;
    const kind = SHAPE[shape] ?? K.SPARK, big = kind === K.FLAME ? 2.1 : kind === K.SPARK ? 1.5 : 1.35;
    for (let i = 0; i < count; i++) {
      let vx = rand(-1, 1), vy = rand(-1, 1) + up, vz = rand(-1, 1), l = Math.hypot(vx, vy, vz) || 1;
      vx /= l; vy /= l; vz /= l;
      if (direction) {
        const m = 1 - spread * 0.5;
        vx = direction.x * m + vx * spread; vy = direction.y * m + vy * spread; vz = direction.z * m + vz * spread;
        l = Math.hypot(vx, vy, vz) || 1; vx /= l; vy /= l; vz /= l;
      }
      const a = Math.random() * TAU, rr = Math.sqrt(Math.random()) * radius, sp = rand(speed[0], speed[1]), s0 = rand(size[0], size[1]) * big;
      this.fx.add({ kind, x: pos.x + Math.cos(a) * rr, y: pos.y + rand(-0.3, 0.5) * radius, z: pos.z + Math.sin(a) * rr, vx: vx * sp, vy: vy * sp, vz: vz * sp,
        size: s0, end: s0 * sizeEnd, life: rand(life[0], life[1]), gravity, drag, a: colors[i % colors.length], b: colors[(i + 1) % colors.length], stretch: kind === K.SPARK ? 1.4 : 0.35 });
    }
  }

  // ------------------------------------------------------------------- anéis
  ring(pos, opts = {}) {
    const { color = '#ffd66b', startRadius = 0.5, endRadius = 3, life = 0.35, y = 0.06 } = opts, far = Math.max(startRadius, endRadius);
    // anel que se fecha (carga) ou que se abre (choque)
    this.fx.add({ kind: K.RING, x: pos.x, y: (pos.y ?? 0) + y, z: pos.z, size: far / 0.93, life: life * 1.15, a: '#ffffff', b: color, flat: true, rot: Math.random() * TAU, param: Math.min(0.9, (startRadius / far) * 0.93) });
  }

  telegraph(pos, radius, opts = {}) {
    const { color = '#ffd66b', life = 0.7, fillOpacity = 0.2 } = opts;
    const group = new THREE.Group();
    group.position.set(pos.x, 0.05, pos.z);
    const mk = (geo, opacity, additive = true) => {
      const mat = new THREE.MeshBasicMaterial({
        color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false,
      });
      const m = new THREE.Mesh(geo, mat);
      m.rotation.x = -Math.PI / 2;
      return m;
    };
    const fill = mk(DISC_GEO, fillOpacity);
    fill.scale.setScalar(radius);
    const outer = mk(RING_GEO, 0.9);
    outer.scale.setScalar(radius);
    const outer2 = mk(RING_GEO, 0.35);
    outer2.scale.setScalar(radius * 1.12);
    const timer = mk(RING_GEO, 0.65);
    timer.scale.setScalar(radius * 0.93);
    const spin = mk(SPIN_GEO, 0.9);
    spin.scale.setScalar(radius * 0.75);
    group.add(fill, outer, outer2, timer, spin);
    this.group.add(group);
    this._addTimed({
      obj: group,
      life,
      update: (rec, t) => {
        fill.material.opacity = fillOpacity * (0.45 + 0.55 * t);
        outer.material.opacity = 0.65 + Math.sin(t * Math.PI * 8) * 0.25;
        timer.scale.setScalar(Math.max(0.05, radius * 0.93 * (1 - t)));
        spin.rotation.z = t * Math.PI * 4;
        outer2.rotation.z = -t * 1.2;
      },
      dispose: () => {
        [fill, outer, outer2, timer, spin].forEach((m) => m.material.dispose());
      },
    });
    return group;
  }

  // ---------------------------------------------------------------- cortes
  slash(pos, yaw, opts = {}) {
    const { color = '#ffe14d', radius = 1.9, arc = 2.0, life = 0.22, y = 1.0, sweep = 0.7, tilt = 0 } = opts;
    const dir = sweep < 0 ? -1 : 1, run = Math.min(5.9, arc + Math.abs(sweep) * 0.8), base = { kind: K.SLASH, x: pos.x, y: (pos.y || 0) + y, z: pos.z, flat: true, rot: yaw, sweep: dir * run };
    const lean = tilt ? tilt * 3 : dir * 0.22;
    this.fx.add({ ...base, size: radius * 1.02, end: radius * 1.12, life: life * 1.35, a: '#ffffff', b: color, tilt: lean, param: Math.min(4.6, arc * 1.15) });
    this.fx.add({ ...base, size: radius * 0.80, end: radius * 0.94, life: life * 1.2, delay: 0.025, a: color, b: color, tilt: lean * 1.5, param: arc * 0.8 });
  }

  // riscos de velocidade (dash/arranque): linhas esticadas no rastro do movimento
  speedLines(pos, dir, opts = {}) {
    const { color = '#bdefff', color2 = '#ffffff', count = 3, length = 2.0, width = 0.036, spread = 0.55, height = 1.1, life = 0.2, back = 0.5, y = 0.85 } = opts;
    const l = Math.hypot(dir.x, dir.z) || 1, dx = dir.x / l, dz = dir.z / l;
    for (let i = 0; i < count; i++) {
      const len = length * rand(0.6, 1.15), side = rand(-spread, spread), b = back + rand(0.05, 0.9) * len, w = width * rand(1.6, 2.8);
      this.fx.add({ kind: K.SPARK, x: pos.x - dx * b - dz * side, y: (pos.y || 0) + y + rand(-height * 0.5, height * 0.5), z: pos.z - dz * b + dx * side, vx: -dx * 2.2, vy: 0, vz: -dz * 2.2, size: w, end: w * 0.4, life: life * rand(0.75, 1.15), stretch: len / w * 0.5, a: i % 3 ? color : color2, b: color });
    }
  }

  // ------------------------------------------------------------------ clarões
  flash(pos, opts = {}) {
    const { color = '#ffffff', radius = 2.2, life = 0.2 } = opts, p = { x: pos.x, y: pos.y ?? 0, z: pos.z };
    this.fx.add({ ...p, kind: K.GLOW, size: radius * 1.5, life: life * 1.3, a: color });
    this.fx.add({ ...p, kind: K.STAR, size: radius * 0.75, end: radius * 0.95, life, rot: Math.random() * TAU, a: '#ffffff', b: color });
  }

  // clarão curto na luz compartilhada
  glowAt(p, color, distance, intensity, life) {
    const l = this.light;
    l.color.set(color); l.distance = distance; l.position.set(p.x, p.y, p.z); l.intensity = intensity;
    this.glow = { t: 0, life, power: intensity };
  }

  // Impacto em fases: clarão e estrela, riscos que saem do centro, anel e então o
  // elemento (fogo se enrola, água respinga, raio fica correndo no corpo...).
  explosion(pos, opts = {}) {
    const { radius = 2.2, color, colors, count = 22, light = true, life = 0.45, y = 0, ring = true, el = 'hit' } = opts;
    const L = LOOK[el] || LOOK.hit, own = el === 'hit' || el === 'psy' || el === 'dark' || el === 'dragon', a = own && colors?.[0] ? colors[0] : L.a, b = own && color ? color : L.b;
    const p = { x: pos.x, y: (pos.y ?? 0) + y, z: pos.z }, fx = this.fx, rot = Math.random() * TAU, R = radius;
    fx.add({ ...p, kind: K.GLOW, size: R * 1.9, life: 0.3, a: b });
    fx.add({ ...p, kind: K.STAR, size: R * 0.95, end: R * 1.15, life: 0.2 + R * 0.03, rot, a, b });
    if (R > 1) fx.add({ ...p, kind: K.STREAK, size: R * 1.2, end: R * 1.55, life: 0.26 + R * 0.03, rot, delay: 0.03, a: '#ffffff', b: '#ffffff' });
    if (R > 1.7) fx.add({ ...p, kind: K.STREAK, size: R * 1.05, end: R * 1.7, life: 0.3, rot: rot + 1, delay: 0.05, a: '#241430', b: '#241430' });
    if (ring) this.ring({ x: pos.x, y: 0, z: pos.z }, { color: b, startRadius: R * 0.25, endRadius: R * 1.35, life: life * 0.95 });
    const puffs = Math.round(L.puff * Math.min(1.5, 0.45 + R * 0.32));
    for (let i = 0; i < puffs; i++) { // tufos saem girando baixo e sobem
      const g = rot + (i / puffs) * TAU, v = R * rand(1.5, 2.6), s = R * rand(0.30, 0.46);
      fx.add({ kind: K.PUFF, x: p.x + Math.cos(g) * R * 0.18, y: p.y + rand(-0.25, 0.25) * R, z: p.z + Math.sin(g) * R * 0.18, vx: Math.cos(g) * v - Math.sin(g) * v * 0.6, vy: rand(0.2, 1.1) * R, vz: Math.sin(g) * v + Math.cos(g) * v * 0.6,
        size: s, end: s * 1.75, life: life * rand(1.0, 1.65), drag: 4.2, gravity: el === 'rock' ? 0.5 : -1.2, rot: g, spin: rand(-2, 2), delay: 0.03 + (i % 3) * 0.025, a, b });
    }
    const n = Math.min(26, Math.round(count * 0.7)), heavy = L.bits === K.SHARD || L.bits === K.DROP;
    for (let i = 0; i < n; i++) {
      const g = Math.random() * TAU, up = rand(0.1, 1), v = R * rand(1.8, 4.2), s = rand(0.07, 0.15) * (0.6 + R * 0.35) * (L.bits === K.SPARK ? 0.8 : L.bits === K.DROP ? 1.7 : L.bits === K.STAR ? 1.9 : 1.25), h = Math.sqrt(Math.max(0.05, 1 - up * up * 0.8));
      fx.add({ kind: L.bits, ...p, vx: Math.cos(g) * h * v, vy: up * v * (heavy ? 1.15 : 0.8), vz: Math.sin(g) * h * v, size: s, end: s * 0.5, life: life * rand(0.9, 1.7), drag: heavy ? 1.1 : 3.4, gravity: heavy ? 13 : L.bits === K.LEAF ? 2.4 : L.bits === K.FLAME ? -2 : 3, stretch: L.bits === K.SPARK ? 2.4 : L.bits === K.LEAF || L.bits === K.STAR ? 0 : 0.5, rot: g, spin: rand(-9, 9), a: i % 3 ? a : '#ffffff', b });
    }
    if (el === 'volt') this.crackle(p, { radius: R * 0.7, life: 0.35 + R * 0.08, a, b });
    if (el === 'water') for (let i = 0; i < 2; i++) this.ring({ x: pos.x, y: 0, z: pos.z }, { color: b, startRadius: R * 0.1, endRadius: R * (0.8 + i * 0.35), life: 0.4 + i * 0.12 });
    if (light) this.glowAt(p, b, R * 6, 90, life * 0.9);
  }

  // faíscas que continuam correndo pelo alvo
  crackle(p, { radius = 0.8, life = 0.45, a = '#fff27a', b = '#ffb300', count = 7, follow = null } = {}) {
    for (let i = 0; i < count; i++) {
      const g = Math.random() * TAU, h = rand(-0.7, 0.8), r = radius * rand(0.35, 0.9);
      this.fx.add({ kind: K.ARC, x: p.x + Math.cos(g) * r, y: p.y + h * radius, z: p.z + Math.sin(g) * r, size: radius * rand(0.35, 0.65), life: rand(0.1, 0.2), delay: (i / count) * life, rot: Math.random() * TAU, a, b, follow });
    }
  }

  // energia que converge para a boca/mão antes do disparo; acompanha o corpo
  charge(pos, { el = 'hit', color, life = 0.2, size = 1 } = {}) {
    const L = LOOK[el] || LOOK.hit, b = color || L.b, n = 9;
    this.fx.add({ kind: K.RING, x: pos.x, y: pos.y, z: pos.z, size: size * 0.95, end: size * 0.12, life, a: '#ffffff', b, param: 0.8, follow: pos });
    this.fx.add({ kind: K.ORB, x: pos.x, y: pos.y, z: pos.z, size: size * 0.08, end: size * 0.34, life: life * 1.05, a: L.a, b, follow: pos });
    for (let i = 0; i < n; i++) {
      const g = (i / n) * TAU + Math.random(), h = rand(-0.8, 0.9), r = size * rand(0.8, 1.25), d = rand(0, life * 0.35), T = life - d, v = 1 / T;
      this.fx.add({ kind: K.SPARK, x: pos.x + Math.cos(g) * r, y: pos.y + h * r * 0.6, z: pos.z + Math.sin(g) * r, vx: -Math.cos(g) * r * v, vy: -h * r * 0.6 * v, vz: -Math.sin(g) * r * v, size: 0.055 * size + 0.02, life: T, delay: d, stretch: 3, a: '#ffffff', b });
    }
  }

  // ----------------------------------------------------- golpes que brotam do chão
  eruption(pos, radius, { el = 'hit', color, life = 0.8, light = true } = {}) {
    const L = LOOK[el] || LOOK.hit, a = L.a, b = color || L.b;
    if (el === 'ice' || el === 'rock' || el === 'metal') this.spikes(pos, radius, { hot: a, rim: b, life: life * 1.25 });
    else if (el === 'fire' || el === 'water' || el === 'dragon' || el === 'dark') this.pillar(pos, { radius: radius * 0.72, height: radius * (el === 'dark' ? 1.7 : 2.4), color: b, coreColor: a, life });
    else { // redemoinho de folhas, luz ou vento
      for (let i = 0; i < 26; i++) {
        const g = i * 0.72, r = radius * (0.35 + 0.5 * ((i * 7) % 13) / 13), s = radius * 0.075;
        this.fx.add({ kind: el === 'leaf' ? K.LEAF : el === 'volt' ? K.ARC : K.SPARK, x: pos.x + Math.cos(g) * r, y: 0.15 + (i % 5) * 0.12 * radius, z: pos.z + Math.sin(g) * r, vx: -Math.sin(g) * radius * 3.4 - Math.cos(g) * radius, vz: Math.cos(g) * radius * 3.4 - Math.sin(g) * radius, vy: radius * rand(0.8, 2), size: s * (el === 'leaf' ? 1.7 : el === 'volt' ? 3 : 1), life: life * rand(0.6, 1), delay: i * 0.008, drag: 2.2, rot: g, spin: rand(-8, 8), stretch: el === 'leaf' || el === 'volt' ? 0 : 3, a, b });
      }
      for (let i = 0; i < 3; i++) this.slash({ x: pos.x, y: 0, z: pos.z }, i * 2.1, { color: b, radius: radius * (0.95 - i * 0.16), arc: 3, sweep: 3.4, life: life * 0.42 + i * 0.05, y: 0.35 + i * radius * 0.28 });
    }
    this.explosion({ x: pos.x, y: radius * 0.22, z: pos.z }, { radius: radius * 0.8, color: b, colors: [a, b], el, count: 22, light, life: life * 0.7 });
    this.ring({ x: pos.x, y: 0, z: pos.z }, { color: b, startRadius: radius * 0.3, endRadius: radius * 1.2, life: 0.45 });
  }

  spikes(pos, radius, { hot = '#d9fbff', rim = '#58b9ec', life = 1 } = {}) {
    const s = this.shapes.take('spikes', hot, rim);
    s.obj.position.set(pos.x, 0, pos.z); s.plan(radius); s.pose(0);
    this._addTimed({ obj: s.obj, life, update: (rec, t) => s.pose(t), dispose: () => this.shapes.give('spikes', s) });
  }

  pillar(pos, opts = {}) {
    const { radius = 4, height = 13, color = '#ff5a1f', coreColor = '#ffe08a', life = 0.62 } = opts, s = this.shapes.take('column', coreColor, color), seed = Math.random() * 30;
    s.obj.position.set(pos.x, 0, pos.z);
    s.skins.forEach((m) => m.scale.set(radius * m.userData.r, height * (1 - 0.12 * m.userData.r), radius * m.userData.r));
    const pose = (t) => s.skins.forEach((m) => { const u = m.material.uniforms; u.t.value = t; u.time.value = seed + t * life; });
    pose(0);
    this._addTimed({ obj: s.obj, life, update: (rec, t) => pose(t), dispose: () => this.shapes.give('column', s) });
  }

  // ------------------------------------------------------------------ relâmpago
  // O traçado se refaz algumas vezes por segundo e depois afina até sumir; com
  // `whip` vira um cipó: curva lisa que chicoteia uma vez só.
  lightning(from, to, opts = {}) {
    const { color = '#ffe14d', coreColor = '#ffffff', life = 0.24, radius = 0.13, jitter = 0.7, branches = 2, whip = false } = opts;
    const s = this.shapes.take('bolt', coreColor, color), a = { x: from.x, y: from.y, z: from.z }, b = { x: to.x, y: to.y, z: to.z }, o = { radius, jitter, branches: whip ? 0 : branches, whip }, tip = { ...a };
    let next = whip ? 9 : 0.055;
    s.shape(a, whip ? tip : b, o);
    this._addTimed({
      obj: s.obj, life: life * 1.35,
      update: (rec, t) => {
        if (whip) { const k = Math.min(1, t * 3.2), e = 1 - (1 - k) ** 3, q = t > 0.6 ? 1 - ((t - 0.6) / 0.4) ** 2 : 1, m = Math.max(0.03, e * q); tip.x = a.x + (b.x - a.x) * m; tip.y = a.y + (b.y - a.y) * m; tip.z = a.z + (b.z - a.z) * m; s.shape(a, tip, o); } else if (rec.elapsed > next && t < 0.7) { next += 0.055; s.shape(a, b, o); }
        s.obj.material.uniforms.fade.value = whip ? 1 : 1 - Math.max(0, t - 0.35) / 0.65;
      },
      dispose: () => this.shapes.give('bolt', s),
    });
    if (!whip) this.fx.add({ kind: K.GLOW, ...b, size: 1 + radius * 7, life: life * 1.2, a: color });
  }

  // --------------------------------------------------------------------- feixe
  createBeam({ color = '#3fa9ff', coreColor = '#e6f7ff' } = {}) {
    const s = this.shapes.take('beam', coreColor, color);
    let alive = true, next = 0;
    const beam = {
      group: s.group,
      update: (start, end, o = {}) => {
        s.update(start, end, o);
        const { width = 1, time = 0, alpha = 1 } = o;
        this.glowAt(end, color, 9, 40 * alpha, 0.2);
        if (time < next) return;
        next = time + 0.06; // boca do feixe e a ponta, que estoura sem parar
        this.fx.add({ kind: K.STAR, x: end.x, y: end.y, z: end.z, size: width * rand(1.0, 1.5), life: 0.13, rot: Math.random() * TAU, a: coreColor, b: color });
        this.fx.add({ kind: K.ORB, x: start.x, y: start.y, z: start.z, size: width * 0.95, end: width * 0.8, life: 0.1, a: coreColor, b: color });
        this.fx.add({ kind: K.RING, x: end.x, y: end.y, z: end.z, size: width * 2.1, life: 0.24, a: '#ffffff', b: color, param: 0.25 });
      },
      dispose: () => { if (!alive) return; alive = false; this.beams.delete(beam); this.shapes.give('beam', s); },
    };
    this.beams.add(beam);
    return beam;
  }

  // laço que liga dois pontos enquanto durar (cipós do agarrão)
  tether({ color = '#2f9e45', coreColor = '#9be35a', radius = 0.1, bend = 0.5 } = {}) {
    const s = this.shapes.take('bolt', coreColor, color), o = { radius, jitter: bend, branches: 0, whip: true };
    let alive = true;
    this.group.add(s.obj);
    const t = {
      update: (a, b) => s.shape(a, b, o),
      dispose: () => { if (!alive) return; alive = false; this.beams.delete(t); this.shapes.give('bolt', s); },
    };
    this.beams.add(t);
    return t;
  }

  _addTimed(rec) {
    rec.maxLife = rec.life;
    rec.elapsed = 0;
    this.group.add(rec.obj);
    this.timed.push(rec);
  }

  update(dt) {
    this.fx.update(dt);
    if (this.glow) { const g = this.glow; g.t += dt; const k = Math.max(0, 1 - g.t / g.life); this.light.intensity = g.power * k * k; if (!k) this.glow = null; }
    for (let i = this.timed.length - 1; i >= 0; i--) {
      const rec = this.timed[i];
      rec.elapsed += dt;
      rec.update(rec, Math.min(1, rec.elapsed / rec.maxLife), dt);
      if (rec.elapsed >= rec.maxLife) { this.group.remove(rec.obj); rec.dispose(); this.timed.splice(i, 1); }
    }
  }

  clear() {
    this.glow = null; this.light.intensity = 0;
    for (const rec of this.timed) { this.group.remove(rec.obj); rec.dispose(); }
    this.timed.length = 0;
    this.fx.clear();
    for (const beam of [...this.beams]) beam.dispose();
  }
}
