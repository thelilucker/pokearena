// Esqueleto simples para modelos que vieram sem ossos (estátuas em pose T).
//
// Cada receita traz as juntas e as camadas de peso, em unidades do jogo, com os
// pés em y = 0 e a frente em +Z. As camadas são pintadas em ordem: cada uma toma
// para si uma fração do que havia antes. Nomes com * valem para os dois lados
// (viram L e R), e nas regras x é sempre a distância ao centro.
import * as THREE from 'three';

const S = (v, a, b) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };

// partes comuns a todo bípede: [altura do quadril, joelho, tornozelo], cada uma com sua faixa
const legs = (hip, knee, ankle, inner = [0.08, 0.2]) => [
  ['*Thigh', (x, y) => S(y, ...hip) * S(x, ...inner)],
  ['*Leg', (x, y) => S(y, ...knee) * S(x, ...inner)],
  ['*Foot', (x, y) => S(y, ...ankle) * S(x, ...inner)],
];

export const AUTO_RIGS = {
  ursaring: {
    // franja do ombro: lâminas abertas, onde a casca do contorno aparecia como faixa preta
    noInk: (x, y) => x > 0.26 && x < 0.85 && y > 1.36,
    joints: { Hips: [null, 0, 0.62, 0.15], Spine: ['Hips', 0, 0.92, 0.15], Head: ['Spine', 0, 1.56, 0.2], Tail1: ['Hips', 0, 0.5, -0.15], '*Thigh': ['Hips', 0.34, 0.66, 0.15], '*Leg': ['*Thigh', 0.38, 0.36, 0.17], '*Foot': ['*Leg', 0.4, 0.14, 0.15], '*Arm': ['Spine', 0.44, 1.38, 0.2], '*ForeArm': ['*Arm', 0.85, 1.25, 0.2], '*Hand': ['*ForeArm', 1.12, 1.17, 0.2] },
    paint: [
      ['Spine', (x, y) => S(y, 0.55, 1.05)], ['Head', (x, y) => S(y, 1.5, 1.68) * S(x, 0.38, 0.3)],
      ...legs([0.86, 0.44], [0.46, 0.26], [0.2, 0.1], [0.03, 0.26]), ['Tail1', (x, y, z) => S(z, -0.08, -0.22) * S(y, 0.9, 0.8)],
      ['*Arm', (x, y) => S(x, 0.38, 0.58) * S(y, 0.95, 1.08)], ['*ForeArm', (x, y) => S(x, 0.74, 0.96) * S(y, 0.9, 1)], ['*Hand', (x, y) => S(x, 1.06, 1.18) * S(y, 0.9, 1)],
    ],
  },
  croagunk: {
    joints: { Hips: [null, 0, 0.56, -0.1], Spine: ['Hips', 0, 0.74, -0.1], Head: ['Spine', 0, 1.1, 0], '*Cheek': ['Head', 0.35, 1.25, 0.23], '*Thigh': ['Hips', 0.34, 0.6, -0.08], '*Leg': ['*Thigh', 0.42, 0.34, -0.04], '*Foot': ['*Leg', 0.42, 0.15, -0.1], '*Arm': ['Spine', 0.36, 1.08, -0.06], '*ForeArm': ['*Arm', 0.8, 1.09, -0.06], '*Hand': ['*ForeArm', 1.1, 1.06, -0.06] },
    paint: [
      ['Spine', (x, y) => S(y, 0.5, 0.85)], ['Head', (x, y) => S(y, 1.02, 1.22)],
      // só a bolsa de veneno: os pontos a um raio certo do centro dela
      ['*Cheek', (x, y, z) => (Math.abs(Math.hypot(x - 0.44, y - 1.27, z - 0.27) - 0.15) < 0.012 ? 1 : 0)],
      ...legs([0.74, 0.48], [0.4, 0.26], [0.2, 0.12], [0.1, 0.24]),
      ['*Arm', (x, y, z) => S(x, 0.34, 0.48) * S(y, 0.88, 0.96) * S(y, 1.27, 1.2) * S(z, 0.16, 0.07)],
      ['*ForeArm', (x, y, z) => S(x, 0.7, 0.88) * S(z, 0.16, 0.07)], ['*Hand', (x, y, z) => S(x, 1.05, 1.17) * S(z, 0.16, 0.07)],
    ],
  },
  elekid: {
    joints: { Hips: [null, 0, 0.36, 0], Spine: ['Hips', 0, 0.5, 0], Head: ['Spine', 0, 0.8, 0], '*Ear': ['Head', 0.15, 1.12, 0], '*Thigh': ['Hips', 0.13, 0.3, 0], '*Leg': ['*Thigh', 0.13, 0.19, 0], '*Foot': ['*Leg', 0.13, 0.09, 0], '*Arm': ['Spine', 0.37, 0.67, 0], '*ForeArm': ['*Arm', 0.66, 0.67, 0], '*Hand': ['*ForeArm', 0.92, 0.67, 0] },
    paint: [
      ['Spine', (x, y) => S(y, 0.25, 0.65)], ['Head', (x, y) => S(y, 0.62, 1.05) * S(x, 0.42, 0.36)], ['*Ear', (x, y) => S(y, 1.08, 1.2)],
      ...legs([0.32, 0.22], [0.21, 0.15], [0.12, 0.07], [0.02, 0.05]).map(([n, f]) => [n, (x, y, z) => f(x, y, z) * S(x, 0.28, 0.24)]),
      ['*Arm', (x) => S(x, 0.36, 0.46)], ['*ForeArm', (x) => S(x, 0.58, 0.76)], ['*Hand', (x) => S(x, 0.88, 0.98)],
    ],
  },
  magmortar: {
    // O corpo já traz as labaredas com a textura certa (ombros e cauda vermelhos,
    // topete misto): flames.js só as faz andar. `drop` descarta a cópia cinza.
    // at/dir/len: raiz, rumo e comprimento; r: grossura; waves: gomos ao longo dela.
    fire: {
      drop: /BooburnC/,
      list: [
        [(x, y, z, n) => n > 200 && n < 400 && y > 1.15, { at: [0.52, 1.60, 0.24], dir: [0.90, 0.42, 0], len: 0.74, r: 0.24, waves: 2.6, whole: true, mirror: true }],
        [(x, y, z, n) => n > 1000 && z < -0.22, { at: [0, 0.62, -0.42], dir: [0, 0.52, -0.86], len: 1.08, r: 0.26, waves: 2.8 }],
        [(x, y, z, n) => n > 1000 && y > 1.6 && x > 0.17 && z < 0.42, { at: [0.2, 1.70, 0.20], dir: [0.35, 0.94, 0], len: 0.22, r: 0.08, waves: 1, mirror: true }],
        [(x, y, z, n) => n > 1000 && y > 1.6, { at: [0, 1.80, 0.40], dir: [0, 1, -0.10], len: 0.40, r: 0.13, waves: 1.7 }],
      ],
    },
    // peças soltas da malha andam inteiras com um osso só: nada de anel virando cone
    solid: [['*Arm', (c) => c.x > 0.25 && c.z > 0.55 && c.y > 1], ['*Flame', (c) => c.x > 0.6 && c.y > 1.4], ['Tail1', (c) => c.z < -0.15 && c.n < 40]],
    joints: { Hips: [null, 0, 0.72, 0.2], Spine: ['Hips', 0, 1, 0.2], Head: ['Spine', 0, 1.46, 0.3], Tail1: ['Hips', 0, 0.8, -0.1], Tail2: ['Tail1', 0, 0.95, -0.7], '*Flame': ['Spine', 0.6, 1.5, 0.22], '*Thigh': ['Hips', 0.4, 0.68, 0.2], '*Leg': ['*Thigh', 0.45, 0.38, 0.2], '*Foot': ['*Leg', 0.45, 0.17, 0.2], '*Arm': ['Spine', 0.42, 1.46, 0.25], '*ForeArm': ['*Arm', 0.45, 1.47, 0.62], '*Hand': ['*ForeArm', 0.45, 1.47, 1] },
    paint: [
      ['Spine', (x, y) => S(y, 0.8, 1.25)], ['Head', (x, y) => S(y, 1.4, 1.6) * S(x, 0.34, 0.27)],
      ...legs([0.86, 0.5], [0.44, 0.32], [0.21, 0.15], [0.1, 0.3]).map(([n, f]) => [n, (x, y, z) => f(x, y, z) * S(z, -0.2, -0.02)]),
      ['Tail1', (x, y, z) => S(z, 0.02, -0.35)], ['Tail2', (x, y, z) => S(z, -0.5, -0.9)],
      ['*Flame', (x, y, z) => S(x, 0.5, 0.74) * S(y, 1.4, 1.5) * S(z, 0.62, 0.5)],
      ['*Arm', (x, y, z) => S(x, 0.28, 0.38) * S(y, 1.18, 1.28) * S(z, 0.35, 0.55)], ['*ForeArm', (x, y, z) => S(x, 0.2, 0.26) * S(z, 0.68, 0.82)],
    ],
  },
  skarmory: {
    joints: { Hips: [null, 0, 0.62, -0.05], Spine: ['Hips', 0, 0.74, 0], Neck: ['Spine', 0, 1.02, 0.32], Head: ['Neck', 0, 1.42, 0.46], Tail1: ['Hips', 0, 0.86, -0.45], '*Thigh': ['Hips', 0.15, 0.54, -0.05], '*Leg': ['*Thigh', 0.15, 0.34, -0.1], '*Foot': ['*Leg', 0.15, 0.1, -0.05], '*Arm': ['Spine', 0.2, 1.02, 0.02], '*ForeArm': ['*Arm', 0.58, 1.14, 0], '*Hand': ['*ForeArm', 0.88, 1.24, -0.05] },
    paint: [
      ['Spine', (x, y) => S(y, 0.5, 0.8)], ['Neck', (x, y, z) => S(z, 0.2, 0.4) * S(y, 0.94, 1.12)], ['Head', (x, y, z) => S(y, 1.28, 1.42) * S(z, 0.26, 0.36)],
      ['Tail1', (x, y, z) => S(z, -0.4, -0.58)], ...legs([0.56, 0.47], [0.38, 0.3], [0.14, 0.08], [0.01, 0.04]),
      ['*Arm', (x, y) => S(x, 0.18, 0.32) * S(y, 0.86, 0.98)], ['*ForeArm', (x, y) => S(x, 0.48, 0.68) * S(y, 0.86, 0.98)], ['*Hand', (x, y) => S(x, 0.8, 0.96) * S(y, 0.86, 0.98)],
    ],
  },
  salamence: {
    joints: { Hips: [null, 0, 0.62, 0.45], Spine: ['Hips', 0, 0.7, 1], Neck: ['Spine', 0, 1, 1.85], Head: ['Neck', 0, 1.42, 2.25], Tail1: ['Hips', 0, 0.58, 0], Tail2: ['Tail1', 0, 0.56, -1.1], Tail3: ['Tail2', 0, 0.58, -2.1], '*Thigh': ['Hips', 0.46, 0.62, 0.4], '*Leg': ['*Thigh', 0.62, 0.36, 0.4], '*Foot': ['*Leg', 0.74, 0.12, 0.38], '*Arm': ['Spine', 0.5, 0.66, 1.55], '*ForeArm': ['*Arm', 0.66, 0.36, 1.6], '*Hand': ['*ForeArm', 0.8, 0.12, 1.6], '*Wing': ['Spine', 0.36, 1.1, 1.2], '*WingB': ['*Wing', 0.95, 1.7, 1.1] },
    paint: [
      ['Spine', (x, y, z) => S(z, 0.65, 1.25)], ['Neck', (x, y, z) => S(z, 1.7, 2) * S(y, 0.62, 0.85)], ['Head', (x, y, z) => S(z, 1.95, 2.2) * S(y, 1.02, 1.22)],
      ['Tail1', (x, y, z) => S(z, 0.1, -0.35)], ['Tail2', (x, y, z) => S(z, -0.9, -1.4)], ['Tail3', (x, y, z) => S(z, -1.9, -2.3)],
      ['*Thigh', (x, y, z) => S(y, 0.8, 0.52) * S(x, 0.38, 0.54) * S(z, 0.86, 0.68)], ['*Leg', (x, y, z) => S(y, 0.44, 0.3) * S(x, 0.38, 0.54) * S(z, 0.86, 0.68)], ['*Foot', (x, y, z) => S(y, 0.17, 0.1) * S(x, 0.38, 0.54) * S(z, 0.86, 0.68)],
      ['*Arm', (x, y, z) => S(y, 0.86, 0.55) * S(x, 0.38, 0.54) * S(z, 1.16, 1.34)], ['*ForeArm', (x, y, z) => S(y, 0.44, 0.3) * S(x, 0.38, 0.54) * S(z, 1.16, 1.34)], ['*Hand', (x, y, z) => S(y, 0.17, 0.1) * S(x, 0.38, 0.54) * S(z, 1.16, 1.34)],
      ['*Wing', (x, y, z) => S(x, 0.34, 0.46) * S(y, 1.02, 1.14) * S(z, 1.98, 1.88)], ['*WingB', (x, y, z) => S(x, 0.8, 1.05) * S(y, 1.02, 1.14) * S(z, 1.98, 1.88)],
    ],
  },
};

