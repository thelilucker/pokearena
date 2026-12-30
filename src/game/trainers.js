// Treinadores à beira da quadra, um de cada lado, escolhidos em trainer-cast.js.
// A figura procedural mantém aparência e reações se o modelo não carregar.
import * as THREE from 'three';
import { createOutlineMaterial, createOutlineMesh, toonGradient } from './world-anime.js';
import { loadTrainerModel, cloneTrainerScene, normalizeTrainerScene } from './trainer-models.js';
import { applyBody } from './trainer-body.js';
import { TrainerBody } from './trainer-moves.js';
import { CAST, DEFAULT_TRAINERS } from './trainer-cast.js';

// quem está em cada lado agora; `color` é a cor do lado, `name` muda com a escolha
export const TRAINERS = {
  player: { name: 'Red', z: 27.4, color: '#40d6c4', skin: '#8d5a3c', hair: '#27305e', coat: '#1f9c94', trim: '#ffb347', legs: '#2b2f4a', boots: '#f1e4c8' },
  rival: { name: 'Chase', z: -27.4, color: '#e85460', skin: '#e6b48e', hair: '#e9e6f2', coat: '#8f2440', trim: '#2a2433', legs: '#3a3442', boots: '#1f1b28' },
};

export const PODIUM = 0;
const JOINTS = ['y', 'lean', 'twist', 'nod', 'turn', 'lx', 'lz', 'le', 'rx', 'rz', 're', 'll', 'rl'];
const REST = { y: 0, lean: 0, twist: 0, nod: 0, turn: 0, lx: 0.05, lz: 0.14, le: -0.2, rx: 0.05, rz: -0.14, re: -0.2, ll: 0, rl: 0 };

// Cada reação devolve a pose no instante t (segundos). dur em segundos.
const MOVES = {
  // aponta para o rival, com passo à frente
  command: { dur: 1.5, prio: 2, pose: (t) => (t < 0.16
    ? { twist: -0.55, rx: 0.7, re: -1.5, lean: -0.1 }
    : { twist: 0.42, lean: 0.2, rx: -1.62, re: 0, rz: -0.05, lx: 0.45, le: -0.9, ll: -0.5, rl: 0.35, nod: -0.08 }) },
  // varre o braço esquerdo de fora para dentro
  sweep: { dur: 1.35, prio: 2, pose: (t) => {
    const k = Math.min(1, t / 0.4);
    return { twist: 0.6 - 1.1 * k, lean: 0.12, lx: -1.45, lz: 1.5 - 1.6 * k, le: 0, rx: 0.3, re: -1.2, rl: -0.35, ll: 0.3 };
  } },
  // ergue as duas mãos: golpes de área, cura e reforço
  raise: { dur: 1.5, prio: 2, pose: (t) => ({ lean: -0.12, nod: -0.25, lx: -2.7, rx: -2.7, lz: 0.35, rz: -0.35, le: -0.2, re: -0.2, y: 0.05 * Math.sin(t * 20) }) },
  // ordem máxima: recolhe os braços e explode para a frente
  special: { dur: 2.05, prio: 4, pose: (t) => (t < 0.5
    ? { lean: 0.35, y: -0.12, lx: -0.7, rx: -0.7, le: -2.1, re: -2.1, ll: -0.4, rl: -0.4 }
    : { lean: 0.1, y: 0.03 * Math.sin(t * 34), lx: -1.6, rx: -1.6, lz: 0.22, rz: -0.22, le: 0, re: 0, ll: -0.45, rl: 0.4, nod: -0.15 }) },
  cheer: { dur: 1.25, prio: 1, pose: (t) => ({ y: Math.abs(Math.sin(t * 7)) * 0.16, rx: -2.8, re: -0.6 - 0.6 * Math.sin(t * 14), lx: -0.6, le: -1.8, nod: -0.15 }) },
  // leva a mão à cabeça e recua
  hurt: { dur: 1.25, prio: 1, pose: (t) => ({ lean: -0.22, nod: 0.3, turn: 0.25 * Math.sin(t * 16), rx: -2.25, rz: 0.25, re: -1.9, lx: -0.5, lz: 0.5, le: -0.8, rl: 0.35 }) },
  hold: { dur: 1.1, prio: 1, pose: () => ({ y: -0.05, lx: -1.25, rx: -1.25, lz: -0.45, rz: 0.45, le: -1.1, re: -1.1, lean: -0.08 }) },
  win: { dur: Infinity, prio: 9, pose: (t) => ({ y: Math.abs(Math.sin(t * 5.4)) * 0.32, lx: -2.9, rx: -2.9, lz: 0.35, rz: -0.35, le: -0.25, re: -0.25, nod: -0.3 }) },
  lose: { dur: Infinity, prio: 9, pose: (t) => ({ y: -0.04, lean: 0.32, nod: 0.6 + Math.sin(t * 1.4) * 0.05, lx: -0.2, rx: -0.2, lz: 0.03, rz: -0.03 }) },
};

