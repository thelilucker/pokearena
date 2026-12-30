// Solucionador de corpo: roda depois da pose por ossos (boneAnim.js) e cuida do
// que uma soma de rotações não resolve sozinha.
//
//   1. pose neutra   braços de qualquer arquivo começam caídos do mesmo jeito
//   2. pés no chão   pernas por cinemática inversa; parado o pé não escorrega,
//                    andando ele segue um arco (apoio, impulso, passada)
//   3. folga         cotovelo e mão nunca entram no tronco
//
// Espaços: "corpo" é o espaço de rig.visual em repouso (pés em y = 0, frente +Z);
// "raiz" é o corpo já com o deslocamento de rig.out aplicado.
import * as THREE from 'three';
import { measureContact, fendArms, layDown, restHeight, settle } from './body-contact.js';

const V = () => new THREE.Vector3();
const Q = () => new THREE.Quaternion();
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

const _a = V(), _b = V(), _c = V(), _d = V(), _h = V(), _k = V(), _t = V(), _u = V(), _pole = V();
const _q = Q(), _r = Q(), _s = Q(), _yaw = Q(), _outQ = Q(), _outI = Q(), _pd = Q();
const _m = new THREE.Matrix4(), _mi = new THREE.Matrix4(), _e = new THREE.Euler(), _sc = V(), _pos = V();
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);

// ------------------------------------------------------------- pose neutra
// Aponta braço e antebraço (lado esquerdo; o direito espelha) para as direções dadas.
export function applyNeutral(visual, map, arms) {
  if (!arms || !map) return;
  for (const [side, sx] of [['L', 1], ['R', -1]]) {
    const chain = [`arm${side}`, `fore${side}`, `hand${side}`].map((n) => map[n] && visual.getObjectByName(map[n]));
    [arms.up, arms.fore].forEach((dir, i) => {
      const bone = chain[i], tip = chain[i + 1];
      if (!bone || !tip || !dir) return;
      visual.updateMatrixWorld(true);
      bone.getWorldPosition(_a); tip.getWorldPosition(_b).sub(_a).normalize();
      _c.set(dir[0] * sx, dir[1], dir[2]).normalize();
      _q.setFromUnitVectors(_b, _c);
      bone.parent.getWorldQuaternion(_r);
      _s.copy(_r).invert().multiply(_q).multiply(_r);
      bone.quaternion.premultiply(_s);
    });
  }
  visual.updateMatrixWorld(true);
}

// --------------------------------------------------------------- medidas
const GRID = 26;
const LEGS = [['thighL', 'shinL', 'footL', 1], ['thighR', 'shinR', 'footR', -1]];
const FRONT = [['armL', 'foreL', 'handL', 1], ['armR', 'foreR', 'handR', -1]];

