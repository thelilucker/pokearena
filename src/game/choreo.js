// Coreografias por poses-chave, usadas no pulo duplo (air-moves.js) e no agarrão
// (grab-moves.js). Uma trilha é uma lista [segundo, pose, curva]; entre duas poses o
// corpo acelera e assenta sem passar do ponto.
//
// Pose (tudo opcional, em radianos; o que falta vale zero):
//   A / F   braços / antebraços dos dois lados [x, y, z] (x- leva à frente, z+ abre)
//   L l R r acréscimo só do braço ou antebraço esquerdo / direito
//   T / K   coxas [x, y, z] / joelhos · t k u m  acréscimo esquerdo (t k) e direito (u m)
//   S H     tronco, cabeça · B cauda [x, y] · J boca · W asas · E orelhas
//   O       corpo [lado, cima, frente] em frações da altura
//   Q       giro do corpo inteiro [x, y, z] em torno da barriga
//   C       0..1 recolhe cabeça, braços, pernas e cauda para dentro do casco
import * as THREE from 'three';

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const EASE = { in: (k) => k * k, out: (k) => 1 - (1 - k) * (1 - k), lin: (k) => k, hit: (k) => k * k * k };
const smooth = (k) => k * k * (3 - 2 * k);
const _v = [0, 0, 0], _e = new THREE.Euler(), _p = new THREE.Vector3();

// posição na trilha: pose de partida, de chegada e quanto já andou
export function seek(track, time) {
  let i = 0;
  while (i < track.length - 2 && time >= track[i + 1][0]) i++;
  const a = track[i], b = track[i + 1] || a, k = clamp01((time - a[0]) / Math.max(1e-4, b[0] - a[0]));
  return { a: a[1], b: b[1], k: (EASE[b[2]] || smooth)(k) };
}
export const num = (s, key) => (s.a[key] || 0) * (1 - s.k) + (s.b[key] || 0) * s.k;
const vec = (s, key) => {
  const a = s.a[key], b = s.b[key];
  for (let i = 0; i < 3; i++) _v[i] = (a?.[i] || 0) * (1 - s.k) + (b?.[i] || 0) * s.k;
  return _v;
};

export const triple = (s, key) => vec(s, key).slice();

export function playTrack(rig, track, time, { add, addSpine, out }) {
  const P = rig.parts, s = seek(track, time), h = rig.height || 1.9;
  const limb = (key, l, r) => { const q = vec(s, key); if (l) add(P[l] ?? -1, q[0], q[1], q[2]); if (r) add(P[r] ?? -1, q[0], l ? -q[1] : q[1], l ? -q[2] : q[2]); };
  limb('A', 'armL', 'armR'); limb('F', 'foreL', 'foreR');
  limb('L', 'armL'); limb('l', 'foreL');
  let q = vec(s, 'R'); add(P.armR ?? -1, q[0], -q[1], -q[2]);
  q = vec(s, 'r'); add(P.foreR ?? -1, q[0], -q[1], -q[2]);
  limb('T', 'thighL', 'thighR');
  const K = num(s, 'K');
  add(P.shinL ?? -1, K + num(s, 'k'), 0, 0); add(P.shinR ?? -1, K + num(s, 'm'), 0, 0);
  add(P.thighL ?? -1, num(s, 't'), 0, 0); add(P.thighR ?? -1, num(s, 'u'), 0, 0);
  q = vec(s, 'S'); addSpine(q[0], q[1], q[2]);
  q = vec(s, 'H'); add(P.head ?? -1, q[0], q[1], q[2]);
  q = vec(s, 'B'); (P.tails || []).forEach((i, n) => add(i, q[0] / (1 + n * 0.12), q[1] / (1 + n * 0.12), 0));
  const W = num(s, 'W'), E = num(s, 'E');
  if (W) (P.wings || []).forEach((i, n) => add(i, 0, 0, (n % 2 ? -1 : 1) * W));
  if (E) (P.ears || []).forEach((i) => add(i, E, 0, 0));
  q = vec(s, 'O'); out.x += q[0] * h; out.y += q[1] * h; out.z += q[2] * h;
  // gira em torno da barriga, não dos pés
  q = vec(s, 'Q');
  if (q[0] || q[1] || q[2]) spinBody(out, q[0], q[1], q[2], h * 0.45);
  const C = num(s, 'C');
  if (C > 0.001 || rig.shelled) {
    const k = 1 - 0.8 * C;
    for (const n of ['head', 'armL', 'armR', 'thighL', 'thighR']) if (P[n] >= 0) rig.list[P[n]].bone.scale.setScalar(k);
    if (P.tails?.[0] >= 0) rig.list[P.tails[0]].bone.scale.setScalar(k);
    rig.shelled = C > 0.001;
  }
  return num(s, 'J');
}

export function spinBody(out, x, y, z, pivot) {
  _p.set(0, pivot, 0).applyEuler(_e.set(x, y, z));
  out.rx += x; out.ry += y; out.rz += z;
  out.x -= _p.x; out.y += pivot - _p.y; out.z -= _p.z;
}

// saiu da coreografia no meio: devolve o que o casco escondeu
export function unshell(rig) {
  if (!rig.shelled) return;
  playTrack(rig, [[0, {}], [1, {}]], 0, { add() {}, addSpine() {}, out: { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 } });
}

// dispara os eventos cujo tempo já chegou
export function fire(list, state, time, ...args) {
  while (list && state.fired < list.length && time >= list[state.fired][0]) list[state.fired++][1](...args);
}

// Quem está preso: debate-se (flail 1) ou fica mole (0); `jolt` é o tranco de cada golpe
export function poseVictim(rig, c, { add, addSpine, out }) {
  const P = rig.parts, f = c.flail, w = Math.sin(c.time * 12) * f, w2 = Math.sin(c.time * 12 + 1.3) * f, j = c.jolt, h = rig.height || 1.9;
  addSpine(-0.14 - 0.45 * j, 0.16 * w, 0.12 * w2);
  add(P.head ?? -1, -0.18 - 0.55 * j, 0.14 * w2, 0.08 * w);
  for (const [s, L] of [[1, 'L'], [-1, 'R']]) {
    add(P[`arm${L}`] ?? -1, -0.35 + 0.40 * w * s - 0.35 * j, 0, s * (0.45 + 0.35 * f + 0.4 * j));
    add(P[`fore${L}`] ?? -1, -0.30 - 0.25 * Math.max(0, w2 * s), 0, 0);
    add(P[`thigh${L}`] ?? -1, -0.30 * f - 0.38 * w * s - 0.3 * j, 0, s * 0.08);
    add(P[`shin${L}`] ?? -1, 0.25 + 0.40 * f + 0.25 * w2 * s, 0, 0);
  }
  (P.tails || []).forEach((i, n) => add(i, 0.10, 0.14 * Math.sin(c.time * 10 - n * 0.5) * f, 0));
  (P.ears || []).forEach((i) => add(i, -0.2 * j, 0, 0));
  const r = c.rot;
  if (r[0] || r[1] || r[2]) spinBody(out, r[0], r[1], r[2], h * 0.45);
  out.y -= c.drop / (rig.size || 1);
  return 0.18 + 0.2 * f + 0.4 * j;
}