// Separa a malha em peças ligadas e diz a que osso cada uma pertence por inteiro.
function pieces(geo, rules, scale, delta, raw) {
  const pos = geo.attributes.position, n = pos.count, up = Int32Array.from({ length: n }, (_, i) => i), at = new Map();
  const find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < n; i++) { const k = [pos.getX(i), pos.getY(i), pos.getZ(i)].map((v) => v.toFixed(4)).join(); if (at.has(k)) up[find(i)] = find(at.get(k)); else at.set(k, i); }
  const ix = geo.index, m = ix ? ix.count : n, g = (k) => (ix ? ix.getX(k) : k);
  for (let k = 0; k < m; k += 3) { up[find(g(k))] = find(g(k + 1)); up[find(g(k + 1))] = find(g(k + 2)); }
  if (raw) return Array.from({ length: n }, (_, i) => find(i));
  const parts = new Map();
  for (let i = 0; i < n; i++) {
    const r = find(i), c = parts.get(r) || { n: 0, x: 0, y: 0, z: 0 };
    c.n++; c.x += Math.abs(pos.getX(i) + delta.x) * scale; c.y += (pos.getY(i) + delta.y) * scale; c.z += (pos.getZ(i) + delta.z) * scale;
    parts.set(r, c);
  }
  for (const c of parts.values()) { c.x /= c.n; c.y /= c.n; c.z /= c.n; c.bone = rules.find(([, rule]) => rule(c))?.[0]; }
  return Array.from({ length: n }, (_, i) => parts.get(find(i)).bone);
}

