// Contato do corpo consigo mesmo e com o chão. Roda dentro de body-solver.js.
//
//   fendArms   mão e antebraço (com o que seguram) nunca entram no tronco nem na cabeça
//   layDown    nocauteado: o tronco encosta no chão e o resto fica mole por cima dele —
//              cabeça, membros, cauda, asas e orelhas caem até tocar e nada atravessa
//
// Volumes: o tronco é um cilindro irregular (raio por altura e ângulo) e a cabeça uma
// esfera irregular (raio por direção), medidos uma vez na malha de cada modelo.
import * as THREE from 'three';
import { probeOf, probeAt, refresh, setWorld } from './body-solver.js';

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const { PI, min, max, floor, atan2, asin, hypot, sin } = Math;
const clamp = (v, a, b) => min(b, max(a, v));
const TAU = PI * 2, NY = 22, NA = 24;
const _a = V(), _b = V(), _c = V(), _d = V(), _n = V(), _p = V(), _q = Q(), _r = Q(), _t = Q(), _w = Q(), _i = Q(), _k = Q();
const Y = new THREE.Vector3(0, 1, 0);

// ---------------------------------------------------------------- medidas
const PARTS = { tails: 'tail', ears: 'ear', feelers: 'ear', wings: 'wing', armL: 'arm', armR: 'arm', foreL: 'arm', foreR: 'arm', handL: 'arm', handR: 'arm', thighL: 'leg', thighR: 'leg', shinL: 'leg', shinR: 'leg', footL: 'leg', footR: 'leg', neck: 'head', head: 'head' };

// tris: [{ own: [a, b, c], p: [Vector3 × 3] }] · points: [[malha, índice, x, y, z, osso]]
export function measureContact(rig, points, tris, boneAt) {
  const { list, parts, parentOf } = rig, n = list.length;
  // cada osso responde ao pedaço animado mais próximo acima dele (dedos seguem a mão)
  const role = new Array(n).fill(null), owner = new Array(n).fill(-1);
  for (const [key, kind] of Object.entries(PARTS)) for (const i of [parts[key] ?? -1].flat()) if (i >= 0 && !(rig.id === 'metagross' && /FeelerA/.test(list[i].bone.name))) role[i] = kind; // FeelerA dele são os olhos
  for (let i = 0; i < n; i++) owner[i] = role[i] ? i : parentOf[i] >= 0 ? owner[parentOf[i]] : -1;
  const kindOf = (b) => (b < 0 ? 'torso' : owner[b] < 0 ? 'torso' : role[owner[b]]);

  // pontos extremos de cada pedaço em 14 direções
  const dirs = [];
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) if (x || y || z) if (abs3(x, y, z) !== 2) dirs.push([x, y, z]);
  const groups = new Map();
  for (const q of points) { const k = q[5] < 0 ? -1 : owner[q[5]]; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(q); }
  const own = new Array(n).fill(null); let core = [];
  for (const [k, all] of groups) {
    const picks = new Set();
    // o tronco é grande: divide em fatias para achar a barriga e as costas certas
    const slices = k < 0 ? 5 : 1; let y0 = Infinity, y1 = -Infinity;
    for (const q of all) { y0 = min(y0, q[3]); y1 = max(y1, q[3]); }
    for (let s = 0; s < slices; s++) for (const d of dirs) {
      let best = null, bv = -Infinity;
      for (const q of all) { if (slices > 1 && floor((q[3] - y0) / (y1 - y0 + 1e-6) * slices) !== s) continue; const v = q[2] * d[0] + q[3] * d[1] + q[4] * d[2]; if (v > bv) { bv = v; best = q; } }
      if (best) picks.add(best);
    }
    const probes = [...picks].map((q) => probeOf(q[0], q[1], list, boneAt));
    if (k < 0) core = probes; else own[k] = probes;
  }

  // volumes
  const torso = { v: new Float32Array(NY * NA), y0: Infinity, y1: -Infinity, x: 0, z: 0 }, skull = { v: new Float32Array(NY * NA), c: V() };
  const T = tris.filter((t) => t.own.every((b) => kindOf(b) === 'torso')), H = tris.filter((t) => t.own.every((b) => kindOf(b) === 'head'));
  let m = 0;
  for (const t of T) for (const p of t.p) { torso.y0 = min(torso.y0, p.y); torso.y1 = max(torso.y1, p.y); torso.x += p.x; torso.z += p.z; m++; }
  torso.x /= m || 1; torso.z /= m || 1; m = 0;
  for (const t of H) for (const p of t.p) { skull.c.add(p); m++; }
  skull.c.divideScalar(m || 1); skull.on = m > 0; torso.on = T.length > 0;
  const grid = (tri, put) => { const [a, b, c] = tri.p, s = clamp(Math.ceil(max(a.distanceTo(b), a.distanceTo(c), b.distanceTo(c)) / 0.05), 1, 16); for (let u = 0; u <= s; u++) for (let w = 0; w <= s - u; w++) { _a.copy(a).multiplyScalar(1 - (u + w) / s).addScaledVector(b, u / s).addScaledVector(c, w / s); put(_a); } };
  const up = (map, r, j, rad) => { const q = r * NA + j; map.v[q] = max(map.v[q], rad); };
  for (const t of T) grid(t, (p) => up(torso, clamp(floor((p.y - torso.y0) / (torso.y1 - torso.y0) * NY), 0, NY - 1), cellA(atan2(p.x - torso.x, p.z - torso.z)), hypot(p.x - torso.x, p.z - torso.z)));
  for (const t of H) grid(t, (p) => { _b.copy(p).sub(skull.c); const r = _b.length() || 1e-4; up(skull, clamp(floor((asin(_b.y / r) / PI + 0.5) * NY), 0, NY - 1), cellA(atan2(_b.x, _b.z)), r); });
  // próximas juntas da cadeia: o ombro também precisa manter o cotovelo fora do chão
  const kids = role.map(() => []);
  for (let i = 0; i < n; i++) if (role[i]) { const up = parentOf[i] >= 0 ? owner[parentOf[i]] : -1; if (up >= 0) kids[up].push(i); }
  return { role, own, kids, core, torso, skull };
}
const abs3 = (x, y, z) => Math.abs(x) + Math.abs(y) + Math.abs(z);
const cellA = (a) => floor(((a / TAU + 1) % 1) * NA) % NA;
// leitura suave do mapa (row em 0..NY, ângulo em radianos)
function radius(map, row, ang) {
  const r = clamp(row - 0.5, 0, NY - 1), a = ((ang / TAU + 1) % 1) * NA - 0.5, r0 = floor(r), a0 = floor(a), fr = r - r0, fa = a - a0;
  const g = (i, j) => map.v[min(NY - 1, i) * NA + (j + NA) % NA];
  return (g(r0, a0) * (1 - fa) + g(r0, a0 + 1) * fa) * (1 - fr) + (g(r0 + 1, a0) * (1 - fa) + g(r0 + 1, a0 + 1) * fa) * fr;
}