function measure(rig, meshRoot) {
  const { list, parts, parentOf } = rig, n = list.length;
  const inTree = (i, root) => { while (i >= 0) { if (i === root) return true; i = parentOf[i]; } return false; };
  const kind = new Array(n).fill('torso'), foot = new Array(n).fill(-1);
  const mark = (root, k) => { if (root >= 0) for (let i = 0; i < n; i++) if (inTree(i, root)) kind[i] = k; };
  mark(parts.head ?? -1, 'head');
  for (const k of ['tails', 'ears', 'feelers', 'wings']) (parts[k] || []).forEach((b) => mark(b, 'loose'));
  for (const k of ['armL', 'armR']) mark(parts[k] ?? -1, 'arm');
  const ends = ['footL', 'footR', 'handL', 'handR'].map((k) => parts[k] ?? -1);
  const tail = new Set(); for (const b of parts.tails || []) for (let i = 0; i < n; i++) if (inTree(i, b)) tail.add(i);
  const trail = [];
  ends.forEach((e, k) => { if (e >= 0) for (let i = 0; i < n; i++) if (inTree(i, e)) foot[i] = k; });
  const boneAt = new Map(list.map((e, i) => [e.bone, i]));
  const sole = ends.map(() => ({ y: Infinity, z0: Infinity, z1: -Infinity }));
  const cloud = [], faces = [];
  const tri = [], reach = [0, 0], low = ends.map(() => []);
  const v = V();
  meshRoot.traverse((o) => {
    if (!o.isSkinnedMesh || o.userData?.isOutline) return;
    const pos = o.geometry.attributes.position, si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight;
    const own = new Int16Array(pos.count), P = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      let best = 0, w = -1;
      for (let k = 0; k < 4; k++) { const x = sw.getComponent(i, k); if (x > w) { w = x; best = si.getComponent(i, k); } }
      own[i] = boneAt.get(o.skeleton.bones[best]) ?? -1;
      o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld);
      v.toArray(P, i * 3);
      cloud.push([o, i, v.x, v.y, v.z, own[i]]);
      const f = own[i] >= 0 ? foot[own[i]] : -1;
      if (f >= 0) { const s = sole[f]; s.y = Math.min(s.y, v.y); }
      if (tail.has(own[i]) && v.y < (rig.height || 1.9) * 0.35) trail.push([o, i, v.x, v.y, v.z]);
    }
    for (let i = 0; i < pos.count; i++) {
      const f = own[i] >= 0 ? foot[own[i]] : -1;
      if (f >= 0 && P[i * 3 + 1] < sole[f].y + 0.08) { sole[f].z0 = Math.min(sole[f].z0, P[i * 3 + 2]); sole[f].z1 = Math.max(sole[f].z1, P[i * 3 + 2]); }
      if (f >= 0 && P[i * 3 + 1] < sole[f].y + 0.03) low[f].push([o, i, P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]);
      // grossura do antebraço: distância média ao eixo
      if (own[i] >= 0 && (own[i] === parts.foreL)) {
        const e = list[parts.foreL].pos, h = parts.handL >= 0 ? list[parts.handL].pos : null;
        if (h) { _a.fromArray(P, i * 3).sub(e); _b.copy(h).sub(e).normalize(); const d = _a.addScaledVector(_b, -_a.dot(_b)).length(); reach[0] += d; reach[1]++; }
      }
    }
    const ix = o.geometry.index, count = ix ? ix.count : pos.count;
    for (let i = 0; i < count; i += 3) {
      const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, c = ix ? ix.getX(i + 2) : i + 2;
      faces.push({ own: [own[a], own[b], own[c]], p: [a, b, c].map((q) => V().fromArray(P, q * 3)) });
      if ([a, b, c].every((q) => own[q] < 0 || kind[own[q]] === 'torso')) tri.push(P.slice(a * 3, a * 3 + 3), P.slice(b * 3, b * 3 + 3), P.slice(c * 3, c * 3 + 3));
    }
  });
  const probes = low.map((all, f) => soleProbes(all, sole[f], list, boneAt));
  // mapa lateral do tronco: até onde ele chega em |x| para cada (y, z)
  let y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const p of tri) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); z0 = Math.min(z0, p[2]); z1 = Math.max(z1, p[2]); }
  const side = new Float32Array(GRID * GRID), cell = Math.max(y1 - y0, z1 - z0) / GRID;
  for (let i = 0; i < tri.length; i += 3) {
    const [a, b, c] = [tri[i], tri[i + 1], tri[i + 2]];
    const span = Math.max(Math.hypot(a[1] - b[1], a[2] - b[2]), Math.hypot(a[1] - c[1], a[2] - c[2]), Math.hypot(c[1] - b[1], c[2] - b[2]));
    const m = clamp(Math.ceil(span / cell * 1.5), 1, 14);
    for (let u = 0; u <= m; u++) for (let w = 0; w <= m - u; w++) {
      const fu = u / m, fw = w / m, f = 1 - fu - fw;
      const gy = Math.min(GRID - 1, Math.floor((a[1] * f + b[1] * fu + c[1] * fw - y0) / (y1 - y0) * GRID));
      const gz = Math.min(GRID - 1, Math.floor((a[2] * f + b[2] * fu + c[2] * fw - z0) / (z1 - z0) * GRID));
      const k = gy * GRID + gz; side[k] = Math.max(side[k], Math.abs(a[0] * f + b[0] * fu + c[0] * fw));
    }
  }
  return { sole, probes, contact: measureContact(rig, cloud, faces, boneAt), trail: trail.length ? soleProbes(trail, { z0: 0, z1: 0 }, list, boneAt, 3, 24) : [], side: { v: side, y0, y1, z0, z1 }, thick: reach[1] ? reach[0] / reach[1] : 0.08 };
}