function buildFigure(def, isRival) {
  const root = new THREE.Group();
  const outline = createOutlineMaterial(0.014, 0x1a1226);
  const mats = new Map();
  const mat = (color) => {
    if (!mats.has(color)) mats.set(color, new THREE.MeshToonMaterial({ color, gradientMap: toonGradient(3, 0.42) }));
    return mats.get(color);
  };
  const add = (parent, geo, color, p = [0, 0, 0], s = [1, 1, 1], r = [0, 0, 0]) => {
    const m = new THREE.Mesh(geo, mat(color));
    m.position.set(...p); m.scale.set(...s); m.rotation.set(...r);
    m.castShadow = true;
    parent.add(m);
    m.updateMatrix();
    parent.add(createOutlineMesh(m, outline));
    return m;
  };
  const pivot = (parent, x, y, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const ball = new THREE.SphereGeometry(1, 18, 12);
  const limb = new THREE.CapsuleGeometry(1, 2, 4, 10);
  const tube = new THREE.CylinderGeometry(0.72, 1, 1, 14);
  const spike = new THREE.ConeGeometry(1, 1, 7);
  const box = new THREE.BoxGeometry(1, 1, 1);

  const hips = pivot(root, 0, 0.92);
  const legs = [1, -1].map((s) => {
    const l = pivot(hips, 0.12 * s, 0);
    add(l, limb, def.legs, [0, -0.36, 0], [isRival ? 0.085 : 0.115, 0.17, isRival ? 0.085 : 0.115]);
    add(l, box, def.boots, [0, -0.83, 0.05], [0.17, 0.18, 0.34]);
    return l;
  });
  const torso = pivot(hips, 0, 0.02);
  add(torso, tube, def.coat, [0, 0.3, 0], [0.25, 0.6, 0.17]);
  add(torso, box, def.trim, [0, 0.03, 0], [0.42, 0.1, 0.3]);
  if (isRival) {
    // casaco longo aberto atrás e cachecol
    add(torso, tube, def.coat, [0, -0.26, -0.05], [0.33, 0.6, 0.2]);
    add(torso, ball, '#d9c27a', [0, 0.62, 0.02], [0.17, 0.08, 0.15]);
    add(torso, box, '#d9c27a', [0.1, 0.4, -0.2], [0.11, 0.5, 0.04], [0.15, 0, 0.12]);
  } else {
    // jaqueta curta com gola alta e faixa cruzada
    add(torso, ball, def.trim, [0, 0.6, 0], [0.18, 0.09, 0.16]);
    add(torso, box, def.trim, [0, 0.32, 0.005], [0.07, 0.66, 0.38], [0, 0, 0.6]);
  }
  const arms = [1, -1].map((s) => {
    const sh = pivot(torso, 0.26 * s, 0.54);
    add(sh, limb, def.coat, [0, -0.14, 0], [0.068, 0.085, 0.068]);
    const el = pivot(sh, 0, -0.3);
    add(el, limb, isRival ? def.coat : def.skin, [0, -0.13, 0], [0.055, 0.08, 0.055]);
    add(el, ball, isRival ? def.trim : def.skin, [0, -0.31, 0], [0.065, 0.08, 0.055]);
    return { sh, el };
  });
  const head = pivot(torso, 0, 0.68);
  add(head, ball, def.skin, [0, 0.17, 0], [0.175, 0.2, 0.175]);
  for (const s of [1, -1]) {
    add(head, ball, '#1b1526', [0.066 * s, 0.17, 0.158], [0.021, 0.036, 0.014]);
    add(head, box, def.hair, [0.066 * s, 0.235, 0.162], [0.06, 0.014, 0.02], [0, 0, (isRival ? 0.25 : 0.1) * s]);
  }
  add(head, ball, def.hair, [0, 0.23, -0.035], [0.196, 0.18, 0.185]);
  if (isRival) {
    for (let i = 0; i < 6; i++) add(head, spike, def.hair, [-0.13 + i * 0.052, 0.36, -0.03 - (i % 2) * 0.05], [0.06, 0.2, 0.06], [-0.35, 0, 0.35 - i * 0.14]);
  } else {
    // coque alto preso com argola e uma mecha lateral
    add(head, ball, def.hair, [0, 0.45, -0.08], [0.1, 0.1, 0.1]);
    add(head, tube, def.trim, [0, 0.37, -0.07], [0.075, 0.04, 0.075]);
    add(head, spike, def.hair, [0.15, 0.1, 0.09], [0.045, 0.26, 0.045], [Math.PI, 0, 0]);
  }
  return { root, hips, torso, head, arms, legs };
}

class Trainer {
  constructor(side) {
    this.def = TRAINERS[side];
    this.group = new THREE.Group();
    this.group.position.set(0, 0, this.def.z);
    this.fig = buildFigure(this.def, side === 'rival');
    this.fig.root.scale.setScalar(2.35 * (3.60 / 6.8));
    this.fig.root.position.y = PODIUM;
    this.group.add(this.fig.root);

    // Sem pedestal: os treinadores ficam apoiados diretamente no piso da arena.

    this.pose = { ...REST };
    this.move = null;
    this.t = 0;
    this.phase = side === 'rival' ? 2 : 0;
    this.yaw = side === 'rival' ? 0 : Math.PI;
    this.focus = new THREE.Vector3();

    this.shown = true;
    this.throwT = null; // instante do arremesso da entrada, ou null fora dela
    this.front = side === 'rival' ? 0 : Math.PI; // P1 olha para -Z e P2 para +Z
    this.models = {}; // corpos já montados, por treinador
    this.set(DEFAULT_TRAINERS[side]);
  }

  // troca o treinador deste lado; devolve quando ele estiver em cena
  async set(id) {
    this.id = id;
    this.def.name = CAST[id].name;
    try {
      this.models[id] ||= await buildTrainer(id, this.front);
      if (this.id !== id) return; // escolheram outro enquanto carregava
      this.model?.wrapper.removeFromParent();
      this.model = this.models[id];
      this.model.body.low = false;
      this.group.add(this.model.wrapper);
      this.fig.root.visible = false;
    } catch (err) { console.warn(`[PokéArena] não foi possível carregar o treinador ${id}`, err); }
  }

  get realModel() { return this.model?.wrapper; }
  get body() { return this.model?.body; }

  play(name) {
    const m = MOVES[name];
    if (!m) return;
    const cur = this.move;
    // reações menores não cortam uma ordem que ainda está sendo dada
    if (cur && cur.prio > m.prio && this.t < this.dur * 0.7) return;
    // golpes em sequência não recomeçam a mesma reação do zero
    if (cur === m && this.t < 0.45) return;
    this.move = m;
    this.t = 0;
    this.dur = this.body?.play(name) ?? m.dur;
    if (m.dur === Infinity) this.dur = Infinity;
  }

  reset() { this.move = null; this.t = 0; this.focus.set(0, 0, 0); if (this.body) this.body.low = false; }

  update(time, dt, camera) {
    this.t += dt;
    if (this.move && this.t >= this.dur) this.move = null;
    const w = time * 2 + this.phase;
    const idle = { y: Math.sin(w) * 0.012, twist: Math.sin(w * 0.35) * 0.08, lx: -0.12, le: -0.55, rx: -0.12, re: -0.55, lz: 0.26, rz: -0.26, turn: Math.sin(w * 0.23) * 0.12 };
    const target = this.move ? this.move.pose(this.t) : idle;
    const k = 1 - Math.exp(-(this.move ? 17 : 8) * dt);
    const p = this.pose;
    for (const j of JOINTS) p[j] += ((target[j] ?? REST[j]) - p[j]) * k;

    const f = this.fig;
    f.hips.position.y = 0.92 + p.y;
    f.torso.rotation.set(p.lean, p.twist, 0);
    f.head.rotation.set(p.nod, p.turn - p.twist * 0.7, 0);
    f.arms[0].sh.rotation.set(p.lx, 0, p.lz); f.arms[0].el.rotation.x = p.le;
    f.arms[1].sh.rotation.set(p.rx, 0, p.rz); f.arms[1].el.rotation.x = p.re;
    f.legs[0].rotation.x = p.ll; f.legs[1].rotation.x = p.rl;

    const yaw = Math.atan2(this.focus.x, this.focus.z - this.def.z);
    this.yaw += Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)) * (1 - Math.exp(-5 * dt));
    f.root.rotation.y = this.yaw;

    // some quando a câmera encosta, para não tapar a luta
    if (camera) {
      const c = camera.position;
      this.group.visible = this.shown && (Math.hypot(c.x, c.z - this.def.z) > 5.5 || this.throwT !== null);
    }

    if (this.model) {
      if (this.throwT !== null) { applyBody(this.realModel, this.body.scrub(this.throwT, dt, time), this.body.front, time, 0, 0.5); return; }
      this.body.update(dt, time, !!this.move, Math.atan2(Math.sin(this.yaw - this.body.front), Math.cos(this.yaw - this.body.front)));
    }
  }
}

