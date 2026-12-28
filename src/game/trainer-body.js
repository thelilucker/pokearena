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

// completa as chaves: canal ausente repete o da chave anterior (ou a pose em pé)
export function makeClip(keys, { loop = null } = {}) {
  const full = [];
  for (const k of keys) full.push({ ...(full[full.length - 1] || STAND), ...k });
  return { keys: full, end: full[full.length - 1].t, loop };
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

export function samplePose(clip, time, out) {
  const { keys, loop } = clip, n = keys.length;
  for (const name of CHANNELS) {
    let t = time - (LAG[name] || 0);
    if (loop !== null && t > clip.end) t = loop + ((t - loop) % (clip.end - loop));
    t = Math.min(clip.end, Math.max(keys[0].t, t));
    let i = 0;
    while (i < n - 2 && t > keys[i + 1].t) i++;
    if (n === 1) { if (Array.isArray(out[name])) out[name].splice(0, 9, ...keys[0][name]); else out[name] = keys[0][name]; continue; }
    if (Array.isArray(out[name])) for (let c = 0; c < out[name].length; c++) out[name][c] = curve(keys, name, t, i, c);
    else out[name] = curve(keys, name, t, i, -1);
  }
  return out;
}

export function mixPose(a, b, k, out) {
  for (const name of CHANNELS) {
    if (Array.isArray(out[name])) for (let c = 0; c < out[name].length; c++) out[name][c] = a[name][c] + (b[name][c] - a[name][c]) * k;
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
    rest.ankle = root.parent.worldToLocal(worldPos(rig[`foot${s}`], a)).y;
  }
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