// quanto o ponto está dentro do volume; `out` recebe o lado mais curto para sair
function depth(rig, C, at, kind, p, out) {
  const e = rig.list[at], map = C[kind];
  _w.copy(rig.curQ[at]).multiply(_t.copy(e.restQ).invert());
  _c.copy(p).sub(e.now).applyQuaternion(_i.copy(_w).invert()).add(e.pos);
  let d;
  if (kind === 'torso') {
    const row = (_c.y - map.y0) / (map.y1 - map.y0) * NY;
    if (row < 0 || row > NY) return 0;
    const x = _c.x - map.x, z = _c.z - map.z, r = hypot(x, z);
    d = radius(map, row, atan2(x, z)) - r;
    if (d > 0) out.set(x / (r || 1), 0, z / (r || 1)).applyQuaternion(_w);
  } else {
    _c.sub(map.c); const r = _c.length() || 1e-4;
    d = radius(map, (asin(_c.y / r) / PI + 0.5) * NY, atan2(_c.x, _c.z)) - r;
    if (d > 0) out.copy(_c).divideScalar(r).applyQuaternion(_w);
  }
  return d;
}

// --------------------------------------------------------- braços × corpo
export function fendArms(rig, S, dt, key = 'fend') {
  const C = S.data.contact, { parts, list, curQ } = rig, head = parts.head ?? -1;
  if (!S.arms.length || !C || S.chest < 0) return;
  const hide = rig.shelled || S.fours > 0.3;
  for (const A of S.arms) {
    A[key] ||= Q();
    if (!A.tips) {
      A.tips = [...(C.own[A.end] || []), ...(C.own[A.mid] || [])];
      // o que já encosta na pose do modelo não conta como invasão
      const keep = list.map((e) => e.now.clone()), kq = curQ.map((q) => q.clone());
      list.forEach((e, i) => { e.now.copy(e.pos); curQ[i].copy(e.restQ); });
      A.slack = A.tips.map((q) => { probeAt(rig, q, _p); return { torso: C.torso.on ? max(0, depth(rig, C, S.chest, 'torso', _p, _n)) : 0, skull: C.skull.on && head >= 0 ? max(0, depth(rig, C, head, 'skull', _p, _n)) : 0 }; });
      list.forEach((e, i) => { e.now.copy(keep[i]); curQ[i].copy(kq[i]); });
    }
    _r.copy(curQ[A.root]);
    if (!hide) for (let pass = 0; pass < 5; pass++) {
      let worst = 0.012 * S.size;
      A.tips.forEach((q, k) => {
        probeAt(rig, q, _p);
        for (const kind of ['torso', 'skull']) {
          if (!C[kind].on || (kind === 'skull' && head < 0)) continue;
          const d = depth(rig, C, kind === 'torso' ? S.chest : head, kind, _p, _n) - A.slack[k][kind];
          if (d > worst) { worst = d; _a.copy(_p); _b.copy(_n); }
        }
      });
      if (worst <= 0.012 * S.size) break;
      const pivot = list[A.root].now;
      _d.copy(_a).addScaledVector(_b, worst + 0.01 * S.size).sub(pivot); _a.sub(pivot);
      if (_a.lengthSq() < 1e-5 || _d.lengthSq() < 1e-5) break;
      _q.setFromUnitVectors(_a.normalize(), _d.normalize()).multiply(curQ[A.root]);
      setWorld(rig, A.root, _q, 1); refresh(rig, A.tree, A.root);
    }
    // a correção entra e sai macia, para o braço contornar o corpo sem tranco
    _q.copy(curQ[A.root]).multiply(_t.copy(_r).invert());
    if (key === 'lain') ease(A[key], _q, dt);
    else A[key].slerp(_q, 1 - Math.exp(-(hide ? 12 : 22) * dt));
    _q.copy(A[key]).multiply(_r);
    setWorld(rig, A.root, _q, 1); refresh(rig, A.tree, A.root);
  }
}

