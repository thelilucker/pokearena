// Corpo dos treinadores: aplica uma pose completa ao esqueleto.
//
// Uma pose descreve o corpo inteiro. Os braços são direções no espaço do corpo
// (+X esquerda, +Y cima, +Z frente); o quadril se desloca e gira sobre os pés,
// que ficam presos ao chão por cinemática inversa; as mãos fecham com `fist`.
import * as THREE from 'three';
import { rotateBone, aimBone } from './trainer-models.js';

// hip: [x, y, z]; yaw/twist: giro do quadril e do tronco; bend/lean: inclinação à
// frente e para o lado; footL/footR: [x, altura, z, ponta do pé]
export const STAND = {
  hip: [0, -0.06, 0], yaw: -0.16, twist: 0, bend: 0.03, lean: 0, headP: 0, headY: 0, headR: 0,
  footL: [0.25, 0, 0.12, 0], footR: [-0.27, 0, -0.12, 0],
  armL: [0.44, -0.88, 0.10], foreL: [0.10, -0.80, 0.58], armR: [-0.44, -0.88, 0.10], foreR: [-0.10, -0.80, 0.58],
  fistL: 0.55, fistR: 0.55,
};
const CHANNELS = Object.keys(STAND);
// atraso de cada parte, do quadril para as pontas: é o que dá o chicote
const LAG = { twist: 0.025, bend: 0.02, armL: 0.01, foreL: 0.035, armR: 0.01, foreR: 0.032, headP: 0.04, headY: 0.03, headR: 0.04, fistL: 0.03, fistR: 0.03 };

export const newPose = () => Object.fromEntries(CHANNELS.map((c) => [c, Array.isArray(STAND[c]) ? [...STAND[c]] : STAND[c]]));

// Prepara um movimento para um treinador: completa as chaves (canal ausente repete
// o da anterior; `home` volta à postura dele) e resolve as mãos que encostam no corpo.
export function makeClip(root, front, keys, { stand, robe } = {}) {
  const over = (base, k) => {
    const out = { ...base, ...k };
    // braço livre solta a mão que estava apoiada
    for (const s of ['L', 'R']) if ((k[`arm${s}`] || k[`fore${s}`]) && !k[`touch${s}`]) delete out[`touch${s}`];
    return out;
  };
  const rest = over(STAND, stand || {}), full = [];
  for (const { home, ...k } of keys) full.push(over(home || !full.length ? rest : full[full.length - 1], k));
  for (const k of full) {
    if (robe) {
      const foot = (f) => [Math.sign(f[0]) * Math.min(Math.abs(f[0]), 0.18), f[1] * 0.5, f[2] * 0.55, f[3]];
      k.footL = foot(k.footL); k.footR = foot(k.footR); k.hip = [k.hip[0], k.hip[1], k.hip[2] * 0.6];
    }
    if (k.touchL || k.touchR) { applyBody(root, k, front, 0, 0, 0); for (const s of ['L', 'R']) if (k[`touch${s}`]) reach(root, k, s); }
  }
  return { keys: full, end: full[full.length - 1].t, loop: keys.loop ?? null };
}

// direções do braço que levam o pulso ao ponto pedido, com o modelo já na pose
function reach(root, k, s) {
  const [name, x, y, z, ...pole] = k[`touch${s}`], rig = root.userData.trainerRig, rest = root.userData.bodyRest, bone = rig[name];
  const l1 = rest[`a1${s}`], l2 = rest[`a2${s}`], unit = (l1 + l2) / 0.86;
  const inv = root.getWorldQuaternion(new THREE.Quaternion()).invert();
  const turn = inv.clone().multiply(bone.getWorldQuaternion(new THREE.Quaternion())).multiply(rest.turn[name] || new THREE.Quaternion());
  if (!rest.turn[name]) turn.identity();
  const from = worldPos(rig[`arm${s}`], new THREE.Vector3());
  const to = worldPos(bone, new THREE.Vector3()).sub(from).applyQuaternion(inv).add(new THREE.Vector3(x, y, z).multiplyScalar(unit).applyQuaternion(turn));
  const d = THREE.MathUtils.clamp(to.length(), Math.abs(l1 - l2) + 0.05 * unit, (l1 + l2) * 0.995);
  to.normalize();
  const side = new THREE.Vector3(...pole);
  side.addScaledVector(to, -side.dot(to)).normalize();
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d), up = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const elbow = to.clone().multiplyScalar(along).addScaledVector(side, up);
  k[`arm${s}`] = elbow.clone().normalize().toArray();
  k[`fore${s}`] = to.multiplyScalar(d).sub(elbow).normalize().toArray();
}