// Pontos da sola: poucos vértices espalhados, com os ossos que os movem. São eles que
// dizem onde o pé está de verdade; a altura do osso sozinha erra quando a pata dobra.
function soleProbes(all, sole, list, boneAt, grain = 9, most = 10) {
  const picks = new Map(), mid = (sole.z0 + sole.z1) / 2;
  for (const q of all.sort((a, b) => a[3] - b[3])) { const cell = `${Math.round(q[2] * grain)}:${Math.round((q[4] - mid) * grain)}`; if (!picks.has(cell) && picks.size < most) picks.set(cell, q); }
  return [...picks.values()].map(([o, i]) => probeOf(o, i, list, boneAt));
}
// um vértice da malha preso aos ossos que o movem; probeAt diz onde ele está agora
export function probeOf(o, i, list, boneAt) {
  const a = o.geometry.attributes, parts = [];
  for (let k = 0; k < 4; k++) {
    const w = a.skinWeight.getComponent(i, k), b = a.skinIndex.getComponent(i, k), n = boneAt.get(o.skeleton.bones[b]);
    if (w < 0.02 || n === undefined) continue;
    const p = V().fromBufferAttribute(a.position, i).applyMatrix4(o.bindMatrix).applyMatrix4(o.skeleton.boneInverses[b]).applyMatrix4(list[n].bone.matrixWorld);
    parts.push({ n, w, o: p.sub(list[n].pos).applyQuaternion(list[n].restQ.clone().invert()) });
  }
  const sum = parts.reduce((x, q) => x + q.w, 0) || 1;
  for (const q of parts) q.w /= sum;
  return parts;
}
export function probeAt(rig, parts, to) {
  to.set(0, 0, 0);
  for (const q of parts) to.addScaledVector(_v.copy(q.o).applyQuaternion(rig.curQ[q.n]).add(rig.list[q.n].now), q.w);
  return to;
}
const _p = V(), _v = V();
function lowest(rig, probes, m) {
  let y = Infinity;
  for (const parts of probes) {
    y = Math.min(y, probeAt(rig, parts, _p).applyMatrix4(m).y);
  }
  return y;
}

export function buildSolver(rig, meshRoot, visual, opts, cached) {
  const { list, parts } = rig;
  rig.parentOf = list.map((e) => e.parentIdx);
  for (const e of list) {
    e.pos = e.bone.getWorldPosition(V());
    e.restQ = e.parentRestQ.clone().multiply(e.restLocal);
    e.off = e.parentIdx >= 0 ? e.pos.clone().sub(list[e.parentIdx].pos).applyQuaternion(e.parentRestQ.clone().invert()) : null;
    e.now = e.pos.clone();
  }
  const data = cached || measure(rig, meshRoot);
  const subtree = (root) => { const s = new Set([root]); list.forEach((e, i) => { if (s.has(e.parentIdx)) s.add(i); }); return [...s].sort((a, b) => a - b); };
  const limb = ([a, b, c, sx], k, front) => {
    const i = [parts[a] ?? -1, parts[b] ?? -1, parts[c] ?? -1];
    if (i.some((q) => q < 0) || !Number.isFinite(data.sole[k].y)) return null;
    const [A, B, C] = i.map((q) => list[q].pos), up = B.clone().sub(A), lo = C.clone().sub(B);
    const axis = C.clone().sub(A).normalize(), bend = up.clone().addScaledVector(axis, -up.dot(axis));
    const len = up.length() + lo.length(), f = clamp(bend.length() / (0.12 * len), 0, 1);
    // joelho para a frente, cotovelo para trás, salvo quando o repouso já diz
    const pole = V().set(0, 0, front ? -1 : 1).multiplyScalar(1 - f).addScaledVector(bend.normalize(), f).normalize();
    return {
      root: i[0], mid: i[1], end: i[2], sx, front, up, lo, la: up.length(), lb: lo.length(), pole,
      home: C.clone(), sole: data.sole[k].y, high: C.y - data.sole[k].y, toe: data.sole[k].z1 - C.z, heel: C.z - data.sole[k].z0,
      tree: subtree(i[0]), probes: data.probes[k], fix: 0, leg: k,
      // passo em curso: posição no mundo, origem, progresso (1 = apoiado)
      p: V(), from: V(), t: 1, lift: 0, pitch: 0, fresh: true, dur: 0.16, w: 0, air: 0,
    };
  };
  const legs = LEGS.map((l, k) => limb(l, k, false)).filter(Boolean);
  if (opts.quad || opts.fours) legs.push(...FRONT.map((l, k) => limb(l, k + 2, true)).filter(Boolean));
  const chest = parts.spine?.length ? parts.spine[parts.spine.length - 1] : parts.hips ?? -1;
  const arms = opts.quad || opts.wings ? [] : FRONT.map(([a, b, c, sx]) => ({ root: parts[a] ?? -1, mid: parts[b] ?? -1, end: parts[c] ?? -1, sx, push: 0, tuck: 0 }))
    .filter((q) => q.root >= 0 && q.mid >= 0 && q.end >= 0).map((q) => ({ ...q, tree: subtree(q.root), rest: subtree(q.mid) }));
  rig.solver = { data, legs, arms, chest, visual, opts, trees: list.map((_, i) => subtree(i)), w: 0, sink: 0, fours: 0, size: opts.height || 1.9, tmp: list.map(() => Q()) };
  return data;
}

