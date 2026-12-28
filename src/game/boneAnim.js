import * as THREE from 'three';
import { clamp } from './utils.js';
import { BODY_TYPES, resolveBodyType } from './animVariants.js';
import { playTrack, poseVictim, unshell } from './choreo.js';
import { poseQuadruped } from './quadPoses.js';
import { restLife } from './idle-life.js';
import { runGait, settleGait, planSteps, AIRBORNE } from './gaits.js';
import { buildSolver, solveBody } from './body-solver.js';
import { runQuirk, setupQuirk } from './quirks.js';
import { attackOf, castOf, castWeights, legRoom, poseAttack } from './attacks.js';
import { styleOf } from './styles.js';

// ---------------------------------------------------------------------------
// Animação procedural por ossos (Pikachu, Charmander e Squirtle) e camada
// aditiva sobre os clipes do Bulbasaur. As rotações são aplicadas em torno dos
// eixos do personagem (frente = +Z, esquerda = +X, cima = +Y), relativas à pose
// de repouso capturada na criação do modelo.
//   - pitch (X): + inclina para frente / joga membro pendurado para trás
//   - yaw   (Y): + gira para a esquerda
//   - roll  (Z): + levanta o braço esquerdo / abaixa o direito
//
// O rig também calcula em `out` o deslocamento/inclinação/escala do corpo
// inteiro (aplicado em actor.js) para dar peso, inércia e impacto. Ossos
// secundários (caudas, orelhas e gavinhas) usam molas amortecidas com atraso,
// impulso pela aceleração do corpo e overshoot — o "overlapping action" que dá
// vida aos movimentos. As poses de golpe são coreografadas em antecipação →
// chicote no hitTime → follow-through → recuperação.
// ---------------------------------------------------------------------------

const TAU = Math.PI * 2;
const smooth = (t) => {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
};

// sobe rápido e desce devagar (impacto) ou o contrário (recuperação)

const _euler = new THREE.Euler();
const _qd = new THREE.Quaternion();
const _qp = new THREE.Quaternion();
const _ql = new THREE.Quaternion();

// chaves de metadados que podem viver junto do mapa de ossos (rig.body etc.)
const BODY_META_KEYS = new Set(['body', 'archetype', 'bodyType', 'quadruped']);

export function buildBoneRig(visual, map, meshRoot, opts = {}) {
  visual.updateMatrixWorld(true);
  const index = new Map();
  const list = [];
  // percurso pré-order garante que o pai sempre tem índice menor que o filho
  meshRoot.traverse((o) => {
    if (!o.isBone) return;
    const parent = o.parent;
    const parentRestQ = new THREE.Quaternion();
    if (parent) parent.getWorldQuaternion(parentRestQ);
    index.set(o, list.length);
    list.push({
      bone: o,
      restLocal: o.quaternion.clone(),
      parentRestQ,
      parentIdx: parent && index.has(parent) ? index.get(parent) : -1,
    });
  });

  const idx = (name) => {
    if (!name) return -1;
    const b = meshRoot.getObjectByName(name);
    return b && index.has(b) ? index.get(b) : -1;
  };
  const parts = {};
  const missing = [];
  // arquetipo de corpo: def.body / rig.body ('biped' padrao ou 'quadruped')
  const bodyInfo = resolveBodyType(map || {}, opts.body);
  for (const [key, val] of Object.entries(map || {})) {
    if (BODY_META_KEYS.has(key)) continue;
    if (Array.isArray(val)) {
      parts[key] = val.map(idx).filter((i) => i >= 0);
      // lista vazia = parte não usada de propósito (ex.: Squirtle sem coluna)
      if (val.length && parts[key].length === 0) missing.push(key);
    } else {
      parts[key] = idx(val);
      if (parts[key] < 0) missing.push(key);
    }
  }
  const n = list.length;
  const additive = !!opts.additive;

  // ossos secundários: alvo das molas (cauda, orelhas, gavinhas)
  const springCfg = [];
  const tails = parts.tails || [];
  tails.forEach((bi, pos) => {
    if (bi < 0) return;
    const depth = pos % 8;
    springCfg.push({
      i: bi, k: 168 - depth * 16, c: 12 - depth * 0.95,
      gx: 0.011, gy: 0.011, gz: 0.004, cap: 1.35,
    });
  });
  const ears = parts.ears || [];
  ears.forEach((bi, pos) => {
    if (bi < 0) return;
    const depth = pos % 3;
    springCfg.push({
      i: bi, k: 250 - depth * 35, c: 14 - depth * 0.8,
      gx: 0.012, gy: 0.007, gz: 0.022, cap: 0.95,
    });
  });
  const feelers = parts.feelers || [];
  feelers.forEach((bi, pos) => {
    if (bi < 0) return;
    const depth = pos % 10;
    springCfg.push({
      i: bi, k: 118 - depth * 6.5, c: 5.0 - depth * 0.26,
      gx: 0.014, gy: 0.012, gz: 0.006, cap: 1.7,
    });
  });
  // pétalas, topetes e velas são firmes: balançam pouco (style.soft)
  const soft = styleOf(opts.id).soft ?? 1;
  if (soft !== 1) for (const cfg of springCfg) if (!tails.includes(cfg.i)) { cfg.gx *= soft; cfg.gy *= soft; cfg.gz *= soft; cfg.cap *= soft; cfg.kick = soft; }
  // cauda e orelhas arrastam e assentam; não ficam balançando sozinhas
  for (const cfg of springCfg) { cfg.c = 2 * Math.sqrt(cfg.k); cfg.gx *= 0.4; cfg.gy *= 0.4; cfg.gz *= 0.4; cfg.cap *= 0.6; }
  const springSet = new Map();
  for (const cfg of springCfg) springSet.set(cfg.i, cfg);

  const rig = {
    list, parts, missing, n, additive,
    style: styleOf(opts.id), height: opts.height || 1.9,
    // arquétipo usado para escolher a coreografia (biped vs quadruped)
    body: bodyInfo.body, bodySource: bodyInfo.source,
    springCfg, springSet,
    curQ: Array.from({ length: n }, () => new THREE.Quaternion()),
    deltas: new Float32Array(n * 3),
    // deltas suavizados: evitam saltos entre estados e dão peso natural ao corpo
    smoothDeltas: new Float32Array(n * 3),
    springPos: new Float32Array(n * 3),
    springVel: new Float32Array(n * 3),
    smoothInit: false,
    // deslocamento/inclinação/escala do corpo inteiro (aplicado em actor.js)
    out: { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, sx: 1, sy: 1, sz: 1 },
    // memória de transições: pouso, salto, dano direcional, curva e misturas
    runBlend: 0, dirX: 0, dirZ: 1, dashBlend: 0, landTimer: 0, landPower: 1, jumpTimer: 0, stanceBlend: 0,
    hitTimer: 0, hitSide: 0, hitBack: 1, hitPower: 1, hitKick: 0,
    lastGrounded: true, prevVy: 0, lastHitStun: 0, lastYaw: null,
    // inércia de movimento (inclinação por aceleração)
    prevVx: null, prevVz: null, accFwd: 0, accLat: 0, accUp: 0, prevVyF: 0,
    bodyAcc: { x: 0, y: 0, z: 0 },
    // cambalhota de arremesso
    tumbleActive: false, tumbleAngle: 0, tumbleSpeed: 0, tumbleDir: -1,
    // memória de estado para transições suaves
    lastGuard: false, guardKick: 0, lastDash: false, dashKick: 0,
    lastChannel: false, castKick: 0, prevActionId: null, actT: 0,
    velDeltas: new Float32Array(n * 3), soft: null,
  };
  // ossos que as poses movem: só eles entram na suavização. Quanto mais longe do
  // tronco, mais o osso atrasa. Nenhum passa do ponto: passar e voltar parece borracha.
  const lag = { spine: 1, hips: 1, neck: 0.94, head: 0.88, armL: 0.96, armR: 0.96, foreL: 0.84, foreR: 0.84, handL: 0.74, handR: 0.74, jaw: 1.2, wings: 0.9 };
  setupQuirk(rig, opts.id);
  rig.soft = Object.entries(parts).flatMap(([key, v]) => [v].flat().filter((i) => i >= 0 && !springSet.has(i)).map((i) => ({ k: i * 3, w: lag[key] ?? 1, z: 1 })));
  if (!additive) rig.solverData = buildSolver(rig, meshRoot, visual, { quad: bodyInfo.body === BODY_TYPES.QUADRUPED, fours: opts.gait === 'bound', wings: rig.style.wings, width: rig.style.width, pad: rig.style.pad, height: opts.height }, opts.solverData);
  return rig;
}

function applyDeltas(rig, deltas = rig.deltas, baseLocals = null) {
  const { list, curQ } = rig;
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    const k = i * 3;
    const x = deltas[k], y = deltas[k + 1], z = deltas[k + 2];
    const qP = e.parentIdx >= 0 ? curQ[e.parentIdx] : e.parentRestQ;
    const rest = baseLocals ? baseLocals[i] : e.restLocal;
    if (x === 0 && y === 0 && z === 0) {
      e.bone.quaternion.copy(rest);
      curQ[i].copy(qP).multiply(rest);
    } else {
      _euler.set(x, y, z, 'YXZ');
      _qd.setFromEuler(_euler);
      _qp.copy(qP).invert();
      _ql.copy(_qp).multiply(_qd).multiply(qP);
      e.bone.quaternion.copy(rest).premultiply(_ql);
      curQ[i].copy(qP).multiply(e.bone.quaternion);
    }
  }
}

// devolve todos os ossos do rig aditivo à pose de repouso antes do mixer
export function resetBoneRig(rig) {
  if (!rig) return;
  for (const e of rig.list) e.bone.quaternion.copy(e.restLocal);
}

const _baseLocals = [];
function applyRig(rig, deltas) {
  if (!rig.additive) { applyDeltas(rig, deltas); return; }
  // captura as rotações locais atuais (pose do clipe já aplicada pelo mixer)
  const { list } = rig;
  for (let i = 0; i < list.length; i++) {
    if (!_baseLocals[i]) _baseLocals[i] = new THREE.Quaternion();
    _baseLocals[i].copy(list[i].bone.quaternion);
  }
  applyDeltas(rig, deltas, _baseLocals);
}