// curva suave que passa por todas as chaves (Hermite com intervalos desiguais)
function curve(keys, name, t, i, c) {
  const get = (k) => (c < 0 ? k[name] : k[name][c]);
  const slope = (j) => {
    if (j <= 0 || j >= keys.length - 1) return 0;
    const l = keys[j - 1], m = keys[j], r = keys[j + 1];
    const d0 = (get(m) - get(l)) / (m.t - l.t), d1 = (get(r) - get(m)) / (r.t - m.t);
    // nos extremos do movimento a curva para de fato, sem passar do ponto
    return d0 * d1 <= 0 ? 0 : (2 * d0 * d1) / (d0 + d1);
  };
  const a = keys[i], b = keys[i + 1], h = b.t - a.t, u = (t - a.t) / h, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * get(a) + (u3 - 2 * u2 + u) * h * slope(i) + (3 * u2 - 2 * u3) * get(b) + (u3 - u2) * h * slope(i + 1);
}

// Entre duas direções quase opostas a mistura passaria pelo centro e o braço
// viraria de uma vez: ele abre um arco pela frente do corpo.
const ARC = { armL: [0.55, 0.1, 0.8], foreL: [0.55, 0.3, 0.8], armR: [-0.55, 0.1, 0.8], foreR: [-0.55, 0.3, 0.8] };
function arc(name, a, b, u, v) {
  const side = ARC[name];
  if (!side) return;
  const dot = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b) || 1);
  if (dot > 0.2) return;
  const k = Math.min(1, (0.2 - dot) / 0.8) * 16 * (u * (1 - u)) ** 2;
  for (let c = 0; c < 3; c++) v[c] += side[c] * k;
}

export function samplePose(clip, time, out) {
  const { keys, loop } = clip, n = keys.length;
  for (const name of CHANNELS) {
    let t = time - (LAG[name] || 0);
    if (loop !== null && t > clip.end) t = loop + ((t - loop) % (clip.end - loop));
    t = Math.min(clip.end, Math.max(keys[0].t, t));
    let i = 0;
    while (i < n - 2 && t > keys[i + 1].t) i++;
    if (n === 1) { if (Array.isArray(out[name])) out[name].splice(0, 9, ...keys[0][name]); else out[name] = keys[0][name]; continue; }
    if (Array.isArray(out[name])) {
      for (let c = 0; c < out[name].length; c++) out[name][c] = curve(keys, name, t, i, c);
      arc(name, keys[i][name], keys[i + 1][name], (t - keys[i].t) / (keys[i + 1].t - keys[i].t), out[name]);
    }
    else out[name] = curve(keys, name, t, i, -1);
  }
  return out;
}

// Mistura de uma direção para outra girando em ritmo constante, sem atravessar o corpo.
const _da = new THREE.Vector3(), _db = new THREE.Vector3(), _dm = new THREE.Vector3(), _dq = new THREE.Quaternion(), _di = new THREE.Quaternion();
function swing(name, a, b, k, out) {
  _da.fromArray(a).normalize(); _db.fromArray(b).normalize();
  let from = _da, to = _db, u = k;
  if (_da.dot(_db) < 0.2) { // quase opostas: passa pela frente
    _dm.fromArray(ARC[name]).add(_da).add(_db).normalize();
    const first = _da.angleTo(_dm), second = _dm.angleTo(_db), at = first / (first + second || 1);
    if (k < at) { to = _dm; u = k / at; } else { from = _dm; u = (k - at) / (1 - at || 1); }
  }
  _di.identity().slerp(_dq.setFromUnitVectors(from, to), u);
  _dm.copy(from).applyQuaternion(_di).toArray(out);
}