// ------------------------------------------------------------------ apoio
export function refresh(rig, tree, from) {
  const { list, curQ } = rig;
  for (const i of tree) {
    if (i <= from) continue;
    const e = list[i];
    curQ[i].copy(curQ[e.parentIdx]).multiply(e.bone.quaternion);
    e.now.copy(e.off).applyQuaternion(curQ[e.parentIdx]).add(list[e.parentIdx].now);
  }
}
export function setWorld(rig, i, world, w) {
  const { list, curQ } = rig, e = list[i];
  if (w < 1) curQ[i].slerp(world, w); else curQ[i].copy(world);
  const qp = e.parentIdx >= 0 ? curQ[e.parentIdx] : e.parentRestQ;
  e.bone.quaternion.copy(qp).invert().multiply(curQ[i]);
}

function solveLeg(rig, L, target, footQ, w) {
  const { list, curQ } = rig, root = list[L.root], mid = list[L.mid];
  _h.copy(root.now);
  // giro do quadril em relação ao repouso: leva junto a torção e o lado do joelho
  const par = root.parentIdx;
  if (par >= 0) _pd.copy(curQ[par]).multiply(_q.copy(list[par].restQ).invert()); else _pd.identity();
  _u.copy(target).sub(_h);
  const len = _u.length() || 1e-4, d = clamp(len, Math.abs(L.la - L.lb) * 1.05 + 1e-3, (L.la + L.lb) * 0.997);
  _u.divideScalar(len);
  _pole.copy(L.pole).applyQuaternion(_pd);
  _pole.addScaledVector(_u, -_pole.dot(_u));
  if (_pole.lengthSq() < 1e-6) _pole.set(0, 0, 1).addScaledVector(_u, -_u.z);
  _pole.normalize();
  const ca = clamp((L.la * L.la + d * d - L.lb * L.lb) / (2 * L.la * d), -1, 1), sa = Math.sqrt(1 - ca * ca);
  _k.copy(_h).addScaledVector(_u, ca * L.la).addScaledVector(_pole, sa * L.la);
  _t.copy(_h).addScaledVector(_u, d);
  // coxa
  _a.copy(L.up).applyQuaternion(_pd).normalize(); _b.copy(_k).sub(_h).normalize();
  _r.setFromUnitVectors(_a, _b).multiply(_pd);
  _s.copy(_r).multiply(root.restQ);
  setWorld(rig, L.root, _s, w);
  // canela
  _a.copy(L.lo).applyQuaternion(_r).normalize(); _b.copy(_t).sub(_k).normalize();
  _q.setFromUnitVectors(_a, _b).multiply(_r);
  _s.copy(_q).multiply(mid.restQ);
  refresh(rig, L.tree, L.root);
  setWorld(rig, L.mid, _s, w);
  refresh(rig, L.tree, L.mid);
  _s.copy(footQ).multiply(list[L.end].restQ);
  setWorld(rig, L.end, _s, w);
  refresh(rig, L.tree, L.end);
  return len - (L.la + L.lb) * 0.985;
}