// Marca as labaredas da malha e as divide mais fino e arredondado, para que os gomos
// que sobem por elas saiam redondos. aFire = (altura 0..1, grossura, fase, gomos;
// negativo = a peça inteira tem cor de fogo, mesmo a raiz parada);
// aAxis = rumo da chama; aRad = para fora dela.
function sculptFire(geo, list, scale, delta) {
  const src = geo.attributes.position, count = src.count, size = pieceSizes(geo);
  const P = [], R = new Map(), key = (p) => `${p.x.toFixed(3)},${p.y.toFixed(3)},${p.z.toFixed(3)}`;
  const nor = geo.attributes.normal, uv = geo.attributes.uv, a = new THREE.Vector3(), d = new THREE.Vector3(), side = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const p = new THREE.Vector3().fromBufferAttribute(src, i), n = new THREE.Vector3().fromBufferAttribute(nor, i), k = key(p.clone().multiplyScalar(scale));
    P.push({ p, n, u: uv.getX(i), v: uv.getY(i), piece: size[i], k });
    R.set(k, (R.get(k) || new THREE.Vector3()).add(n));
  }
  const mark = (q) => { // tudo sai da posição de repouso: pontos no mesmo lugar recebem o mesmo valor
    const g = q.p.clone().add(delta).multiplyScalar(scale), f = list.find(([rule]) => rule(Math.abs(g.x), g.y, g.z, q.piece))?.[1];
    q.fire = [0, 0, 0, 0]; q.axis = [0, 1, 0]; q.rad = [0, 0, 0];
    if (!f) return q;
    const s = f.mirror && g.x < 0 ? -1 : 1;
    d.set(f.dir[0] * s, f.dir[1], f.dir[2]).normalize(); a.set(g.x - f.at[0] * s, g.y - f.at[1], g.z - f.at[2]);
    const h = Math.min(1, Math.max(0, a.dot(d) / f.len)); a.addScaledVector(d, -a.dot(d));
    // um lado sobe meio gomo à frente do outro
    side.set(0, 1, 0).addScaledVector(d, -d.y); if (side.lengthSq() < 0.05) side.set(1, 0, 0); side.normalize();
    const turn = 0.25 * Math.max(-1, Math.min(1, a.dot(side) / f.r));
    a.divideScalar(f.r).add(q.soft).normalize();
    q.fire = [h, f.r, turn + s * 0.13 + f.at[1], f.whole ? -f.waves : f.waves]; q.axis = d.toArray(); q.rad = a.toArray();
    return q;
  };
  for (const q of P) { q.soft = R.get(q.k).clone().normalize(); mark(q); }
  const ix = geo.index ? Array.from(geo.index.array) : Array.from({ length: count }, (_, i) => i);
  let tris = []; for (let t = 0; t < ix.length; t += 3) tris.push([ix[t], ix[t + 1], ix[t + 2]]);
  for (let pass = 0; pass < 2; pass++) {
    const mids = new Map(), out = [];
    const mid = (i, j) => {
      const id = i < j ? `${i},${j}` : `${j},${i}`; if (mids.has(id)) return mids.get(id);
      const A = P[i], B = P[j], q = { p: A.p.clone().lerp(B.p, 0.5), n: A.n.clone().add(B.n).normalize(), soft: A.soft.clone().add(B.soft).normalize(), u: (A.u + B.u) / 2, v: (A.v + B.v) / 2, piece: A.piece };
      // arredonda a aresta entre os planos das duas pontas
      const k = 0.5 * Math.min(1, Math.max(A.fire[0], B.fire[0]) * 5), m = q.p.clone();
      for (const e of [A, B]) q.p.addScaledVector(e.soft, -0.5 * k * a.copy(m).sub(e.p).dot(e.soft));
      mark(q); mids.set(id, P.push(q) - 1); return P.length - 1;
    };
    for (const [i, j, k] of tris) {
      if (!(P[i].fire[0] || P[j].fire[0] || P[k].fire[0])) { out.push([i, j, k]); continue; }
      const x = mid(i, j), y = mid(j, k), z = mid(k, i); out.push([i, x, z], [x, j, y], [z, y, k], [x, y, z]);
    }
    tris = out;
  }
  const g = new THREE.BufferGeometry(), put = (name, n, f) => g.setAttribute(name, new THREE.Float32BufferAttribute(P.flatMap(f), n));
  put('position', 3, (q) => q.p.toArray()); put('normal', 3, (q) => q.n.clone().lerp(q.soft, Math.min(1, q.fire[0] * 4)).normalize().toArray()); put('uv', 2, (q) => [q.u, q.v]);
  put('aFire', 4, (q) => q.fire); put('aAxis', 3, (q) => q.axis); put('aRad', 3, (q) => q.rad);
  g.setIndex(tris.flat()); g.userData.fire = 1 / scale;
  return g;
}