// -------------------------------------------------------------- nocauteado
// quanto cada parte pode subir (para não furar o chão) e cair (peso) por osso
const LIMP = { tail: [2.6, 0.9], arm: [2.2, 1.3], leg: [2.0, 0.7], head: [1.7, 0.8], ear: [2.4, 0.5], wing: [2.4, 1.4] };

// aproxima macio e com velocidade limitada; com dt 0 fica parado
function ease(q, goal, dt) { q.rotateTowards(goal, min(9 * dt, q.angleTo(goal) * (1 - Math.exp(-13 * dt)))); }

// corpo caído apoia em dois pontos, quadril e ombros: inclina até os dois encostarem
export function settle(rig, S, out, outQ, e, k, dt) {
  const C = S.data.contact, way = rig.fallWay;
  if (way === 'belly' || !C.core.length) return;
  const quad = rig.body === 'quadruped', ax = _d.set(0, quad ? 0 : 1, quad ? 1 : 0), mid = quad ? (C.torso.z ?? 0) : (C.torso.y0 + C.torso.y1) / 2;
  let tilt = 0;
  _k.copy(outQ);
  for (let pass = 0; pass < 4; pass++) {
    const lo = [Infinity, Infinity], at = [V(), V()];
    for (const q of C.core) { probeAt(rig, q, _p); const s = _p.dot(ax) > mid ? 1 : 0; _p.applyQuaternion(outQ); if (_p.y < lo[s]) { lo[s] = _p.y; at[s].copy(_p); } }
    if (!Number.isFinite(lo[0] + lo[1])) break;
    const run = hypot(at[1].x - at[0].x, at[1].z - at[0].z);
    if (run < 0.05 * S.size) break;
    const turn = clamp(Math.atan2(at[1].y - at[0].y, run), -0.7 - tilt, 0.7 - tilt) * k;
    if (Math.abs(turn) < 0.004) break;
    tilt += turn;
    // gira no plano que contém o eixo do corpo
    _n.copy(ax).applyQuaternion(outQ); _n.y = 0; if (_n.lengthSq() < 1e-4) break;
    _n.normalize(); _c.crossVectors(_n, Y);
    outQ.premultiply(_q.setFromAxisAngle(_c, -turn));
    if (k < 1) break;
  }
  S.lean ||= Q();
  _q.copy(outQ).multiply(_t.copy(_k).invert()); ease(S.lean, _q, dt);
  outQ.copy(S.lean).multiply(_k);
  e.setFromQuaternion(outQ); out.rx = e.x; out.ry = e.y; out.rz = e.z;
}