// Arco do pé em um ciclo: devolve avanço (-0.5…0.5), altura (0…1) e giro da sola.
const _arc = { along: 0, y: 0, pitch: 0 };
export function footArc(phase, duty) {
  const p = phase - Math.floor(phase);
  if (p < duty) {
    const u = p / duty;
    _arc.along = 0.5 - u; _arc.y = 0;
    _arc.pitch = -0.22 * (1 - smooth(u / 0.22)) + 0.55 * smooth((u - 0.62) / 0.38);
  } else {
    // passada: sai com a mesma velocidade do apoio, para o arco não ter quinas
    const v = (p - duty) / (1 - duty), m = -(1 - duty) / duty * 0.55, v2 = v * v, v3 = v2 * v;
    _arc.along = -0.5 * (2 * v3 - 3 * v2 + 1) + m * (v3 - 2 * v2 + v) + 0.5 * (3 * v2 - 2 * v3) + m * (v3 - v2);
    _arc.y = Math.sin(Math.PI * Math.pow(v, 0.82));
    _arc.pitch = v < 0.45 ? 0.55 + 0.35 * Math.sin(v / 0.45 * Math.PI) - 0.55 * smooth(v / 0.45) : -0.30 * smooth((v - 0.45) / 0.45);
  }
  return _arc;
}