// maior giro de braço entre duas poses, de 0 a 1 (meia volta)
export function armTravel(a, b) {
  let most = 0;
  for (const name in ARC) most = Math.max(most, _da.fromArray(a[name]).angleTo(_db.fromArray(b[name])) / Math.PI);
  return most;
}

export function mixPose(a, b, k, out) {
  for (const name of CHANNELS) {
    if (Array.isArray(out[name])) {
      if (ARC[name] && k > 0 && k < 1) swing(name, a[name], b[name], k, out[name]);
      else for (let c = 0; c < out[name].length; c++) out[name][c] = a[name][c] + (b[name][c] - a[name][c]) * k;
    }
    else out[name] = a[name] + (b[name] - a[name]) * k;
  }
  return out;
}

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const _dir = new THREE.Vector3(), _hip = new THREE.Vector3(), _foot = new THREE.Vector3(), _knee = new THREE.Vector3();
const _to = new THREE.Vector3(), _pole = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _wq = new THREE.Quaternion();
const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion();
const worldPos = (o, out) => out.setFromMatrixPosition(o.matrixWorld);

function plantLeg(root, rig, side, f, baseYaw, rest) {
  const thigh = rig[`thigh${side}`], shin = rig[`shin${side}`], foot = rig[`foot${side}`];
  if (!thigh || !shin || !foot) return;
  const origin = root.parent;
  const pitch = f[3];
  worldPos(thigh, _hip);
  // ponta do pé no chão quando o calcanhar levanta
  _foot.set(f[0], rest.ankle + f[1] + Math.max(0, pitch) * 0.18, f[2] + Math.max(0, pitch) * 0.10).applyAxisAngle(Y, baseYaw);
  origin.localToWorld(_foot);
  const l1 = rest[`l1${side}`], l2 = rest[`l2${side}`];
  _to.copy(_foot).sub(_hip);
  const d = Math.min(_to.length(), (l1 + l2) * 0.999);
  _to.normalize();
  root.getWorldQuaternion(_wq);
  _pole.set(side === 'L' ? 0.22 : -0.22, 0, 1).applyQuaternion(_wq);
  _pole.addScaledVector(_to, -_pole.dot(_to)).normalize();
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d), up = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  _knee.copy(_hip).addScaledVector(_to, along).addScaledVector(_pole, up);
  const inv = _q.copy(_wq).invert();
  aimBone(root, thigh, _dir.copy(_knee).sub(_hip).normalize().applyQuaternion(inv));
  shin.updateWorldMatrix(false, false); // a coxa acabou de girar
  worldPos(shin, _knee);
  aimBone(root, shin, _dir.copy(_foot).sub(_knee).normalize().applyQuaternion(_q.copy(_wq).invert()));
  // o pé mantém a direção do chão, sem girar junto com o quadril
  origin.getWorldQuaternion(_qa);
  _qa.multiply(_qb.setFromAxisAngle(Y, baseYaw + (side === 'L' ? 0.1 : -0.55))).multiply(_qb.setFromAxisAngle(X, pitch)).multiply(rest[`foot${side}`]);
  foot.parent.getWorldQuaternion(_q2);
  foot.quaternion.copy(_q2.invert().multiply(_qa));
  foot.updateWorldMatrix(false, true);
}