// modelo na altura certa, virado para a frente e pronto para se mover
export async function buildTrainer(id, front) {
  const cast = CAST[id], wrapper = normalizeTrainerScene(cloneTrainerScene(await loadTrainerModel(id)), cast.height, cast.cane);
  wrapper.userData.cape = cast.cape;
  wrapper.userData.restY = 0.02;
  wrapper.rotation.y = front;
  const holder = new THREE.Group(); // o corpo é medido em relação ao chão
  holder.add(wrapper);
  return { wrapper, body: new TrainerBody(wrapper, cast, front) };
}

export function createTrainers(scene) {
  const list = { player: new Trainer('player'), rival: new Trainer('rival') };
  scene.add(list.player.group, list.rival.group);
  return {
    list,
    react(side, move) { list[side]?.play(move); },
    set(side, id) { return list[side].set(id); },
    // o Pokémon está quase caindo: o treinador espera mais tenso
    setLow(side, low) { if (list[side].body) list[side].body.low = low; },
    // arremesso da cutscene de entrada no instante t; null devolve o controle às reações
    throwAt(side, t) { list[side].throwT = t; },
    reset() { list.player.reset(); list.rival.reset(); },
    setStone() {},
    // no menu eles já aparecem ao lado dos lutadores: os da arena saem de cena
    show(on) { for (const t of Object.values(list)) if (t.shown !== on) t.group.visible = t.shown = on; },
    focus(player, rival) {
      list.player.focus.set(player.x * 0.4 + rival.x * 0.6, 0, player.z * 0.4 + rival.z * 0.6);
      list.rival.focus.set(rival.x * 0.4 + player.x * 0.6, 0, rival.z * 0.4 + player.z * 0.6);
    },
    update(time, dt, camera) { list.player.update(time, dt, camera); list.rival.update(time, dt, camera); },
  };
}