// step = { w, amp, dx, dz, legs: [{phase, duty, stride, lift}] } vindo da marcha
export function solveBody(rig, actor, dt) {
  const S = rig.solver;
  if (!S) return;
  const { list, curQ, out } = rig, size = S.size;
  S.fours += ((rig.foursBlend || 0) - S.fours) * (1 - Math.exp(-13 * dt));
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    if (e.off) e.now.copy(e.off).applyQuaternion(curQ[e.parentIdx]).add(list[e.parentIdx].now);
  }
  solveArms(rig, dt);
  fendArms(rig, S, dt);

  // nocauteado: nada de pés presos; o tronco apoia no chão e o resto fica mole
  if (actor.dead && rig.fallen !== undefined) {
    _outQ.setFromEuler(_e.set(out.rx, out.ry, out.rz));
    S.w = S.sink = 0; for (const L of S.legs) L.fresh = true;
    // acomoda por cerca de um segundo e para: corpo no chão não fica se mexendo
    const calm = dt * clamp((1.5 - (actor.deathTime || 0)) / 0.5, 0, 1);
    settle(rig, S, out, _outQ, _e, rig.fallen, calm);
    out.y = restHeight(rig, S, _outQ, rig.fallen);
    layDown(rig, S, out, _outQ, rig.fallen, calm);
    fendArms(rig, S, calm, 'lain');
    return;
  }
  if (S.limp) { S.limp = S.lean = null; for (const A of S.arms) A.lain = null; }

  // ---------------------------------------------------------------- pernas
  const step = rig.step, moving = step?.w || 0;
  const plant = rig.plantOk ? 1 : 0;
  S.w += (plant - S.w) * (1 - Math.exp(-(plant ? 16 : 24) * dt));
  if (!S.legs.length) return;
  if (S.w < 0.004) { S.w = 0; S.sink *= Math.exp(-12 * dt); for (const L of S.legs) L.fresh = true; return; }

  _e.set(out.rx, out.ry, out.rz); _outQ.setFromEuler(_e); _outI.copy(_outQ).invert();
  _m.compose(_pos.set(out.x, out.y, out.z), _outQ, _sc.set(out.sx, out.sy, out.sz)); _mi.copy(_m).invert();
  const sizer = S.visual.parent, root = sizer?.parent, k = (sizer?.scale.x || 1) * (root?.scale.x || 1), yaw = root ? root.rotation.y : 0, cy = Math.cos(yaw), sy = Math.sin(yaw);
  const rx = root ? root.position.x : 0, rz = root ? root.position.z : 0;
  // o pé aponta para onde o corpo aponta, sem a inclinação dele
  _yaw.setFromAxisAngle(Y, out.ry);
  let stepping = 0, deficit = -1;
  for (const L of S.legs) if (L.t < 1) stepping++;
  const most = S.legs.length > 2 ? 2 : 1;

  for (let n = 0; n < S.legs.length; n++) {
    const L = S.legs[n], loose = rig.freeLeg?.[L.leg] || 0, base = (L.front && !S.opts.quad ? S.w * S.fours : S.w) * (1 - loose);
    if (base < 0.004) { L.fresh = true; continue; }
    // onde a pose quer o pé
    _d.copy(list[L.end].now).applyMatrix4(_m);
    if (L.front && !S.opts.quad) _d.set(L.home.x * 0.8, L.high, S.size * 0.26);
    const spread = S.opts.width || 1;
    let wx = _d.x + (spread - 1) * L.home.x, wz = _d.z + (rig.stagger || 0) * size * (L.front ? -0.5 : 1) * L.sx, lift = Math.max(0, _d.y - L.high - 0.09 * size), pitch = 0;
    const gx = rx + k * (wx * cy + wz * sy), gz = rz + k * (wz * cy - wx * sy);
    if (L.fresh) { L.p.set(gx, 0, gz); L.t = 1; L.lift = 0; L.pitch = 0; L.air = 0; L.fresh = false; }
    if (rig.plantFree) {
      // investida: os pés acompanham a pose, só não atravessam o chão
      L.p.set(gx, 0, gz); L.t = 1; lift = Math.max(0, _d.y - L.high);
    } else if (moving < 0.6) {
      // parado: o pé fica onde está; se o corpo se afastar demais, dá um passinho
      const far = Math.hypot(gx - L.p.x, gz - L.p.z) / k;
      if (far > 0.9 * size) { L.p.set(gx, 0, gz); L.t = 1; }
      if (L.t >= 1 && far > (S.opts.quad ? 0.13 : 0.115) * size && (stepping < most || far > 0.32 * size)) {
        L.t = 0; L.from.copy(L.p); L.dur = clamp(0.26 - 0.18 * far / size, 0.10, 0.24); stepping++;
      }
      // empurrado depressa demais para dar um passo: o pé desliza junto em vez de a
      // perna esticar atrás do corpo
      const reach = 0.42 * size, gap = Math.hypot(gx - L.p.x, gz - L.p.z) / k;
      if (gap > reach) { const q = 1 - reach / gap; const mx = (gx - L.p.x) * q, mz = (gz - L.p.z) * q; L.p.x += mx; L.p.z += mz; L.from.x += mx; L.from.z += mz; }
      if (L.t < 1) {
        L.t = Math.min(1, L.t + dt / L.dur);
        const v = smooth(L.t);
        L.p.set(L.from.x + (gx - L.from.x) * v, 0, L.from.z + (gz - L.from.z) * v);
        lift += Math.sin(Math.PI * L.t) * 0.035 * size;
        pitch = 0.35 * Math.sin(Math.PI * Math.min(1, L.t * 1.3));
      }
    } else L.t = 1;
    // de volta ao espaço da raiz
    let ax = ((L.p.x - rx) * cy - (L.p.z - rz) * sy) / k, az = ((L.p.x - rx) * sy + (L.p.z - rz) * cy) / k;
    if (moving > 0.001) {
      const g = step.legs[n] || step.legs[n % 2], arc = footArc(g.phase, g.duty);
      const mx = L.home.x * spread * (step.narrow || 1) + arc.along * g.stride * step.dx + out.x * 0.5;
      const mz = (L.front && !S.opts.quad ? size * 0.20 : L.home.z + (step.shift || 0) * size) + arc.along * g.stride * step.dz;
      ax += (mx - ax) * moving; az += (mz - az) * moving;
      lift += (arc.y * g.lift - lift) * moving;
      pitch += (arc.pitch * step.dz * (L.front ? 0.8 : 1) - pitch) * moving;
      if (moving >= 0.6) L.p.set(rx + k * (ax * cy + az * sy), 0, rz + k * (az * cy - ax * sy));
    }
    lift += (rig.hopY || 0) * size;
    const f = 1 - Math.exp(-40 * dt);
    L.lift += (lift - L.lift) * f; L.pitch += (pitch - L.pitch) * f;
    // girar a sola em torno da ponta (impulso) ou do calcanhar (chegada)
    const s = Math.sin(L.pitch), rise = L.pitch > 0 ? L.toe * s : -L.heel * s;
    const y = L.high + L.lift + Math.max(0, rise) + L.fix;
    _c.set(ax, y, az).applyMatrix4(_mi);
    _r.setFromAxisAngle(X, L.pitch).premultiply(_yaw).premultiply(_outI);
    _s.copy(_r);
    const over = solveLeg(rig, L, _c, S.tmp[L.end].copy(_s), base);
    // a sola medida tem de ficar na altura pedida: nem dentro do chão, nem acima dele
    if (base > 0.5 && L.probes.length) L.fix = clamp(L.fix + (L.lift - lowest(rig, L.probes, _m)) * (1 - Math.exp(-24 * dt)), -0.14 * size, 0.14 * size);
    if (L.lift < 0.03 * size && moving < 0.5) deficit = Math.max(deficit, over);
  }
  // a cauda arrasta por cima do chão, nunca por dentro: sobe devagar o quanto faltar
  if (S.data.trail.length) {
    const y = lowest(rig, S.data.trail, _m) / size;
    S.tail = clamp((S.tail || 0) + (y < 0.004 ? (0.01 - y) * 14 : y > 0.03 ? -0.12 : 0) * dt, 0, 0.6);
  }
  // perna curta demais para alcançar o chão: o corpo desce um pouco
  const want = clamp(deficit, 0, 0.10 * size);
  S.sink += ((deficit > -0.01 * size ? S.sink + want : S.sink * 0.9) - S.sink) * (1 - Math.exp(-20 * dt));
  S.sink = clamp(S.sink, 0, 0.10 * size);
}