// quantos vértices tem a peça solta de cada vértice
function pieceSizes(geo) {
  const n = geo.attributes.position.count, id = pieces(geo, [], 1, new THREE.Vector3(), true), many = new Map();
  for (let i = 0; i < n; i++) many.set(id[i], (many.get(id[i]) || 0) + 1);
  return id.map((r) => many.get(r));
}

// Recria as malhas com pele e ossos. scale e delta levam o espaço do arquivo ao do jogo.
export function autoRig(source, recipe, scale, delta) {
  source.updateMatrixWorld(true);
  const group = new THREE.Group();
  const spread = (name, side) => name.replace('*', side ? 'L' : 'R');
  const defs = [];
  for (const [name, [parent, x, y, z]] of Object.entries(recipe.joints)) {
    if (name.startsWith('*')) for (const left of [true, false]) defs.push([spread(name, left), parent && spread(parent, left), left ? x : -x, y, z]);
    else defs.push([name, parent, x, y, z]);
  }
  const bones = [], at = new Map(), place = new Map();
  for (const [name, parent, x, y, z] of defs) {
    const bone = new THREE.Bone(), p = new THREE.Vector3(x, y, z).divideScalar(scale).sub(delta);
    bone.name = name;
    place.set(name, p);
    if (parent) { bone.position.copy(p).sub(place.get(parent)); bones[at.get(parent)].add(bone); } else { bone.position.copy(p); group.add(bone); }
    at.set(name, bones.length);
    bones.push(bone);
  }
  group.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);

  source.traverse((o) => {
    if (!o.isMesh || recipe.fire?.drop.test(o.material?.name || '')) return;
    let geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
    if (recipe.fire) geo = sculptFire(geo, recipe.fire.list, scale, delta);
    const pos = geo.attributes.position;
    const solid = recipe.solid ? pieces(geo, recipe.solid, scale, delta) : null;
    const index = new Uint16Array(pos.count * 4), weight = new Float32Array(pos.count * 4), w = new Float32Array(bones.length);
    for (let i = 0; i < pos.count; i++) {
      const x = (pos.getX(i) + delta.x) * scale, y = (pos.getY(i) + delta.y) * scale, z = (pos.getZ(i) + delta.z) * scale;
      if (solid?.[i]) {
        index[i * 4] = at.get(solid[i].startsWith('*') ? spread(solid[i], x >= 0) : solid[i]); weight[i * 4] = 1;
        continue;
      }
      w.fill(0);
      w[at.get('Hips')] = 1;
      for (const [name, rule] of recipe.paint) {
        const k = rule(Math.abs(x), y, z);
        if (k <= 0) continue;
        for (let b = 0; b < w.length; b++) w[b] *= 1 - k;
        w[at.get(name.startsWith('*') ? spread(name, x >= 0) : name)] += k;
      }
      const top = [...w.keys()].sort((a, b) => w[b] - w[a]).slice(0, 4), sum = top.reduce((s, b) => s + w[b], 0) || 1;
      top.forEach((b, k) => { index[i * 4 + k] = b; weight[i * 4 + k] = w[b] / sum; });
    }
    if (recipe.noInk) geo.userData.noInk = Uint8Array.from({ length: pos.count }, (_, i) => (recipe.noInk(Math.abs(pos.getX(i) + delta.x) * scale, (pos.getY(i) + delta.y) * scale, (pos.getZ(i) + delta.z) * scale) ? 1 : 0));
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
    const mesh = new THREE.SkinnedMesh(geo, o.material);
    mesh.name = o.name;
    group.add(mesh);
    mesh.bind(skeleton, new THREE.Matrix4());
  });
  return group;
}