// devolve a altura em que o corpo deve ficar. `k` 0 de pé … 1 no chão
export function restHeight(rig, S, outQ, k) {
  const C = S.data.contact, low = (list) => { let y = Infinity; for (const q of list || []) y = min(y, probeAt(rig, q, _p).applyQuaternion(outQ).y); return y; };
  const torso = low(C.core); let all = torso;
  C.role.forEach((r, i) => { if (r === 'leg') all = min(all, low(C.own[i])); });
  if (!Number.isFinite(torso)) return -all;
  return -(all * (1 - k) + torso * k);
}

export function layDown(rig, S, out, outQ, k, dt) {
  const C = S.data.contact, { list, curQ } = rig;
  _i.copy(outQ).invert();
  S.limp ||= list.map(() => Q());
  const lowest = (i) => { let y = Infinity; for (const q of C.own[i]) { probeAt(rig, q, _p).applyQuaternion(outQ); const h = _p.y + out.y; if (h < y) { y = h; _a.copy(_p); } } for (const c of C.kids[i]) { _p.copy(list[c].now).applyQuaternion(outQ); _p.y -= 0.02 * S.size; const h = _p.y + out.y; if (h < y) { y = h; _a.copy(_p); } } return y; };
  const tip = (i) => { let far = -1; _b.copy(list[i].now); const see = (p) => { const d = p.distanceToSquared(_b); if (d > far) { far = d; _a.copy(p); } }; if (C.kids[i].length) for (const c of C.kids[i]) see(list[c].now); else for (const q of C.own[i]) see(probeAt(rig, q, _p)); _a.applyQuaternion(outQ); };
  // do tronco para a ponta: cada osso cai ou sobe em torno da própria junta
  for (let i = 0; i < list.length; i++) {
    const role = C.role[i];
    if (!role || !C.own[i]?.length) continue;
    const floorY = 0.004 * S.size, [lift, drop] = LIMP[role];
    _k.copy(curQ[i]);
    // girar traz outro ponto para baixo, então confere de novo até nada furar o chão
    for (let pass = 0, used = 0; pass < 5; pass++) {
      const y = lowest(i);
      if (pass && y >= floorY - 0.003 * S.size) break;
      // acima do chão, quem cai é a ponta (o cotovelo, a mão), não o ponto mais baixo
      if (y > floorY) tip(i);
      _b.copy(list[i].now).applyQuaternion(outQ); // junta
      const h = _b.y + out.y; _d.copy(_a).sub(_b); const L = _d.length();
      if (L < 1e-3) break;
      const have = asin(clamp(_d.y / L, -1, 1)), want = asin(clamp((floorY - h) / L, -1, 1));
      const goal = clamp(want - have, pass ? 0 : -drop * k, max(0, lift - used));
      const turn = goal;
      if (Math.abs(turn) < 1e-4) break;
      used += max(0, turn);
      _n.crossVectors(_d, Y);
      // apontando direto para baixo: dobra na direção dos pés
      if (_n.lengthSq() < 0.02 * L * L) { _c.set(0, -1, 0).applyQuaternion(outQ); _c.y = 0; if (_c.lengthSq() < 0.01) _c.set(0, 0, 1); _n.crossVectors(_c, Y); }
      _n.normalize().applyQuaternion(_i);
      _q.setFromAxisAngle(_n, turn).multiply(curQ[i]);
      setWorld(rig, i, _q, 1); refresh(rig, S.trees[i], i);
    }
    // chega macio e com velocidade limitada: membro mole não salta de um quadro para o outro
    const L = S.limp[i];
    _q.copy(curQ[i]).multiply(_t.copy(_k).invert());
    ease(L, _q, dt);
    _q.copy(L).multiply(_k);
    setWorld(rig, i, _q, 1); refresh(rig, S.trees[i], i);
  }
}