function measureRest(root, rig) {
  const a = new THREE.Vector3(), b = new THREE.Vector3(), inv = root.getWorldQuaternion(new THREE.Quaternion()).invert(), rest = {};
  for (const s of ['L', 'R']) {
    if (!rig[`foot${s}`]) continue;
    rest[`l1${s}`] = worldPos(rig[`thigh${s}`], a).distanceTo(worldPos(rig[`shin${s}`], b));
    rest[`l2${s}`] = worldPos(rig[`shin${s}`], a).distanceTo(worldPos(rig[`foot${s}`], b));
    rest[`foot${s}`] = inv.clone().multiply(rig[`foot${s}`].getWorldQuaternion(new THREE.Quaternion()));
    rest[`a1${s}`] = worldPos(rig[`arm${s}`], a).distanceTo(worldPos(rig[`fore${s}`], b));
    rest[`a2${s}`] = worldPos(rig[`fore${s}`], a).distanceTo(worldPos(rig[`hand${s}`], b));
    rest.ankle = root.parent.worldToLocal(worldPos(rig[`foot${s}`], a)).y;
  }
  rest.skirt = [];
  for (const s of ['L', 'R']) {
    const thigh = rig[`thigh${s}`];
    for (const bone of rig.hips.children) if (bone.name.startsWith(`${s}Skirt`)) rest.skirt.push({ bone, rest: bone.quaternion.clone(), thigh, inv: thigh.userData.restQuat.clone().invert(), k: 0.75 });
  }
  // capa: fileiras de ossos presas ao peito, com a direção de cada um em repouso
  rest.cape = [];
  if (root.userData.cape) for (const c of rig.spine.children) if (/Parts[AB]?1$/.test(c.name)) {
    for (let bone = c, depth = 0; bone; bone = bone.children.find((o) => o.isBone), depth++) {
      rest.cape.push({ bone, depth, phase: worldPos(c, a).x * 0.7, rest: inv.clone().multiply(bone.getWorldQuaternion(new THREE.Quaternion())) });
    }
  }
  rest.turn = {};
  for (const name of ['head', 'spine', 'hips']) rest.turn[name] = inv.clone().multiply(rig[name].getWorldQuaternion(new THREE.Quaternion())).invert();
  // dedos: eixo de fechar, no espaço de cada osso (na pose de repouso a palma olha para baixo)
  rest.fingers = [];
  for (const s of ['L', 'R']) {
    const curl = (bone, depth, thumb) => {
      const q = inv.clone().multiply(bone.getWorldQuaternion(new THREE.Quaternion())).invert();
      const turn = thumb && !depth ? X.clone() : Z.clone().multiplyScalar(s === 'L' ? -1 : 1);
      rest.fingers.push({ bone, side: s, rest: bone.quaternion.clone(), axis: turn.applyQuaternion(q), amount: thumb ? 0.75 : [1.25, 1.5, 1.0][depth] || 1 });
      for (const c of bone.children) if (c.isBone) curl(c, depth + 1, thumb);
    };
    const roots = (rig[`hand${s}`]?.children || []).filter((c) => c.isBone && c.children.length);
    roots.forEach((c, i) => curl(c, 0, i === 0));
    rest[`palm${s}`] = rig[`hand${s}`]?.children.find((c) => c.isBone && !c.children.length) || null;
  }
  return rest;
}