function flushBones(rig, actor, dt) {
  const target = rig.deltas;
  const { reach, foreGain = reach } = rig.style;
  if (reach !== 1) {
    for (const [name, gain] of [['armL', reach], ['armR', reach], ['foreL', foreGain], ['foreR', foreGain], ['handL', foreGain], ['handR', foreGain]]) {
      const i = rig.parts[name] * 3;
      if (i >= 0) { target[i] *= gain; target[i + 1] *= gain; target[i + 2] *= gain; }
    }
  }
  const sd = rig.smoothDeltas;
  const n = rig.n;
  if (!rig.smoothInit) {
    sd.set(target);
    rig.springPos.set(target);
    rig.springVel.fill(0);
    rig.smoothInit = true;
    applyRig(rig, sd);
    return;
  }
  // antecipação, impacto e reação respondem rápido; repouso assenta devagar
  let rate = 18;
  if (rig.getUp > 0) rate = 13;
  else if (actor.dead) rate = 10;
  else if (rig.tumbleActive) rate = 36;
  else if (actor.victory) rate = 24;
  else if (actor.hitStun > 0.02) rate = 46;
  else if (actor.dash) rate = 46;
  else if (actor.action) {
    const pr = actor.action.dur ? clamp(actor.action.time / actor.action.dur, 0, 1) : 0;
    rate = pr < 0.36 ? 44 : pr < 0.72 ? 32 : 20;
  } else if (actor.channel) rate = 28;
  else if (actor.guardFlash > 0.01) rate = 46;
  else if (actor.airMove || actor.cinematic) rate = 34;
  else if (!actor.grounded) rate = 26;
  else if ((actor.moveVel?.lengthSq?.() || 0) > 0.4) rate = 30;
  else if (rig.stanceBlend > 0.05) rate = 22;
  const dtc = Math.max(dt, 1 / 240);
  if (rig.additive) {
    const k = 1 - Math.exp(-rate * dtc);
    for (const q of rig.soft) for (let a = q.k; a < q.k + 3; a++) sd[a] += (target[a] - sd[a]) * k;
  } else {
    // segunda ordem com amortecimento crítico: arranca macio e assenta sem balançar
    const vel = rig.velDeltas, sub = dtc > 0.012 ? 2 : 1, h = dtc / sub;
    for (const q of rig.soft) {
      const om = rate * 1.35 * q.w, c = 2 * q.z * om, w2 = om * om;
      for (let a = q.k; a < q.k + 3; a++) {
        let v = vel[a], p = sd[a];
        for (let s = 0; s < sub; s++) { v = (v + w2 * (target[a] - p) * h) / (1 + c * h + w2 * h * h); p += v * h; }
        vel[a] = v; sd[a] = p;
      }
    }
  }
  if (rig.quirk) for (const i of rig.quirk.bones) for (let a = i * 3; a < i * 3 + 3; a++) sd[a] = target[a];
  // ------------------------------------------- molas dos ossos secundários
  const acc = rig.bodyAcc;
  const steps = dtc > 0.022 ? 2 : 1;
  const h = dtc / steps;
  for (let c = 0; c < rig.springCfg.length; c++) {
    const cfg = rig.springCfg[c];
    const k3 = cfg.i * 3;
    // forças externas (inércia do corpo): cauda/orelha/gavinha ficam para trás
    const dx = clamp(-acc.z * cfg.gx, -1.5, 1.5);
    const dy = clamp(acc.x * cfg.gy, -1.5, 1.5);
    const dz = clamp(acc.x * cfg.gz + acc.y * cfg.gz * 0.6, -1.5, 1.5);
    const kick = cfg.kick ?? 1, tufts = [target[k3] * kick, target[k3 + 1] * kick, target[k3 + 2] * kick];
    const force = [dx, dy, dz];
    for (let a = 0; a < 3; a++) {
      let p = rig.springPos[k3 + a];
      let v = rig.springVel[k3 + a];
      const t = tufts[a] + force[a];
      for (let s = 0; s < steps; s++) {
        const acl = cfg.k * (t - p) - cfg.c * v;
        v += acl * h;
        p += v * h;
      }
      const lim = cfg.cap;
      if (p > lim) { p = lim; if (v > 0) v *= -0.25; }
      else if (p < -lim) { p = -lim; if (v < 0) v *= -0.25; }
      if (Math.abs(v) > 40) v = Math.sign(v) * 40;
      rig.springPos[k3 + a] = p;
      rig.springVel[k3 + a] = v;
      if (!rig.additive) sd[k3 + a] = p;
    }
  }
  if (rig.additive) {
    // no rig aditivo as molas escrevem direto em sd
    for (let c = 0; c < rig.springCfg.length; c++) {
      const k3 = rig.springCfg[c].i * 3;
      sd[k3] = rig.springPos[k3];
      sd[k3 + 1] = rig.springPos[k3 + 1];
      sd[k3 + 2] = rig.springPos[k3 + 2];
    }
  }
  if (!rig.additive) settleOut(rig, actor, dtc);
  applyRig(rig, sd);
  if (!rig.additive) solveBody(rig, actor, dtc);
}

// O corpo inteiro também não pula de uma pose para outra: segue o alvo com
// atraso curto. Giros completos são comparados módulo 2π.
const OUT_KEYS = ['x', 'y', 'z', 'rx', 'ry', 'rz', 'sx', 'sy', 'sz'];
function settleOut(rig, actor, dt) {
  const out = rig.out, now = rig.outNow || (rig.outNow = { ...out });
  out.sx = out.sy = out.sz = 1; // o corpo tem volume fixo: não estica nem achata
  rig.getUp = Math.max(0, (rig.getUp || 0) - dt);
  const rate = rig.getUp > 0 ? 11 : actor.airMove || actor.cinematic ? 60 : actor.hitStun > 0.02 || actor.action || actor.dash ? 42 : actor.grounded ? 22 : 30;
  // caiu no meio de uma cambalhota: termina de se endireitar em torno do tronco
  if (rig.righting) {
    const th = rig.righting *= Math.exp(-11 * dt);
    if (Math.abs(th) < 0.02) rig.righting = 0;
    out.rx += th; out.y += 0.82 * (1 - Math.cos(th)); out.z -= 0.82 * Math.sin(th);
  }
  const loose = rig.tumbleActive || rig.righting;
  const k = 1 - Math.exp(-rate * dt);
  for (const q of OUT_KEYS) {
    let diff = out[q] - now[q];
    if (q[0] === 'r') diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    if (loose && 'yzrx'.includes(q)) { now[q] = out[q]; continue; }
    now[q] += diff * k;
    out[q] = now[q];
  }
  if (rig.solver) out.y -= rig.solver.sink;
}

// aplica um impulso instantâneo nas molas (ex.: impacto, pouso, golpe)
function kickSprings(rig, x, y, z) {
  for (let c = 0; c < rig.springCfg.length; c++) {
    const cfg = rig.springCfg[c];
    const k3 = cfg.i * 3;
    const w = clamp(cfg.k / 200, 0.3, 1.2) * (cfg.kick ?? 1);
    rig.springVel[k3] += x * w * 2.4;
    rig.springVel[k3 + 1] += y * w * 2.4;
    rig.springVel[k3 + 2] += z * w * 2.4;
  }
}

// Camada aditiva (modelos com clipes, ex.: Bulbasaur): mantém apenas molas e
// acentos permitidos por estado, para não brigar com a pose do mixer.
function applyAdditiveMask(rig, actor, action) {
  if (!rig.additive) return;
  const d = rig.deltas;
  const out = rig.out;
  const atkCast = action?.type === 'attack' || action?.type === 'cast' || !!actor.channel;
  const allow = actor.hitStun > 0.02 || actor.guardActive || actor.guardBreakTimer > 0
    || actor.dash || atkCast;
  if (!allow) {
    for (let i = 0; i < rig.n; i++) {
      if (rig.springSet.has(i)) continue;
      d[i * 3] = d[i * 3 + 1] = d[i * 3 + 2] = 0;
    }
  } else if (atkCast) {
    // não briga com o clipe: acentos mais suaves sobre a animação original
    const sc = actor.channel ? 0.5 : (action?.type === 'cast' ? 0.55 : 0.45);
    for (let i = 0; i < rig.n; i++) {
      if (rig.springSet.has(i)) continue;
      d[i * 3] *= sc; d[i * 3 + 1] *= sc; d[i * 3 + 2] *= sc;
    }
  }
  out.x = out.y = out.z = out.rx = out.ry = out.rz = 0;
  out.sx = out.sy = out.sz = 1;
}