// ------------------------------------------------------------------ folga
function sideAt(side, y, z) {
  const gy = (y - side.y0) / (side.y1 - side.y0) * GRID - 0.5, gz = (z - side.z0) / (side.z1 - side.z0) * GRID - 0.5;
  if (gy < -1 || gy > GRID || gz < -1 || gz > GRID) return 0;
  const y0 = Math.floor(gy), z0 = Math.floor(gz), fy = gy - y0, fz = gz - z0;
  const g = (a, b) => (a < 0 || b < 0 || a >= GRID || b >= GRID ? 0 : side.v[a * GRID + b]);
  return (g(y0, z0) * (1 - fz) + g(y0, z0 + 1) * fz) * (1 - fy) + (g(y0 + 1, z0) * (1 - fz) + g(y0 + 1, z0 + 1) * fz) * fy;
}

function solveArms(rig, dt) {
  const S = rig.solver, { list, curQ } = rig;
  if (!S.arms.length || S.chest < 0) return;
  const chest = list[S.chest], pad = S.data.thick * (S.opts.pad ?? 0.85);
  // peito agora → peito em repouso
  _pd.copy(curQ[S.chest]).multiply(_q.copy(chest.restQ).invert()); const inv = S.tmp[S.chest].copy(_pd).invert();
  const local = (p, to) => to.copy(p).sub(chest.now).applyQuaternion(inv).add(chest.pos);
  const free = S.fours;
  for (const A of S.arms) {
    const depth = (p, r) => { const l = local(p, _c); return sideAt(S.data.side, l.y, l.z) + r - l.x * A.sx; };
    // cotovelo: abre o braço; mão: abre o antebraço
    for (const [bone, tip, tree, key, amount] of [[A.root, A.mid, A.tree, 'push', 1], [A.mid, A.end, A.rest, 'tuck', 1]]) {
      const pivot = list[bone].now, L = list[tip].now.distanceTo(pivot) || 0.1;
      const deep = Math.max(depth(list[tip].now, pad), depth(_h.copy(pivot).lerp(list[tip].now, 0.6), pad));
      const need = clamp(A[key] * 0 + (deep > 0 ? deep / L : 0), 0, 1.1) * amount * (1 - free);
      A[key] += (need - A[key]) * (1 - Math.exp(-(need > A[key] ? 26 : 9) * dt));
      if (A[key] < 0.004) continue;
      _a.copy(Z).applyQuaternion(_pd);
      _q.setFromAxisAngle(_a, A[key] * A.sx);
      _s.copy(_q).multiply(curQ[bone]);
      setWorld(rig, bone, _s, 1);
      refresh(rig, tree, bone);
    }
  }
}