// Aplica a pose ao modelo. alive: respiração e balanço contínuos; aim: para onde
// o treinador olha, em radianos a partir da frente dele.
export function applyBody(root, pose, baseYaw, time, aim = 0, alive = 1) {
  const rig = root.userData.trainerRig;
  if (!rig?.spine) return;
  for (const bone of Object.values(rig)) if (bone?.userData.restQuat) bone.quaternion.copy(bone.userData.restQuat);
  const waist = rig.spine.parent;
  if (!waist.userData.restQuat) waist.userData.restQuat = waist.quaternion.clone();
  waist.quaternion.copy(waist.userData.restQuat);
  if (!root.userData.bodyRest) {
    root.position.set(0, root.userData.restY || 0, 0);
    root.rotation.set(0, baseYaw, 0);
    root.updateMatrixWorld(true);
    root.userData.bodyRest = measureRest(root, rig);
  }
  const rest = root.userData.bodyRest, s = Math.sin;

  const breath = s(time * 2.1) * 0.014 * alive, sway = s(time * 0.83) * alive;
  root.position.set(pose.hip[0] + sway * 0.012, 0, pose.hip[2]).applyAxisAngle(Y, baseYaw);
  root.position.y = (root.userData.restY || 0) + pose.hip[1] - Math.abs(sway) * 0.006 + breath * 0.5;
  const yaw = pose.yaw + aim * 0.35;
  root.rotation.set(0, baseYaw + yaw, 0);
  root.updateMatrixWorld(true);

  // a coluna divide a inclinação e a torção entre cintura e peito
  rotateBone(root, waist, X, pose.bend * 0.5);
  rotateBone(root, waist, Z, pose.lean * 0.6 - sway * 0.012);
  rotateBone(root, waist, Y, pose.twist * 0.4);
  rotateBone(root, rig.spine, X, pose.bend * 0.5 - breath);
  rotateBone(root, rig.spine, Z, pose.lean * 0.4 + sway * 0.016);
  rotateBone(root, rig.spine, Y, pose.twist * 0.6);
  // o olhar fica no alvo enquanto o corpo gira
  const look = pose.headY + (aim - yaw - pose.twist) * 0.85 + s(time * 0.47 + 1) * s(time * 0.29) * 0.16 * alive;
  rotateBone(root, rig.head, Y, THREE.MathUtils.clamp(look, -1.05, 1.05));
  rotateBone(root, rig.head, X, pose.headP - pose.bend * 0.65 + breath * 0.8);
  rotateBone(root, rig.head, Z, pose.headR + s(time * 0.61) * 0.025 * alive);

  for (const [key, ph] of [['armL', 0], ['foreL', 0.9], ['armR', 0.5], ['foreR', 1.5]]) {
    const v = pose[key], w = s(time * 2.1 - ph) * 0.022 * alive;
    aimBone(root, rig[key], _dir.set(v[0], v[1], v[2] + w).normalize());
  }
  for (const f of rest.fingers) f.bone.quaternion.copy(f.rest).multiply(_q.setFromAxisAngle(f.axis, f.amount * (f.side === 'L' ? pose.fistL : pose.fistR)));
  plantLeg(root, rig, 'L', pose.footL, baseYaw, rest);
  plantLeg(root, rig, 'R', pose.footR, baseYaw, rest);
  // a saia acompanha as coxas, em vez de ser atravessada por elas
  for (const { bone, rest: q, thigh, inv, k } of rest.skirt) {
    _qa.copy(thigh.quaternion).multiply(inv); // quanto a coxa girou, no espaço do quadril
    bone.quaternion.copy(_qb.identity().slerp(_qa, k)).multiply(q);
  }
  if (rest.cape.length) {
    // o tecido pende do peito e chega depois do corpo quando ele gira
    const full = baseYaw + yaw + pose.twist, dt = THREE.MathUtils.clamp(time - (rest.capeT ?? time), 0, 0.1);
    rest.capeT = time;
    rest.capeYaw = alive && dt ? full + ((rest.capeYaw ?? full) - full) * Math.exp(-6 * dt) : full;
    const drag = THREE.MathUtils.clamp(rest.capeYaw - full, -0.6, 0.6);
    // inclinado, ele acompanha as costas; perna para trás levanta a barra
    const lift = Math.max(0, pose.hip[2] - Math.min(pose.footL[2], pose.footR[2]) - 0.15) * 0.55;
    root.parent.getWorldQuaternion(_wq);
    for (const { bone, depth, phase, rest: q } of rest.cape) {
      const w = depth / 3;
      _qa.setFromAxisAngle(Y, full + drag * w).multiply(_qb.setFromAxisAngle(X, pose.bend * (1.1 - 0.15 * w) + lift * w + (0.012 + 0.035 * w) * s(time * 1.5 - depth * 0.8 + phase) * alive));
      bone.parent.getWorldQuaternion(_q2);
      bone.quaternion.copy(_q2.invert().multiply(_wq).multiply(_qa).multiply(q));
      bone.updateWorldMatrix(false, false);
    }
  }
  const cane = root.userData.cane;
  if (cane) { // a bengala pende da mão, sempre de pé
    root.getWorldQuaternion(_wq);
    cane.parent.getWorldQuaternion(_q2);
    cane.quaternion.copy(_q2.invert().multiply(_wq).multiply(cane.userData.stand));
  }
  root.updateMatrixWorld(true);
}

// centro de uma bola de raio r encaixada na palma da mão direita
export function handGrip(root, r, out) {
  const rig = root.userData.trainerRig, rest = root.userData.bodyRest;
  if (!rig?.handR || !rest) return null;
  worldPos(rig.handR, out);
  worldPos(rig.foreR, _dir);
  _to.subVectors(out, _dir).normalize(); // direção dos dedos
  if (!rest.palmR) return out.addScaledVector(_to, r);
  worldPos(rest.palmR, _knee).sub(out);
  out.add(_knee);
  // a palma aponta para o que sobra ao tirar a direção dos dedos
  _knee.addScaledVector(_to, -_knee.dot(_to)).normalize();
  return out.addScaledVector(_knee, r * 0.72);
}