export function animateBones(rig, actor, dt = 1 / 60) {
  const P = rig.parts;
  const d = rig.deltas;
  d.fill(0);
  rig.stagger = 0; rig.plantOk = false; rig.foursBlend = 0;
  const add = (i, x = 0, y = 0, z = 0) => {
    if (i === undefined || i < 0) return;
    const k = i * 3;
    d[k] += x; d[k + 1] += y; d[k + 2] += z;
  };
  const spine = P.spine || [];
  const addSpine = (x = 0, y = 0, z = 0) => {
    const n = spine.length;
    if (!n) return;
    if (n === 1) { add(spine[0], x, y, z); return; }
    for (let i = 0; i < n; i++) {
      const w = i === 0 ? 0.42 : i === n - 1 ? 0.58 : 0.34;
      add(spine[i], x * w, y * w, z * w);
    }
  };
  // quadril: move pernas, cauda e base do tronco (quando o esqueleto separa)
  const hips = P.hips ?? -1;
  const head = P.head ?? -1;
  const neck = P.neck ?? -1;
  const jaw = P.jaw ?? -1;
  let jawTarget = 0;
  const armL = P.armL ?? -1, armR = P.armR ?? -1;
  const foreL = P.foreL ?? -1, foreR = P.foreR ?? -1;
  const handL = P.handL ?? -1, handR = P.handR ?? -1;
  const thighL = P.thighL ?? -1, thighR = P.thighR ?? -1;
  const shinL = P.shinL ?? -1, shinR = P.shinR ?? -1;
  const footL = P.footL ?? -1, footR = P.footR ?? -1;
  const tails = P.tails || [];
  const ears = P.ears || [];
  const feelers = P.feelers || [];

  const sin = Math.sin;
  const cos = Math.cos;
  const t = (actor.battle?.time || 0) + (rig.phase || 0);
  const dtc = Math.max(dt, 1 / 240);
  const grounded = actor.grounded;
  const action = actor.action;
  const out = rig.out;
  const vel = actor.moveVel;

  // ------------------------------------------- memória de transições / impulsos
  out.x = out.y = out.z = out.rx = out.ry = out.rz = 0;
  out.sx = out.sy = out.sz = 1;
  const prevGrounded = rig.lastGrounded ?? true;
  if (grounded && !prevGrounded && rig.prevVy < -2) {
    // pouso mais pesado (de arremesso/queda alta) afunda mais e demora mais
    rig.landTimer = 0.28;
    rig.landPower = clamp(1 + (-rig.prevVy - 8.5) * 0.04, 1, 1.85);
    kickSprings(rig, -0.9 * rig.landPower, 0, 0);
    const ex = (actor.extVel?.x || 0), ez = (actor.extVel?.z || 0);
    const cy = Math.cos(actor.yaw ?? 0), sy = Math.sin(actor.yaw ?? 0);
    kickSprings(rig, 0, 0.6 * clamp(cy * ex - sy * ez, -3, 3) * 0.25, 0);
  }
  if (!grounded && prevGrounded && (actor.vy || 0) > 1.2) {
    rig.jumpTimer = 0.26;
    kickSprings(rig, -0.8, 0, 0);
  }
  if (rig.shelled && !actor.airMove && !actor.cinematic) unshell(rig);
  rig.lastGrounded = grounded;
  rig.prevVy = actor.vy || 0;
  rig.landTimer = Math.max(0, rig.landTimer - dtc);
  rig.jumpTimer = Math.max(0, rig.jumpTimer - dtc);
  if (grounded && rig.tumbleActive) { rig.tumbleActive = false; rig.righting = Math.atan2(Math.sin(rig.tumbleAngle), Math.cos(rig.tumbleAngle)); rig.tumbleAngle = 0; }

  // postura de luta (só em batalha; no lobby/retratos fica a pose de descanso)
  const wantStance = !actor.showcase && !actor.dead && !actor.cinematic;
  rig.stanceBlend += ((wantStance ? 1 : 0) - rig.stanceBlend) * (1 - Math.exp(-12 * dtc));

  // transições que geram impulso nas molas
  if (actor.guardActive && !rig.lastGuard) kickSprings(rig, 0.3, 0, 0);
  rig.lastGuard = !!actor.guardActive;
  if (actor.dash && !rig.lastDash) kickSprings(rig, -0.5, 0, -0.8);
  rig.lastDash = !!actor.dash;
  if (actor.channel && !rig.lastChannel) kickSprings(rig, -0.6, 0, 0);
  rig.lastChannel = !!actor.channel;
  if (action && rig.prevActionId !== action) {
    rig.prevActionId = action;
    rig.actT = 0;
    if (action.type === 'attack') {
      const side = action.step === 0 ? 1 : -1;
      kickSprings(rig, -0.3, side * 1.4, 0);
    } else if (action.type === 'cast') {
      kickSprings(rig, -0.4, 0, -0.5);
    }
  } else if (!action) rig.prevActionId = null;
  const actT = rig.actT = (action ? (rig.actT || 0) + dtc : 0);
  if (action?.type === 'attack' && action.hitTime && actT - dtc < action.hitTime && actT >= action.hitTime) {
    const side = action.step === 0 ? 1 : (action.step === 1 ? -1 : 0);
    kickSprings(rig, -0.5, side * 1.8, 0.4);
  }

  // reação de dano: guarda o lado e o "para trás" do empurrão no espaço local
  const hsNow = actor.hitStun || 0;
  if (hsNow > 0.02 && (rig.lastHitStun || 0) <= 0.02) {
    rig.hitTimer = 0.42;
    let side = 0, back = 1;
    if (actor.hitDir) {
      const cy = Math.cos(actor.yaw ?? 0), sy = Math.sin(actor.yaw ?? 0);
      side = clamp(cy * actor.hitDir.x - sy * actor.hitDir.z, -1, 1);
      back = clamp(-(sy * actor.hitDir.x + cy * actor.hitDir.z), -1, 1);
    }
    rig.hitSide = side;
    rig.hitBack = back;
    rig.hitPower = actor.hitPower || 1;
    kickSprings(rig, -0.8 * rig.hitPower, side * 2.0 * rig.hitPower, 0.5 * back);
  }
  rig.lastHitStun = hsNow;
  rig.hitTimer = Math.max(0, rig.hitTimer - dtc);

  // velocidade de giro (para inclinar o corpo na curva)
  let turn = 0;
  const yawNow = actor.yaw ?? 0;
  if (rig.lastYaw == null) rig.lastYaw = yawNow;
  else {
    let dyaw = yawNow - rig.lastYaw;
    dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
    rig.lastYaw = yawNow;
    turn = clamp(dyaw / dtc, -10, 10);
  }

  // velocidade decomposta no referencial do personagem (frente/ESQ)
  const vx = vel ? vel.x : 0, vz = vel ? vel.z : 0;
  const spd2 = vx * vx + vz * vz;
  const syaw = Math.sin(yawNow), cyaw = Math.cos(yawNow);
  const sp = Math.sqrt(spd2);
  const invSp = sp > 1e-4 ? 1 / sp : 0;
  const dirX = (vx * cyaw - vz * syaw) * invSp, dirZ = (vx * syaw + vz * cyaw) * invSp;
  // direção suavizada: virar no meio da corrida não troca a passada de repente
  const dk = 1 - Math.exp(-13 * dtc);
  if (rig.runBlend < 0.05) { rig.dirX = dirX; rig.dirZ = dirZ; } else if (sp > 0.6) { rig.dirX += (dirX - rig.dirX) * dk; rig.dirZ += (dirZ - rig.dirZ) * dk; }
  const localX = rig.dirX; // + = esquerda
  const localZ = rig.dirZ; // + = frente

  // inércia: aceleração suavizada ao longo do olhar, lateral e vertical
  if (rig.prevVx === null) { rig.prevVx = vx; rig.prevVz = vz; rig.prevVyF = actor.vy || 0; }
  const dvx = (vx - rig.prevVx) / dtc, dvz = (vz - rig.prevVz) / dtc;
  const vyNow = actor.vy || 0;
  const dvy = (vyNow - rig.prevVyF) / dtc;
  rig.prevVx = vx; rig.prevVz = vz; rig.prevVyF = vyNow;
  const aF = clamp(dvx * syaw + dvz * cyaw, -70, 70);
  const aL = clamp(dvx * cyaw - dvz * syaw, -70, 70);
  const aV = clamp(dvy, -85, 85);
  const ak = 1 - Math.exp(-10 * dtc);
  rig.accFwd += (aF - rig.accFwd) * ak;
  rig.accLat += (aL - rig.accLat) * ak;
  rig.accUp += (aV - rig.accUp) * ak;
  rig.bodyAcc.x = rig.accLat;
  rig.bodyAcc.y = rig.accUp;
  rig.bodyAcc.z = rig.accFwd;
  const leanF = clamp(rig.accFwd * 0.00095, -0.055, 0.09);
  const leanL = clamp(-rig.accLat * 0.00115, -0.09, 0.09);

  // mistura parado ↔ corrida: entra rápido, sai mais suave (frenagem)
  const runningNow = grounded && spd2 > 0.4 && !action && !actor.dash && !actor.channel
    && actor.guardBreakTimer <= 0 && !actor.guardActive && hsNow <= 0.02;
  rig.runBlend += ((runningNow ? 1 : 0) - rig.runBlend) * (1 - Math.exp(-(runningNow ? 13 : 8) * dtc));
  if (rig.runBlend < 0.01) rig.runBlend = 0;
  // andar em guarda ou preparando um golpe: passos curtos por baixo da pose
  const flies = AIRBORNE.has(rig.gait), walking = grounded && spd2 > 0.4 && !runningNow && !actor.dash && !actor.dead && !actor.cinematic
    && hsNow <= 0.02 && actor.guardBreakTimer <= 0 && action?.type !== 'attack';
  rig.walkBlend = (rig.walkBlend || 0) + ((walking ? 1 : 0) - (rig.walkBlend || 0)) * (1 - Math.exp(-(walking ? 18 : 12) * dtc));
  if (rig.walkBlend < 0.01) rig.walkBlend = 0;
  if (walking && !flies) planSteps(rig, { phi: actor.runPhase || 0, amp: clamp(sp / (actor.char?.speed || 8.4) + 0.25, 0.4, 0.9), localX, localZ, wF: 0 });
  if (walking && flies) {
    const T = rig.gaitTarget || (rig.gaitTarget = { y: 0, rx: 0, rz: 0 });
    T.y = (rig.lift ?? 0.4) * 0.55; T.rx = 0.10 * localZ; T.rz = -0.16 * localX;
  }
  if (rig.step) rig.step.w = flies ? 0 : Math.max(rig.runBlend, rig.walkBlend);
  // pés presos ao chão, menos quando a própria pose os tira de lá
  rig.plantOk = grounded && !actor.dead && (!actor.cinematic || actor.cinematic.plant) && !rig.hover
    && !(action?.type === 'attack' && action.step === 2 && !attackOf(rig.style.attack, 2)?.w) && action?.kind !== 'spinAoe'
    && !(flies && (runningNow || walking));
  rig.plantFree = !!(actor.dash || actor.victory);
  runQuirk(rig, actor, dtc, add);
  const dashNow = actor.dash ? 1 : 0;
  rig.dashBlend += (dashNow - rig.dashBlend) * (1 - Math.exp(-(dashNow ? 26 : 13) * dtc));

  // ------------------------------------- postura de luta (base para poses)
  // Base de luta: joelho da frente dobrado, pé esquerdo à frente, tronco
  // levemente voltado (ombro esquerdo na frente), guarda viva com a mão
  // esquerda à frente e a direita junto ao queixo.
  const style = rig.style, G = style.guard;
  const addStance = (mul = 1, legs = 1, arms = 1) => {
    if (mul <= 0.001) return;
    const l = mul * legs, a = mul * arms;
    addSpine((0.04 + style.lean) * mul, -0.10 * mul, 0);
    add(head, (style.head - 0.4 * style.lean) * mul, 0.09 * mul, 0);
    if (hips >= 0) add(hips, 0, 0.05 * mul, 0);
    // braço líder (esquerdo) adiantado; o de trás (direito) recolhido
    add(armL, G.aL[0] * a, G.aL[1] * a, G.aL[2] * a);
    add(foreL, G.fL[0] * a, G.fL[1] * a, G.fL[2] * a);
    if (handL >= 0) add(handL, -0.1 * a);
    add(armR, G.aR[0] * a, G.aR[1] * a, -G.aR[2] * a);
    add(foreR, G.fR[0] * a, G.fR[1] * a, -G.fR[2] * a);
    if (handR >= 0) add(handR, -0.1 * a);
    tails.forEach((ti, k) => add(ti, (0.06 + 0.02 * k) * mul, 0.04 * mul, 0));
    ears.forEach((ei) => add(ei, 0.03 * mul, 0, 0));
    rig.stagger = Math.max(rig.stagger, style.stagger * l);
    out.y -= style.crouch * rig.height * mul;
    out.rx += 0.3 * style.lean * mul;
  };

  // curva natural da cauda de quem tem uma cauda comprida e fina
  style.tail?.forEach((v, k) => { if (tails[k] >= 0) add(tails[k], v + 0.05 * sin(t * 1.5 - k * 0.8), 0.10 * sin(t * 1.15 - k * 0.7), 0); });

  // --------------------------- quadrúpedes: coreografia própria (quadPoses.js)
  // A base bípede (respiração/postura) não é aplicada: o arquétipo quadrupede
  // tem postura, locomoção (galope/passada lateral/recuo), guarda, golpes,
  // habilidades, dano, KO, cambalhota e variantes de pulo próprios.
  if (rig.body === BODY_TYPES.QUADRUPED) {
    poseQuadruped(rig, actor, {
      add, addSpine, out, t, grounded, action, sp, spd2, localX, localZ, leanF, leanL, turn, dtc, cyaw, syaw,
    });
    if (!rig.additive) settleGait(rig, out, dtc, runningNow || (walking && flies));
    applyAdditiveMask(rig, actor, action);
    if (actor.showcase) restLife(rig, actor, { add, addSpine, out }, true);
    flushBones(rig, actor, dt);
    return;
  }

  // ------------------------------------------------------- base: respiração
  const br = sin(t * 1.7);
  const sway = sin(t * 0.62);
  const calm = (!action && !actor.dash && !actor.channel && actor.hitStun <= 0 && grounded && spd2 <= 0.4) ? 1 : 0.25;
  const armBreath = sin(t * 1.7 - 0.5);
  addSpine(0.016 * br * calm, 0.02 * sway * calm, 0.011 * sin(t * 0.74) * calm);
  add(head, -0.02 * br * calm, 0.05 * sway * calm, 0);
  add(armL, 0.025 * armBreath * calm, 0, 0.02 * br * calm);
  add(armR, 0.022 * sin(t * 1.7 - 0.5) * calm, 0, -0.02 * br * calm);
  add(foreL, (-0.04 - 0.025 * br) * calm);
  add(foreR, (-0.04 - 0.02 * sin(t * 1.7 - 0.5)) * calm);
  tails.forEach((ti, k) => {
    add(ti, 0.02 * sin(t * 1.0 - k * 0.4), 0.085 * sin(t * 1.0 - k * 0.45), 0);
  });
  ears.forEach((ei, k) => {
    add(ei, 0.018 * sin(t * 1.1 + (k % 3) * 0.3), 0, 0);
  });
  feelers.forEach((fi, k) => {
    add(fi, 0.02 * sin(t * 1.1 - k * 0.3), 0.04 * sin(t * 0.9 - k * 0.3), 0);
  });

  // --------------------------------------------------------------- nocaute
  if (actor.dead) {
    addSpine(-0.08, 0, 0);
    add(head, -0.15, 0, 0);
    add(armL, 0.1, 0, 0.55);
    add(armR, 0.1, 0, -0.55);
    add(foreL, -0.15);
    add(foreR, -0.15);
    add(thighL, -0.25, 0, 0.12);
    add(shinL, 0.35);
    add(thighR, -0.1, 0, -0.12);
    add(shinR, 0.2);
    tails.forEach((ti, k) => add(ti, 0, 0.1 * sin(t * 3 - k * 0.6), 0));
    jawTarget = 0.2;
    flushBones(rig, actor, dt);
    return;
  }

  // -------------------------------------------------------------- cutscene
  if (actor.cinematic) {
    const c = actor.cinematic;
    jawTarget = c.role === 'attacker' ? playTrack(rig, c.track, c.time, { add, addSpine, out }) : poseVictim(rig, c, { add, addSpine, out });
    if (jaw >= 0) add(jaw, jawTarget, 0, 0);
    flushBones(rig, actor, dt);
    return;
  }

  // ------------------------------------------------------ comemoração (K.O.)
  if (!actor.victory) rig.victoryT = 0;
  if (actor.victory && grounded) {
    // ergue os braços, segura a pose e respira fundo
    const vt = rig.victoryT = (rig.victoryT || 0) + dtc, rise = smooth(vt / 0.55), pump = 0.5 - 0.5 * cos(t * 2.6), wig = sin(t * 1.3);
    addStance(0.4, 0.6, 0);
    addSpine(-0.14 * rise - 0.04 * pump, 0.06 * wig, 0.03 * wig);
    add(head, -0.20 * rise - 0.04 * pump, 0.08 * wig, 0);
    add(armL, -1.75 * rise - 0.10 * pump, 0, 0.55 * rise);
    add(armR, -1.75 * rise - 0.10 * pump, 0, -0.55 * rise);
    add(foreL, -0.45 * rise - 0.18 * pump);
    add(foreR, -0.45 * rise - 0.18 * pump);
    tails.forEach((ti, k) => add(ti, 0.12 * rise, 0.16 * sin(t * 2.6 - k * 0.5), 0));
    out.y -= 0.012 * pump;
    jawTarget = 0.22 * rise + 0.08 * pump;
    flushBones(rig, actor, dt);
    return;
  }

  if (actor.guardBreakTimer > 0) {
    // ------------------------------------------------ guarda quebrada
    const k = clamp(actor.guardBreakTimer / 1.2, 0, 1);
    const wob = sin(t * 22) * 0.035 * k;
    addSpine(-0.28 * k, 0.05 * wob, 0.06 * wob);
    add(head, -0.26 * k, 0, 0);
    add(armL, 0.48 * k, 0, 0.62 * k + wob);
    add(armR, 0.48 * k, 0, -0.62 * k - wob);
    add(foreL, -0.3 * k);
    add(foreR, -0.3 * k);
    add(thighL, -0.2 * k, 0, 0.08);
    add(shinL, 0.36 * k);
    add(thighR, 0.16 * k, 0, -0.08);
    add(shinR, 0.2 * k);
    tails.forEach((ti, k2) => add(ti, -0.05 * k, 0.16 * sin(t * 9 + k2 * 0.5) * k, 0));
    out.y -= 0.06 * k;
    jawTarget = 0.26 * k;
    flushBones(rig, actor, dt);
    return;
  }

  if (actor.guardActive) {
    // ------------------------------------------------------ guarda alta
    const breathe = sin(t * 5.4) * 0.02;
    // impacto aparado: encolhe atrás dos braços e treme de leve
    const gf = clamp((actor.guardFlash || 0) / 0.2, 0, 1);
    const hitK = 1 - Math.pow(1 - gf, 2);
    const jolt = 0;
    addStance(0.1, 0.35, 0.05);
    addSpine(0.2 - 0.2 * hitK, 0.02 * sin(t * 3.5), jolt);
    add(head, 0.14 - 0.1 * hitK, 0, 0);
    // antebracos erguidos a frente do rosto, cotovelos altos e fechados
    // (pose de bloqueio classica: leitura clara mesmo de perfil)
    add(armL, -0.55 + breathe - 0.1 * hitK, -0.93 - 0.06 * hitK, 1.0 + 0.08 * hitK);
    add(armR, -0.55 - breathe - 0.1 * hitK, 0.93 + 0.06 * hitK, -1.0 - 0.08 * hitK);
    add(foreL, -0.35 - 0.22 * hitK);
    add(foreR, -0.35 - 0.22 * hitK);
    if (handL >= 0) add(handL, -0.15);
    if (handR >= 0) add(handR, -0.15);
    // base escavada: joelhos dobrados até onde a perna permite; andando, quem manda
    // nas pernas é a passada
    const low = legRoom(rig), still = 1 - rig.walkBlend, bob = rig.walkBlend * Math.abs(cos(actor.runPhase || 0));
    add(thighL, (-0.42 - 0.1 * hitK) * low * still, 0, 0.12);
    add(shinL, (0.68 + 0.18 * hitK) * low * still);
    add(thighR, (0.20 + 0.16 * hitK) * low * still, 0, -0.12);
    add(shinR, (0.5 + 0.2 * hitK) * low * still);
    if (walking) {
      const q = actor.runPhase || 0;
      addSpine(0, 0.07 * cos(q), -0.05 * localX);
      add(head, 0, -0.06 * cos(q), 0.03 * localX);
    }
    if (walking && flies) for (const [th, sh] of [[thighL, shinL], [thighR, shinR]]) { add(th, 0.40); add(sh, 0.55); }
    tails.forEach((ti, k) => add(ti, -0.04 - 0.14 * hitK + 0.04 * sin(t * 2.4 + k), 0.05 * sin(t * 2.2 + k), 0));
    ears.forEach((ei, k) => add(ei, 0.05 - 0.08 * hitK, 0, 0.03 * sin(t * 3 + k)));
    out.z -= 0.15 * hitK * low;
    out.y -= (0.07 + 0.05 * hitK) * low - 0.014 * bob;
    out.rx += (0.05 - 0.09 * hitK) * low;
    jawTarget = 0.07 + 0.1 * hitK;
    flushBones(rig, actor, dt);
    return;
  }

  // ------------------------------------- arremesso: cambalhota no ar
  if (!grounded && (actor.launched || 0) > 0.001) {
    if (!rig.tumbleActive) {
      rig.tumbleActive = true;
      rig.tumbleAngle = 0;
      // estima o tempo restante de voo para completar ~1 volta ao pousar
      const vy0 = Math.max(actor.vy || 0, 0);
      const y0 = Math.max(actor.pos?.y || 0, 0);
      const g = 30;
      const tAir = (vy0 + Math.sqrt(vy0 * vy0 + 2 * g * y0)) / g;
      rig.tumbleSpeed = TAU / clamp(tAir, 0.34, 0.95);
      rig.tumbleDir = (rig.hitBack ?? 1) >= -0.15 ? -1 : 1; // empurrado p/ trás = mortal p/ trás
    }
    rig.tumbleAngle += rig.tumbleDir * rig.tumbleSpeed * dtc;
    const th = rig.tumbleAngle;
    const h = 0.82;
    const prog = clamp(Math.abs(th) / TAU, 0, 1);
    // gira em torno do centro do corpo (não dos pés)
    out.rx += th;
    out.y += h * (1 - cos(th));
    out.z += -h * sin(th);
    const fl = sin(t * 26);
    // encolhe no meio do giro e abre antes de tocar o chão
    const tuck = sin(clamp(prog, 0, 1) * Math.PI);
    addSpine(-0.16 - 0.30 * tuck, 0.4 * sin(th), 0.16 * sin(th * 0.5));
    add(head, -0.22 - 0.12 * tuck, 0.14, 0);
    add(armL, -1.1 - 0.5 * tuck + 0.3 * fl * (1 - tuck), 0, 0.55 + 0.3 * tuck);
    add(armR, -1.1 - 0.5 * tuck - 0.3 * fl * (1 - tuck), 0, -0.55 - 0.3 * tuck);
    add(foreL, -0.35 - 0.8 * tuck - 0.16 * fl);
    add(foreR, -0.35 - 0.8 * tuck + 0.16 * fl);
    add(thighL, -0.55 - 0.75 * tuck + 0.2 * fl, 0, 0.14);
    add(shinL, 0.5 + 0.7 * tuck);
    add(thighR, -0.4 - 0.7 * tuck - 0.2 * fl, 0, -0.14);
    add(shinR, 0.75 + 0.7 * tuck);
    tails.forEach((ti, k) => add(ti, 0.12 + 0.1 * sin(t * 20 + k), 0.14 * sin(t * 18 + k), 0));
    ears.forEach((ei) => add(ei, 0.22 + 0.08 * fl, 0, 0));
    jawTarget = 0.28;
    flushBones(rig, actor, dt);
    return;
  }

  if (actor.dash) {
    // ------------------------------------------------ investida / esquiva
    const dsh = actor.dash;
    const dp = dsh.dur ? clamp((dsh.time || 0) / dsh.dur, 0, 1) : 0.3;
    const ability = dsh.ability;
    const enter = smooth(clamp(dp / 0.22, 0, 1));
    const exit = 1 - smooth(clamp((dp - 0.72) / 0.28, 0, 1));
    const push = enter * exit;
    const cyc = dp * Math.PI * (ability ? 3.4 : 2.2);
    const cs = sin(cyc);
    if (ability) {
      // golpe de investida: corpo esticado, braço/garra cortante à frente
      const slash = ability.vfx === 'fireSlash';
      addSpine(0.34 + 0.12 * push, -0.22 * push, 0.06 * cs * push);
      add(head, -0.28 - 0.04 * push, 0.32 * push, 0);
      add(armL, -1.25 * push + 0.25 * cs, 0, -0.45 * push);
      add(foreL, -0.25 * push);
      add(armR, 0.95 + 0.2 * push, 0, -0.25 - 0.2 * push);
      add(foreR, -0.45 - 0.2 * push);
      add(thighL, -0.75 * push + 0.25 * cs, 0, 0.06);
      add(shinL, 0.35 * push);
      add(thighR, 0.62 * push - 0.25 * cs, 0, -0.06);
      add(shinR, 0.42 + 0.2 * cs);
      add(footR, 0.32);
      tails.forEach((ti, k) => add(ti, -0.02 + 0.06 * push, 0.16 * push + 0.07 * sin(cyc * 1.5 + k), 0));
      ears.forEach((ei) => add(ei, 0.28 * push, 0, 0));
      out.z += 0.28 * push;
      out.y += 0.06 * push;
      out.rx += 0.2 * push;
      out.sy *= 1 - 0.07 * push;
      out.sx *= 1 + 0.03 * push;
      out.sz *= 1 + (slash ? 0.11 : 0.07) * push;
    } else {
      // esquiva: finta baixa, tronco inclinado na direção e braços para trás
      const side = dsh.dir ? (dsh.dir.x * cyaw - dsh.dir.z * syaw) : 0; // + = esquerda
      const dirLean = clamp(-side, -1, 1) * 0; // inclinação lateral fica por conta de out.rz
      const fwd = dsh.dir ? (dsh.dir.x * syaw + dsh.dir.z * cyaw) : 1;
      addSpine(0.26 + 0.1 * push, fwd < -0.3 ? 0.7 : -0.25 * Math.sign(side || 1), 0);
      add(head, -0.18, fwd < -0.3 ? 0.6 : 0, 0);
      add(armL, 0.85 + 0.2 * push, 0, 0.3 + 0.12 * push);
      add(armR, 0.85 + 0.2 * push, 0, -0.3 - 0.12 * push);
      add(foreL, -0.45 - 0.15 * push);
      add(foreR, -0.45 - 0.15 * push);
      add(thighL, 0.28 + 0.36 * cs, 0, 0.1);
      add(shinL, 0.5 - 0.32 * cs);
      add(thighR, -0.5 - 0.36 * cs, 0, -0.1);
      add(shinR, 0.85 + 0.32 * cs);
      add(footR, 0.18);
      tails.forEach((ti, k) => add(ti, 0.14 + 0.06 * push, 0.09 * sin(cyc * 1.6 + k), 0));
      ears.forEach((ei) => add(ei, 0.22 * push, 0, 0));
      // integra inclinação lateral na direção da esquiva
      const latLean = clamp(side, -1, 1) * -0.32 * push; // mover p/ esquerda (side +) → rz +
      out.z += 0.18 * push * fwd;
      out.y += 0.03 * push;
      out.rx += 0.14 * push * fwd;
      out.rz += -clamp(side, -1, 1) * 0.34 * push;
      out.sy *= 1 - 0.05 * push;
      out.sx *= 1 + 0.03 * push;
      out.sz *= 1 + 0.08 * push;
      void dirLean; void latLean;
    }
    jawTarget = ability ? 0.22 * push + 0.05 : 0.1 * push;
    flushBones(rig, actor, dt);
    return;
  }

  if (actor.channel) {
    // ---------------------------------------------------------- canalização
    const ch = actor.channel;
    const ctime = ch.time || 0;
    const firingNow = ctime >= ch.chargeTime;
    const elev = Math.asin(clamp(ch.dir?.y || 0, -1, 1));
    
    if (!firingNow) {
      // carga: recolhe a energia junto ao corpo, joelhos dobram, corpo treme
      const ck = smooth(clamp(ctime / Math.max(0.05, ch.chargeTime), 0, 1));
      addStance(0.25, 0.8, 0.1);
      addSpine(-0.12 * ck, 0.16 * ck, 0);
      add(head, 0.06 * ck, -0.12 * ck, 0);
      add(armL, 0.35 * ck, 0.2 * ck, 0.42 - 0.15 * ck);
      add(armR, 0.35 * ck, -0.2 * ck, -0.42 + 0.15 * ck);
      add(foreL, -1.45 * ck);
      add(foreR, -1.45 * ck);
      add(thighL, -0.36 * ck, 0, 0.12);
      add(shinL, 0.62 * ck);
      add(thighR, 0.3 * ck, 0, -0.12);
      add(shinR, 0.46 * ck);
      tails.forEach((ti, k) => add(ti, 0.12 * ck, 0.06 * sin(t * 9 + k), 0));
      out.y -= 0.07 * ck;
      out.w = 0;
    } else {
      const aim = -elev * 0.6;
      // recuo do disparo nos primeiros instantes + tremor contínuo do feixe
      const ft = ctime - ch.chargeTime;
      const kick = clamp(ft / 0.16, 0, 1);
      const recoil = (1 - kick) * (1 - kick);
      addStance(0.14, 0.5, 0.1);
      addSpine(0.12 + aim * 0.45 - 0.14 * recoil, 0.05, 0);
      add(head, -0.08 + aim * 0.5, -0.04, 0);
      add(armL, -1.32 + aim - 0.16 * recoil, 0.06, 0.3 + 0.06 * recoil);
      add(armR, -1.32 + aim - 0.16 * recoil, -0.06, -0.3 - 0.06 * recoil);
      add(foreL, -0.2 + 0.22 * recoil);
      add(foreR, -0.2 + 0.22 * recoil);
      // base de tiro: perna da frente flexionada, de trás esticada
      add(thighL, -0.42, 0, 0.14);
      add(shinL, 0.62);
      add(footL, -0.2);
      add(thighR, 0.34, 0, -0.14);
      add(shinR, 0.16);
      add(footR, 0.12);
      tails.forEach((ti, k) => add(ti, 0.14 + 0.08 * recoil, 0.09 * sin(t * 11 + k * 0.6), 0));
      ears.forEach((ei, k) => add(ei, 0.1 + 0.1 * recoil, 0, 0.04 * sin(t * 14 + k)));
      out.z -= 0.11 * recoil;
      out.y -= 0.035;
      out.rx -= 0.07 * recoil;
      out.sy *= 1 - 0.02 * recoil;
    }
  } else if (action?.type === 'attack' && attackOf(style.attack, action.step)?.w) {
    // combo próprio da espécie (attacks.js)
    addStance(0.35, 1, 0.3);
    jawTarget = poseAttack(rig, attackOf(style.attack, action.step), clamp(action.time / action.dur, 0, 1), clamp((action.hitTime ?? action.dur * 0.32) / action.dur, 0.14, 0.62), { add, addSpine, out });
  } else if (action?.type === 'attack') {
    // ----------------------------------------------------------- combo básico
    const pr = clamp(action.time / action.dur, 0, 1);
    const hp = clamp((action.hitTime ?? action.dur * 0.32) / action.dur, 0.14, 0.62);
    if (action.step === 2) {
      // finalizador giratório: encolhe para carregar, explode abrindo os
      // braços durante o giro (o giro do corpo inteiro fica em actor.js),
      // sobe junto com a onda de choque e aterrissa encolhendo
      const coil = 1 - smooth(clamp(pr / 0.14, 0, 1));
      const up = smooth(clamp((pr - 0.04) / 0.16, 0, 1));
      const down = 1 - smooth(clamp((pr - 0.72) / 0.16, 0, 1));
      const land = smooth(clamp((pr - 0.72) / 0.1, 0, 1)) * (1 - smooth(clamp((pr - 0.92) / 0.08, 0, 1)));
      const spinK = up * down;
      addStance(0.16, 0.5 * coil + 0.3 * land, 0.2);
      // agacha na cargas
      addSpine(0.1 * coil - 0.06 * spinK + 0.16 * land, 0.18 * coil - 0.25 * spinK, 0);
      add(head, -0.05 * coil + 0.04 * spinK, 0.2 * spinK, 0);
      // braço esquerdo estendido como lâmina girando; direito recolhido
      add(armL, -0.2 - 0.3 * coil, 0, 1.22 * spinK + 0.2 * coil);
      add(foreL, -0.12 - 0.5 * coil + 0.25 * land);
      add(armR, -0.45 * spinK + 0.3 * coil, 0, -0.95 * spinK - 0.25 * coil);
      add(foreR, -0.4 - 0.75 * spinK - 0.3 * land);
      if (handL >= 0) add(handL, -0.2 * spinK);
      // perna de apoio flexionada, perna livre recolhida no giro
      add(thighL, -0.34 * spinK - 0.35 * coil - 0.25 * land, 0, 0.1);
      add(shinL, 0.3 * spinK + 0.45 * coil + 0.5 * land);
      add(footL, -0.15 * land);
      add(thighR, 0.28 * spinK + 0.2 * coil - 0.3 * land, 0, -0.12);
      add(shinR, 0.55 * spinK + 0.3 * coil + 0.45 * land);
      add(footR, 0.16);
      tails.forEach((ti, k) => add(ti, 0.06 * spinK + 0.04 * k * coil - 0.02 * land,
        spinK * 0.24 * Math.sin(t * 26 + k * 0.8) + spinK * 0.14 * (k % 2 ? 1 : -1), 0));
      ears.forEach((ei, k) => add(ei, -0.16 * spinK + 0.1 * coil, 0, (k % 2 ? -0.18 : 0.18) * spinK));
      out.y += 0.12 * spinK - 0.09 * land - 0.04 * coil;
      out.rx += -0.04 * spinK + 0.06 * land + 0.05 * coil;
      out.sy *= 1 + 0.04 * spinK - 0.05 * land - 0.02 * coil;
      out.sx *= 1 - 0.02 * spinK + 0.04 * land;
      out.sz *= 1 - 0.015 * spinK + 0.03 * land;
    } else {
      const side = action.step === 0 ? 1 : -1; // 0 = braço esquerdo; 1 = direito
      const wp = clamp(pr / hp, 0, 1);
      const ap = clamp((pr - hp) / Math.max(1e-3, 1 - hp), 0, 1);
      // antecipação (pico ~40% do pré-golpe), chicote acelerado até o hitTime
      const wind = sin(clamp(wp / 0.86, 0, 1) * Math.PI) * (1 - 0.2 * wp);
      const strike = Math.pow(clamp((wp - 0.42) / 0.58, 0, 1), 1.55);
      const rec = smooth(clamp(ap / 0.8, 0, 1));
      const over = sin(clamp(ap / 0.55, 0, 1) * Math.PI) * (1 - 0.3 * ap);
      const act = strike * (1 - rec);
      const wound = wind * (1 - 0.72 * strike);
      const twist = side * (0.58 * wound - 1.08 * act - 0.17 * over);
      const upper = action.step === 1; // gancho ascendente do braço direito
      const jit = 0;
      addStance(0.14, 0.45, 0.18);
      addSpine(0.15 * act + 0.06 * over - 0.07 * wound - (upper ? 0.08 * act : 0), twist, -side * 0.09 * act + jit);
      add(head, 0.05 * act - 0.04 * wound - 0.02 * over - (upper ? 0.1 * act : 0), -twist * 0.68, side * 0.05 * act);
      if (hips >= 0) add(hips, 0.03 * wound - 0.05 * act, twist * 0.42, 0);
      // braço que golpeia
      const aArm = side > 0 ? armL : armR;
      const aFore = side > 0 ? foreL : foreR;
      const aHand = side > 0 ? handL : handR;
      const oArm = side > 0 ? armR : armL;
      const oFore = side > 0 ? foreR : foreL;
      if (!upper) {
        // jab/direto esquerdo: puxa o punho ao quadril e estende à frente
        add(aArm, 0.46 * wound - 1.44 * act - 0.2 * over, 0.16 * side * wound - 0.12 * side * act,
          side * (0.34 * wound + 0.26 * act + 0.12 * over));
        add(aFore, -1.45 * wound + 0.12 * act + 0.25 * over);
        if (aHand >= 0) add(aHand, -0.25 * act);
        add(oArm, -0.35 * wound + 0.42 * act + 0.1 * over, 0, -side * (0.2 * wound + 0.28 * act));
        add(oFore, -0.5 * wound - 0.65 * act - 0.1 * over);
      } else {
        // gancho ascendente direito: mergulha o ombro, sobe com o corpo
        add(aArm, 0.55 * wound - 1.72 * act - 0.16 * over, 0.14 * side * wound - 0.2 * side * act,
          side * (0.28 * wound + 0.55 * act + 0.12 * over));
        add(aFore, -1.25 * wound - 0.45 * act + 0.2 * over);
        if (aHand >= 0) add(aHand, -0.3 * act);
        add(oArm, -0.4 * wound + 0.52 * act + 0.12 * over, 0, -side * (0.18 * wound + 0.32 * act));
        add(oFore, -0.45 * wound - 0.55 * act - 0.1 * over);
      }
      // passada: perna oposta avança, de trás empurra e o quadril acompanha
      const fThigh = side > 0 ? thighR : thighL;
      const fShin = side > 0 ? shinR : shinL;
      const fFoot = side > 0 ? footR : footL;
      const bThigh = side > 0 ? thighL : thighR;
      const bShin = side > 0 ? shinL : shinR;
      const bFoot = side > 0 ? footL : footR;
      add(fThigh, -0.5 * act + 0.2 * wound, 0, -side * 0.08 * act);
      add(fShin, 0.46 * act - 0.1 * wound);
      add(fFoot, -0.14 * act);
      add(bThigh, 0.36 * act + 0.16 * wound, 0, side * 0.08 * act);
      add(bShin, 0.3 * act + 0.18 * over + 0.12 * wound);
      add(bFoot, 0.2 * act);
      tails.forEach((ti, k) => add(ti, 0.05 + 0.07 * over - 0.04 * wound,
        side * (0.42 * wound - 0.95 * act - 0.28 * over) * (1 - 0.08 * k) + 0.05 * sin(pr * 9 + k * 0.7), 0));
      ears.forEach((ei, k) => add(ei, 0.14 * act + 0.09 * over - 0.1 * wound, 0, side * 0.12 * act * (k % 2 ? 1 : -1)));
      // peso do corpo: mergulha na carga, avança e estica no golpe
      out.z += 0.14 * act + 0.08 * over - 0.06 * wound;
      out.x += side * (0.05 * act + 0.025 * wound);
      out.y += (upper ? 0.09 * act : 0.015 * act) - 0.04 * wound;
      out.rx += 0.1 * act + 0.055 * over - 0.05 * wound - (upper ? 0.08 * act : 0);
      out.rz += side * (0.08 * act + 0.035 * over - 0.025 * wound);
      out.sy *= 1 - 0.03 * act + 0.025 * wound + (upper ? 0.05 * act : 0);
      out.sx *= 1 + 0.02 * act - 0.012 * wound;
      out.sz *= 1 + 0.035 * act - 0.012 * wound;
    }
  } else if (action?.type === 'cast') {
    // ------------------------------------------------------------- habilidades
    if (action.kind === 'spinAoe') out.ry += smooth(clamp((action.time - (action.windup || 0) * 0.7) / 0.42, 0, 1)) * TAU;
    jawTarget = poseAttack(rig, castOf(action.kind, style.attack, false), 0, 1, { add, addSpine, out }, castWeights(action));
  } else if (actor.hitStun > 0) {
    // --------------------------------------------------------------- atordoado
    const hk = smooth(clamp((rig.hitTimer || 0) / 0.32, 0, 1)); // 1 no impacto → 0
    const k = clamp(actor.hitStun / 0.32, 0, 1);
    const side = rig.hitSide || 0;
    const back = rig.hitBack ?? 1;
    const backPos = Math.max(0, back);
    const power = clamp(rig.hitPower || 1, 0.7, 1.6);
    const env = clamp(Math.max(hk, k * 0.35) * power, 0, 1.45);
    const jit = 0;
    addStance(0.16, 0.45, 0);
    // tronco chicoteia para trás (ou para o lado) e a cabeça segue com atraso
    addSpine(-(0.26 + 0.24 * backPos) * env + jit, 0.28 * side * env, -0.3 * side * env);
    add(head, -(0.32 * backPos + 0.16 + 0.14 * Math.max(0, -back)) * env + jit, -0.2 * side * env, -0.16 * side * env);
    // braços abrem em reação ao empurrão
    add(armL, -0.4 * env * (1 - 0.5 * Math.max(0, side)), 0, (0.55 + 0.3 * side) * env);
    add(armR, -0.4 * env * (1 - 0.5 * Math.max(0, -side)), 0, -(0.55 - 0.3 * side) * env);
    add(foreL, -0.55 * env - 0.25 * hk * Math.max(0, side));
    add(foreR, -0.55 * env - 0.25 * hk * Math.max(0, -side));
    // pernas absorvem: uma sai do chão, a outra dobra
    add(thighL, (-0.26 - 0.14 * Math.max(0, side)) * env, 0, 0.06 + 0.07 * env);
    add(shinL, (0.4 + 0.12 * Math.max(0, side)) * env);
    add(footL, -0.14 * env);
    add(thighR, (0.2 - 0.16 * Math.max(0, -side)) * env, 0, -0.06 - 0.07 * env);
    add(shinR, (0.34 + 0.12 * Math.max(0, -side)) * env);
    add(footR, -0.08 * env);
    tails.forEach((ti, k2) => add(ti, (0.12 + 0.06 * backPos) * env, 0.24 * side * env + 0.05 * sin(t * 44 + k2), 0));
    ears.forEach((ei, k2) => add(ei, 0.2 * env, 0, (0.14 * side + 0.1 * (k2 % 2 ? 1 : -1) * env) * env));
    out.z -= 0.17 * back * env;
    out.x += 0.11 * side * env;
    out.y += (0.015 * env) - 0.035 * env * env;
    out.rx -= 0.13 * backPos * env;
    out.rz += -0.11 * side * env;
    out.sy *= 1 - 0.04 * env;
    out.sz *= 1 + 0.02 * env;
  } else if (!grounded && actor.airMove) {
    // pulo duplo próprio de cada Pokémon
    jawTarget = playTrack(rig, actor.airMove.def.keys, actor.airMove.t, { add, addSpine, out });
  } else if (!grounded) {
    // ------------------------------------------------------------------- pulo
    const rising = clamp((actor.vy || 0) / 9, -1, 1);
    const rise = Math.max(0, rising), fall = Math.max(0, -rising);
    const apex = clamp(1 - Math.abs(rising) * 1.6, 0, 1);
    const tuck = clamp(rise * 0.9 + apex * 0.5, 0, 1);
    const reach = fall;
    addStance(0.18, 0, 0.1);
    addSpine(0.04 - 0.12 * rise + 0.14 * fall, 0.08 * sin(t * 3), 0);
    add(head, -0.1 * rise + 0.1 * fall, 0, 0);
    // braços: sobem junto com o impulso e abrem para equilibrar na queda
    add(armL, -0.9 * rise - 0.2 * fall + 0.15 * apex, 0, 0.55 + 0.25 * rise + 0.35 * fall);
    add(armR, -0.9 * rise - 0.2 * fall + 0.15 * apex, 0, -0.55 - 0.25 * rise - 0.35 * fall);
    add(foreL, -0.7 * tuck - 0.3 * reach);
    add(foreR, -0.7 * tuck - 0.3 * reach);
    // pernas: uma recolhe no impulso, as duas estendem na descida
    add(thighL, -0.85 * tuck - 0.28 * reach, 0, 0.08);
    add(shinL, 1.1 * tuck + 0.32 * reach);
    add(footL, 0.22 * tuck);
    add(thighR, -0.35 * tuck - 0.22 * reach + 0.25 * rise, 0, -0.08);
    add(shinR, 0.8 * tuck + 0.36 * reach);
    add(footR, 0.2 * tuck);
    tails.forEach((ti, k) => add(ti, -0.2 * rise + 0.26 * fall, 0.09 * sin(t * 9 + k), 0));
    ears.forEach((ei, k) => add(ei, -0.26 * rise + 0.16 * fall, 0, 0.05 * sin(t * 8 + k)));
    // estica na subida/descida e encolhe no ápice
    out.sy *= 1 + 0.085 * rise + 0.035 * fall - 0.03 * apex;
    out.sx *= 1 - 0.04 * rise - 0.015 * fall + 0.02 * apex;
    out.sz *= 1 - 0.04 * rise - 0.015 * fall + 0.02 * apex;
    out.rx += 0.1 * rise - 0.06 * fall;

    // variante do pulo simples escolhida em battle.tryJump
    // 'impulso' e o base acima (braços sobem, um joelho recolhe); 'felino' e a passada de ar
    if (actor.jumpVariant === 'felino') {
      const k = clamp(rise * 0.85 + apex * 0.65, 0, 1) * (1 - 0.25 * fall);
      addSpine(0.14 * k, 0.2 * k, 0.04 * k);
      add(head, 0.05 * k, -0.18 * k, 0);
      add(armL, 0.62 * k, 0, -0.22 * k);
      add(foreL, 0.3 * k);
      add(armR, -0.45 * k, 0, 0.26 * k);
      add(foreR, -0.35 * k);
      add(thighL, 0.62 * k, 0, 0.05 * k);
      add(shinL, 0.3 * k);
      add(footL, -0.14 * k);
      add(thighR, -0.68 * k, 0, -0.05 * k);
      add(shinR, 0.42 * k);
      add(footR, 0.16 * k);
      if (hips >= 0) add(hips, 0, -0.08 * k, 0);
      tails.forEach((ti, k2) => add(ti, 0.16 * k, 0.12 * k * (k2 % 2 ? 1 : -1), 0));
      out.ry += 0.1 * k;
      out.rz += 0.05 * k;
      out.rx += 0.05 * k;
    }

  } else if (spd2 > 0.4) {
    // ---------------------------------------------------------------- locomoção
    // Mistura de três marchas conforme a direção local da velocidade:
    // frente (corrida), lado (passada lateral) e costas (recuo).
    const rb = 0.3 + 0.7 * rig.runBlend;
    const amp = clamp(sp / (actor.char?.speed || 8.4), 0.3, 1.18) * rb;
    const phi = actor.runPhase || 0;
    // quem voa ou flutua usa a mesma marcha em qualquer direção
    const free = AIRBORNE.has(rig.gait);
    const wF = free ? 1 : smooth(clamp((localZ - 0.2) / 0.35, 0, 1));
    const wB = free ? 0 : smooth(clamp((-localZ - 0.3) / 0.35, 0, 1));
    const wS = Math.max(0, 1 - wF - wB);

    planSteps(rig, { phi, amp, localX, localZ, wF });
    if (rig.gait === 'bound') rig.foursBlend = wF * rig.runBlend;
    // ---- corrida para frente
    if (wF > 0.001) {
      if (!free && rig.gait !== 'bound') addStance(wF * 0.25, 0, 0.5);
      runGait(rig, { a: amp * wF, phi, localX, localZ, turn, add, addSpine, out });
      // freada: sem comando de movimento e ainda deslizando → senta para trás
      const brk = (actor.moveDir && actor.moveDir.lengthSq() < 0.04 ? clamp((sp - 1.4) / 5, 0, 1) : 0) * wF;
      if (brk > 0.01) {
        out.rx -= 0.16 * brk; out.y -= 0.045 * brk;
        add(armL, 0.3 * brk, 0, 0.42 * brk); add(armR, 0.3 * brk, 0, -0.42 * brk);
        add(foreL, -0.2 * brk); add(foreR, -0.2 * brk);
        addSpine(-0.10 * brk); add(head, 0.12 * brk);
      }
    }

    // ---- passada lateral (encarando o oponente, desliza para o lado)
    if (wS > 0.001) {
      const al = amp * wS;
      const sL = localX >= 0 ? 1 : -1; // + = esquerda
      const q = phi * 1.05;
      const sn = sin(q);
      const cs = cos(q);
      addStance(wS, 0.85, 0.9);
      // perna que está no ar avança na direção do movimento; a de apoio segura
      for (const leg of [1, -1]) {
        const thigh = leg > 0 ? thighL : thighR;
        const shin = leg > 0 ? shinL : shinR;
        const foot = leg > 0 ? footL : footR;
        const ph = q + (leg > 0 ? 0 : Math.PI);
        const lift = Math.max(0, sin(ph));
        const swing = Math.cos(ph);
        add(thigh, -0.14 * al * lift - 0.03 * al, 0,
          al * (leg * 0.1 + sL * 0.34 * lift - sL * 0.07 * lift * Math.max(0, swing)));
        add(shin, al * (0.3 * lift + 0.12 * lift * Math.max(0, swing)));
        add(foot, -0.12 * al * lift);
      }
      addSpine(0.05 * al, 0.16 * al * sn, -sL * 0.1 * al);
      add(head, -0.03 * al, -0.1 * al * sn, sL * 0.07 * al);
      // guarda compacta, ombros balançando com os passos
      add(armL, 0.1 * al * sn, 0, 0.08 * al + sL * 0.1 * al * sn);
      add(armR, -0.1 * al * sn, 0, -0.08 * al + sL * 0.1 * al * sn);
      add(foreL, -0.06 * al);
      add(foreR, -0.06 * al);
      tails.forEach((ti, k) => add(ti, 0.06 * al, -sL * al * (0.24 + 0.06 * k) + 0.07 * al * sin(q - k * 0.5), 0));
      ears.forEach((ei, k) => add(ei, 0.04 * al, 0, -sL * 0.09 * al * (k % 2 ? 1 : -1)));
      const bobS = Math.abs(cs);
      out.x += sL * 0.055 * al * (0.4 + 0.6 * sn);
      out.y += (bobS * 0.06 - 0.02) * al;
      out.rz += -sL * 0.16 * al;
      out.rx += 0.03 * al;
      out.sy *= 1 - 0.022 * al * (1 - bobS);
    }

    // ---- recuo (de costas para o movimento, ainda encarando o oponente)
    if (wB > 0.001) {
      const ab = amp * wB;
      const q = phi * 1.24 + 0.7;
      const sn = sin(q);
      const cs = cos(q);
      addStance(wB, 0.9, 0.95);
      // passos curtos e rápidos: joelho sobe e o pé alcança o chão atrás
      for (const leg of [1, -1]) {
        const thigh = leg > 0 ? thighL : thighR;
        const shin = leg > 0 ? shinL : shinR;
        const foot = leg > 0 ? footL : footR;
        const ph = q + (leg > 0 ? 0 : Math.PI);
        const lift = Math.max(0, sin(ph));
        add(thigh, 0.42 * ab * lift - 0.05 * ab, 0, leg * 0.04 * ab);
        add(shin, 0.62 * ab * lift + 0.12 * ab);
        add(foot, -0.16 * ab * lift);
      }
      addSpine(0.07 * ab, 0.1 * ab * sn, 0.025 * ab * sn);
      add(head, -0.04 * ab, -0.08 * ab * sn, 0);
      add(armL, -0.08 * ab + 0.08 * ab * sn, 0, 0.05 * ab);
      add(armR, -0.08 * ab - 0.08 * ab * sn, 0, -0.05 * ab);
      add(foreL, -0.14 * ab);
      add(foreR, -0.14 * ab);
      tails.forEach((ti, k) => add(ti, 0.1 * ab, 0.09 * ab * sn + 0.025 * k * ab, 0));
      ears.forEach((ei) => add(ei, 0.08 * ab, 0, 0));
      out.y += (Math.abs(cs) * 0.06 - 0.02) * ab;
      out.x += 0.022 * ab * sn;
      out.rx += (0.02 + 0.025 * sn) * ab;
      out.sy *= 1 - 0.018 * ab * (1 - Math.abs(cs));
    }

    // inércia comum às marchas: acelera para frente → inclina; freia → recua
    out.rx += leanF * 0.8;
    out.rz += leanL * 0.6;
  } else {
    // -------------------------------------------------------------------- idle
    const st = rig.stanceBlend;
    addStance(st);
    if (st > 0.01) {
      // guarda viva: respira e passa o peso de uma perna para a outra, devagar
      const beat = t * (1.0 + 0.2 * style.tempo), b = (0.5 - 0.5 * cos(beat)) * style.bounce, late = sin(beat - 0.6);
      const wsw = sin(t * (0.28 + 0.07 * style.tempo)) * style.sway;
      out.y -= 0.010 * b * st;
      out.x += 0.016 * wsw * st;
      out.rz += (-0.012 * wsw + leanL) * st;
      out.rx += leanF * st;
      addSpine(0.022 * sin(beat) * st, 0.030 * wsw * st, 0.010 * wsw * st);
      add(armL, 0.035 * late * st, 0, 0.015 * late * st);
      add(armR, 0.035 * late * st, 0, -0.015 * late * st);
      add(foreL, -0.035 * sin(beat - 1.0) * st);
      add(foreR, -0.035 * sin(beat - 1.0) * st);
      add(head, -0.018 * late * st, 0.05 * sin(t * 0.55) * st, 0);
      if (hips >= 0) add(hips, 0, 0.02 * wsw * st, 0.012 * wsw * st);
      tails.forEach((ti, k) => add(ti, 0, 0.05 * sin(t * 1.0 - k * 0.45) * st, 0));
    }
    // descanso (lobby/retratos): transferência de peso bem discreta
    const rest = 1 - st;
    if (rest > 0.01) {
      out.x += sin(t * 0.7) * 0.018 * rest;
      out.y += sin(t * 2.1) * 0.008 * rest;
      out.rz += (sin(t * 1.05) * 0.014 + leanL * 0.5) * rest;
      out.rx += (sin(t * 0.9 + 0.6) * 0.008 + leanF * 0.5) * rest;
    } else {
      out.rz += leanL * 0.3;
      out.rx += leanF * 0.3;
    }
  }

  // ------------------------------------- impulsos globais de corpo (pouso/salto)
  if (rig.landTimer > 0) {
    const lp = 1 - rig.landTimer / 0.28;
    const sq = Math.sin(clamp(lp, 0, 1) * Math.PI) * (1 - 0.22 * lp) * (rig.landPower || 1);
    out.y -= 0.065 * sq;
    out.rx += 0.05 * sq;
    out.sy *= 1 - 0.095 * sq;
    out.sx *= 1 + 0.05 * sq;
    out.sz *= 1 + 0.05 * sq;
    add(thighL, -0.3 * sq, 0, 0.06 * sq);
    add(shinL, 0.48 * sq);
    add(footL, -0.16 * sq);
    add(thighR, -0.24 * sq, 0, -0.06 * sq);
    add(shinR, 0.42 * sq);
    add(footR, -0.14 * sq);
    add(armL, -0.16 * sq, 0, 0.32 * sq);
    add(armR, -0.16 * sq, 0, -0.32 * sq);
    add(head, 0.08 * sq);
  }
  if (rig.jumpTimer > 0) {
    const jt = 1 - rig.jumpTimer / 0.26;
    const stJ = Math.sin(jt * Math.PI);
    out.sy *= 1 + 0.06 * stJ;
    out.sx *= 1 - 0.03 * stJ;
    out.sz *= 1 - 0.03 * stJ;
  }

  // ------------------------------------- boca (esforço, impacto, habilidades)
  if (jaw >= 0) {
    let j = jawTarget;
    if (j === 0) {
      if (actor.channel) {
        const ch = actor.channel;
        const ct = ch.time || 0;
        const ck = smooth(clamp(ct / Math.max(0.05, ch.chargeTime || 0.2), 0, 1));
        j = ct < (ch.chargeTime || 0.2) ? 0.16 * ck : 0.22 + 0.04 * Math.sin(t * 11);
      } else if (action?.type === 'attack') {
        const pr = clamp(action.time / action.dur, 0, 1);
        const hp = clamp((action.hitTime ?? action.dur * 0.32) / action.dur, 0.14, 0.62);
        if (action.step === 2) {
          const coil = 1 - smooth(clamp(pr / 0.14, 0, 1));
          const up = smooth(clamp((pr - 0.04) / 0.16, 0, 1));
          const down = 1 - smooth(clamp((pr - 0.72) / 0.16, 0, 1));
          j = 0.18 * coil + 0.24 * up * down;
        } else {
          const wp = clamp(pr / hp, 0, 1);
          const ap = clamp((pr - hp) / Math.max(1e-3, 1 - hp), 0, 1);
          const wind = Math.sin(clamp(wp / 0.86, 0, 1) * Math.PI) * (1 - 0.2 * wp);
          const strike = Math.pow(clamp((wp - 0.42) / 0.58, 0, 1), 1.55);
          const rec = smooth(clamp(ap / 0.8, 0, 1));
          const act = strike * (1 - rec);
          j = 0.1 * wind + (action.step === 1 ? 0.26 : 0.2) * act;
        }
      } else if (action?.type === 'cast') {
        const pr = clamp(action.time / action.dur, 0, 1);
        const rel = smooth(clamp((pr - 0.03) / 0.18, 0, 1)) * (1 - smooth(clamp((pr - 0.56) / 0.44, 0, 1)));
        const wind = 1 - smooth(clamp(pr / 0.14, 0, 1));
        const kind = action.kind;
        if (kind === 'buff' || kind === 'heal') {
          const raise = smooth(clamp((pr - 0.06) / 0.22, 0, 1)) * (1 - smooth(clamp((pr - 0.68) / 0.32, 0, 1)));
          j = 0.26 * raise;
        } else if (kind === 'aoeTarget') {
          const call = smooth(clamp((pr - 0.02) / 0.2, 0, 1)) * (1 - smooth(clamp((pr - 0.6) / 0.4, 0, 1)));
          j = 0.28 * call + 0.12 * wind;
        } else if (kind === 'meleeArc') {
          j = 0.14 * wind + 0.24 * rel;
        } else if (kind === 'shield' || kind === 'spinAoe') {
          j = 0.14 * rel;
        } else {
          j = 0.14 * wind + 0.22 * rel;
        }
      } else if (actor.hitStun > 0) {
        const hk = smooth(clamp((rig.hitTimer || 0) / 0.32, 0, 1));
        const k = clamp(actor.hitStun / 0.32, 0, 1);
        j = 0.26 * clamp(Math.max(hk, k * 0.35) * clamp(rig.hitPower || 1, 0.7, 1.6), 0, 1.2);
      } else if (!grounded) {
        j = 0.11 * clamp(Math.abs(actor.vy || 0) / 8, 0, 1.2);
      } else if (spd2 > 0.4) {
        j = 0.055 * clamp(sp / (actor.char?.speed || 8.4), 0.3, 1.1);
      } else {
        j = 0.03 * Math.max(0, Math.sin(t * 4.7)) * rig.stanceBlend;
      }
    }
    add(jaw, j, 0, 0);
  }

  // --------------------------- pescoço: distribui a cabeçada em S (Charmander)
  if (neck >= 0 && head >= 0) {
    const hk = head * 3, nk = neck * 3;
    const hx = d[hk], hy = d[hk + 1], hz = d[hk + 2];
    d[nk] += hx * 0.4; d[nk + 1] += hy * 0.4; d[nk + 2] += hz * 0.25;
    d[hk] = hx * 0.62; d[hk + 1] = hy * 0.62; d[hk + 2] = hz * 0.75;
  }

  // ------------------------------- camada aditiva (Bulbasaur, sobre os clipes)
  if (!rig.additive) settleGait(rig, out, dtc, runningNow);
  applyAdditiveMask(rig, actor, action);
  if (actor.showcase) restLife(rig, actor, { add, addSpine, out }, false);

  flushBones(rig, actor, dt);
}
