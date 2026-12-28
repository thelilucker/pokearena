// Vida da cidade: moradores, ciclistas, táxis e pombos. Personagens e veículos
// de desenho próprio, montados com as mesmas ferramentas dos cenários.
import * as THREE from 'three';
import { Batch, G, TAU, limbGeometry, mix } from './arena-kit.js';

const SKIN = ['#f0c5a0', '#d99e74', '#a56b48', '#7a4a32', '#5b3727'];
const HAIR = ['#2b2230', '#5a3a28', '#b5763c', '#d9b46a', '#8a8790', '#7a2f2a'];
const TOP = ['#d9604f', '#3f8f9c', '#e6b04a', '#6f9a5a', '#8a6aa8', '#f1e6d2', '#4f6f9c', '#e58fa6'];
const LEG = ['#3a4560', '#6b5a4a', '#4a4a55', '#8a7a62', '#2f4a52'];

const look = (rng) => ({ skin: rng.pick(SKIN), hair: rng.pick(HAIR), top: rng.pick(TOP), leg: rng.pick(LEG), long: rng() < 0.5, hat: rng() < 0.25 ? rng.pick(TOP) : null });
const limb = (b, c, pts, rad) => b.add(limbGeometry(pts, rad, { sides: 10, segs: 9 }), c, { tex: 'plain', shade: 0.12 });

// tronco e cabeça; h = altura do quadril
function torso(b, o, h, lean = 0) {
  const z = lean * 0.6;
  limb(b, o.top, [[0, h - 0.06, 0], [0, h + 0.3, z * 0.45], [0, h + 0.62, z]], [0.19, 0.21, 0.13]);
  b.add(G.ball, o.top, { p: [0, h + 0.55, z * 0.92], s: [0.25, 0.12, 0.15], shade: 0.05 });
  limb(b, o.skin, [[0, h + 0.6, z], [0, h + 0.76, z + 0.02]], [0.065, 0.065]);
  const y = h + 0.93, zz = z + 0.04;
  b.add(G.ball, o.skin, { p: [0, y, zz], s: [0.175, 0.2, 0.18], shade: 0.08 }).add(G.ball, o.skin, { p: [0, y - 0.02, zz + 0.18], s: [0.03, 0.035, 0.035] });
  for (const e of [-1, 1]) b.add(G.ball, '#241c26', { p: [e * 0.065, y + 0.02, zz + 0.165], s: [0.02, 0.032, 0.014] }).add(G.ball, o.skin, { p: [e * 0.175, y - 0.01, zz], s: [0.03, 0.05, 0.035] });
  b.add(G.ball, o.hair, { p: [0, y + 0.055, zz - 0.035], s: [0.195, 0.19, 0.19], shade: 0.15 });
  if (o.long) b.add(G.ball, o.hair, { p: [0, y - 0.12, zz - 0.13], s: [0.17, 0.26, 0.1], shade: 0.15 });
  if (o.hat) b.add(G.cyl, o.hat, { p: [0, y + 0.13, zz], s: [0.3, 0.025, 0.3] }).add(G.cyl, o.hat, { p: [0, y + 0.22, zz - 0.01], s: [0.18, 0.18, 0.18] });
}
const shoe = (b, x, y, z) => b.add(G.ball, '#33282a', { p: [x, y, z + 0.06], s: [0.07, 0.055, 0.14] });

// pose: sit | stand · arms: rest | read | talk | drink | wave | hold
export function person(b, rng, x, y, z, ry, { pose = 'stand', arms = 'rest', o = look(rng), k = 1.12 } = {}) {
  const p = new Batch('plain');
  const sit = pose === 'sit', h = sit ? 0.6 : 0.92;
  torso(p, o, h, sit ? -0.05 : 0.02);
  for (const e of [-1, 1]) {
    const kn = sit ? [e * 0.12, 0.63, 0.44] : [e * 0.11, 0.48, 0.03], ft = sit ? [e * 0.12, 0.08, 0.46] : [e * 0.12, 0.07, 0];
    limb(p, o.leg, [[e * 0.09, h, 0], kn, ft], [0.11, 0.085, 0.06]); shoe(p, ft[0], 0.05, ft[2]);
    const s = [e * 0.23, h + 0.53, 0];
    let el, ha;
    if (arms === 'read') { el = [e * 0.28, h + 0.24, 0.13]; ha = [e * 0.17, h + 0.36, 0.4]; }
    else if (arms === 'talk' && e > 0) { el = [0.36, h + 0.27, 0.12]; ha = [0.42, h + 0.55, 0.32]; }
    else if (arms === 'drink' && e > 0) { el = [0.32, h + 0.26, 0.18]; ha = [0.14, h + 0.6, 0.31]; }
    else if (arms === 'wave' && e > 0) { el = [0.46, h + 0.66, 0.02]; ha = [0.5, h + 1.02, 0.06]; }
    else if (arms === 'hold') { el = [e * 0.29, h + 0.23, 0.06]; ha = [e * 0.12, h + 0.24, 0.32]; }
    else { el = [e * 0.3, h + 0.23, 0.02]; ha = sit ? [e * 0.14, h + 0.12, 0.33] : [e * 0.28, h - 0.04, 0.08]; }
    limb(p, o.top, [s, [(s[0] + el[0]) / 2 + e * 0.01, (s[1] + el[1]) / 2, (s[2] + el[2]) / 2], el], [0.075, 0.062, 0.052]);
    limb(p, o.skin, [el, ha], [0.05, 0.04]); p.add(G.ball, o.skin, { p: ha, s: 0.055 });
  }
  if (arms === 'read') for (const e of [-1, 1]) p.add(G.box, '#f4efe2', { p: [e * 0.15, h + 0.42, 0.42], r: [-0.35, e * 0.3, 0], s: [0.3, 0.4, 0.015], sharp: true });
  if (arms === 'drink') p.add(G.cyl, '#ffffff', { p: [0.13, h + 0.66, 0.34], s: [0.045, 0.09, 0.045] });
  // aplica escala e posição, reaproveitando o lote principal
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(k, k, k));
  if (b.parent) m.premultiply(b.parent);
  for (const [key, list] of p.solid) { if (!b.solid.has(key)) b.solid.set(key, []); for (const g of list) { g.applyMatrix4(m); b.solid.get(key).push(g); } }
}

const part = (parent, x, y, z, make) => { const g = new THREE.Group(), b = new Batch('plain'); g.position.set(x, y, z); make(b); b.build(g); parent.add(g); return g; };

// pedestre animado
export function walker(group, rng) {
  const o = look(rng), root = new THREE.Group(), body = part(root, 0, 0, 0, (b) => { torso(b, o, 0.92, 0.05); if (rng() < 0.5) b.add(G.box, rng.pick(['#a8714e', '#4f6f7a']), { p: [0, 1.28, -0.24], s: [0.34, 0.42, 0.29], tex: 'plain' }); });
  const legs = [-1, 1].map((e) => part(root, e * 0.09, 0.92, 0, (b) => { limb(b, o.leg, [[0, 0, 0], [0, -0.44, 0.02], [0, -0.85, -0.02]], [0.11, 0.085, 0.06]); shoe(b, 0, -0.87, 0); }));
  const arms = [-1, 1].map((e) => part(root, e * 0.24, 1.44, 0.02, (b) => { limb(b, o.top, [[0, 0, 0], [e * 0.04, -0.28, 0]], [0.075, 0.055]); limb(b, o.skin, [[e * 0.04, -0.28, 0], [e * 0.03, -0.52, 0.12]], [0.05, 0.04]); b.add(G.ball, o.skin, { p: [e * 0.03, -0.55, 0.14], s: 0.055 }); }));
  root.scale.setScalar(rng.range(1.05, 1.18));
  group.add(root);
  const ph = rng() * 6;
  return { root, update(t, speed = 1) { const s = Math.sin(t * 6 * speed + ph); legs[0].rotation.x = s * 0.55; legs[1].rotation.x = -s * 0.55; arms[0].rotation.x = -s * 0.45; arms[1].rotation.x = s * 0.45; body.position.y = Math.abs(s) * 0.03; } };
}

// ciclista com pedalada resolvida por duas articulações
export function cyclist(group, rng) {
  const root = new THREE.Group(), o = look(rng), c = rng.pick(['#d9604f', '#3f8f9c', '#e6b04a']);
  part(root, 0, 0, 0, (b) => {
    const tube = (pts, r = 0.026) => b.add(limbGeometry(pts, [r, r], { sides: 7, segs: 4 }), c);
    tube([[0, 0.36, -0.55], [0, 0.34, 0]]); tube([[0, 0.34, 0], [0, 0.92, -0.2]]); tube([[0, 0.36, -0.55], [0, 0.8, -0.17]]); tube([[0, 0.34, 0], [0, 0.82, 0.42]]); tube([[0, 0.8, -0.17], [0, 0.87, 0.4]]); tube([[0, 0.36, 0.62], [0, 0.6, 0.5], [0, 1.06, 0.36]]);
    b.add(limbGeometry([[-0.27, 1.08, 0.26], [-0.12, 1.1, 0.38], [0.12, 1.1, 0.38], [0.27, 1.08, 0.26]], [0.022, 0.022], { sides: 7, segs: 12 }), '#33282a').add(G.ball, '#5a3a28', { p: [0, 0.96, -0.22], s: [0.11, 0.05, 0.17] });
    // cesta
    b.add(new THREE.CylinderGeometry(0.21, 0.16, 0.25, 16, 1, true), '#c99a5e', { p: [0, 0.94, 0.62], tex: 'wood' }).add(G.ball, '#e6b04a', { p: [0.05, 1.05, 0.62], s: 0.09 }).add(G.ball, '#6f9a5a', { p: [-0.07, 1.06, 0.6], s: 0.1 });
  });
  const wheels = [-0.55, 0.62].map((z) => part(root, 0, 0.36, z, (b) => { b.add(new THREE.TorusGeometry(0.34, 0.03, 8, 32), '#2f2b30', { r: [0, Math.PI / 2, 0] }); for (let i = 0; i < 6; i++) b.add(G.cyl6, '#c9cdd4', { r: [(i / 6) * Math.PI, 0, 0], s: [0.006, 0.66, 0.006] }); b.add(G.ball, '#c9cdd4', { s: 0.045 }); }));
  part(root, 0, 0, -0.2, (b) => { torso(b, o, 1.02, 0.42); for (const e of [-1, 1]) { limb(b, o.top, [[e * 0.23, 1.55, 0.24], [e * 0.3, 1.32, 0.36]], [0.072, 0.055]); limb(b, o.skin, [[e * 0.3, 1.32, 0.36], [e * 0.26, 1.13, 0.48]], [0.05, 0.04]); } });
  const L = 0.47, seg = (r1, r2, col, foot) => part(root, 0, 0, 0, (b) => { limb(b, col, [[0, 0, 0], [0, -L / 2, 0], [0, -L, 0]], [r1, (r1 + r2) / 2, r2]); if (foot) shoe(b, 0, -L - 0.02, 0); });
  const legs = [-1, 1].map((e) => ({ e, thigh: seg(0.11, 0.085, o.leg), shin: seg(0.082, 0.055, o.leg, true) }));
  const crank = part(root, 0, 0.34, 0, (b) => { b.add(G.cyl, '#8a8790', { r: [0, 0, Math.PI / 2], s: [0.09, 0.03, 0.09] }); for (const e of [-1, 1]) b.add(G.box, '#8a8790', { p: [e * 0.08, 0, e * 0.085], s: [0.02, 0.03, 0.17], sharp: true }).add(G.box, '#33282a', { p: [e * 0.13, 0, e * 0.17], s: [0.1, 0.03, 0.08], sharp: true }); });
  root.scale.setScalar(1.15); group.add(root);
  return { root, update(t) {
    const a = t * 7; crank.rotation.x = a; for (const w of wheels) w.rotation.x = t * 11;
    for (const { e, thigh, shin } of legs) {
      const hy = 1, hz = -0.2, fy = 0.34 - Math.sin(a) * e * 0.17 + 0.09, fz = Math.cos(a) * e * 0.17 - 0.02, dy = fy - hy, dz = fz - hz, d = Math.min(L * 1.98, Math.hypot(dy, dz)), base = Math.atan2(-dz, -dy), k = Math.acos(d / (2 * L));
      thigh.position.set(e * 0.12, hy, hz); thigh.rotation.x = base - k;
      const ky = hy - Math.cos(base - k) * L, kz = hz - Math.sin(base - k) * L;
      shin.position.set(e * 0.12, ky, kz); shin.rotation.x = base + k;
    }
  } };
}

let signTex = null;
function sign() {
  if (signTex) return signTex;
  const c = document.createElement('canvas'); c.width = 256; c.height = 96; const x = c.getContext('2d');
  x.fillStyle = '#fff6d8'; x.fillRect(0, 0, 256, 96); x.fillStyle = '#1f4f58'; x.font = '900 66px Bungee, Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('TÁXI', 128, 52);
  signTex = new THREE.CanvasTexture(c); signTex.colorSpace = THREE.SRGBColorSpace; signTex.userData.keep = true;
  return signTex;
}

// carro compacto de linhas arredondadas; com taxi, faixa e letreiro
export function car(group, { body = '#f2b93c', roof = '#fbf4e2', taxi = true } = {}) {
  const root = new THREE.Group();
  const side = (pts, w, bevel) => { const s = new THREE.Shape(); s.moveTo(...pts[0]); s.splineThru(pts.slice(1).map((p) => new THREE.Vector2(...p))); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 30 }).translate(0, 0, -w / 2).rotateY(-Math.PI / 2); };
  part(root, 0, 0, 0, (b) => {
    b.add(side([[-2.1, 0.45], [-2.2, 0.85], [-1.7, 1.12], [-0.8, 1.16], [0.8, 1.16], [1.7, 1.08], [2.25, 0.86], [2.25, 0.46], [1.2, 0.36], [-1.2, 0.36]], 1.42, 0.17), body, { tex: 'plain', shade: 0.25 });
    b.add(side([[-1.5, 1.12], [-1.15, 1.62], [-0.4, 1.86], [0.35, 1.82], [0.85, 1.55], [1.15, 1.14]], 1.16, 0.15), '#7fb8d2', { tex: 'plain', shade: 0.35 });
    b.add(side([[-1.22, 1.72], [-0.7, 1.93], [-0.1, 1.98], [0.5, 1.88], [0.72, 1.73], [0, 1.78]], 1.16, 0.15), roof, { tex: 'plain', shade: 0.05 });
    for (const e of [-1, 1]) {
      for (const z of [-0.18, -1.16, 0.82]) b.add(limbGeometry([[e * 0.75, 1.16, z + (z > 0 ? 0.16 : z < -1 ? -0.2 : 0)], [e * 0.72, 1.82, z]], [0.05, 0.045], { sides: 6, segs: 3 }), body);
      if (taxi) for (let i = 0; i < 18; i++) for (const r of [0, 1]) b.add(G.box, (i + r) % 2 ? '#1f4f58' : '#fbf4e2', { p: [e * 0.89, 0.84 + r * 0.1, -1.28 + i * 0.15], s: [0.025, 0.1, 0.15], sharp: true, shade: 0 });
      b.add(G.ball, '#fff6cf', { p: [e * 0.56, 0.86, 2.36], s: [0.17, 0.17, 0.12], glow: true }).add(new THREE.TorusGeometry(0.18, 0.03, 8, 22), '#d6dbe2', { p: [e * 0.56, 0.86, 2.4] }).add(G.ball, '#e0443c', { p: [e * 0.6, 0.84, -2.33], s: [0.13, 0.1, 0.07], glow: true });
      b.add(G.ball, body, { p: [e * 0.98, 1.24, 0.92], s: [0.1, 0.08, 0.07] }).add(G.box, '#d6dbe2', { p: [e * 0.9, 1.02, -0.05], s: [0.03, 0.035, 0.2], sharp: true });
    }
    for (const z of [2.5, -2.46]) b.add(limbGeometry([[-0.85, 0.5, z - Math.sign(z) * 0.12], [0, 0.5, z + Math.sign(z) * 0.04], [0.85, 0.5, z - Math.sign(z) * 0.12]], [0.07, 0.07], { sides: 8, segs: 12 }), '#d6dbe2');
    for (let i = 0; i < 5; i++) b.add(G.box, '#d6dbe2', { p: [0, 0.6 + i * 0.06, 2.42], s: [0.62, 0.028, 0.05], sharp: true });
    const o = { skin: '#a56b48', hair: '#2b2230', top: '#3f8f9c', leg: '#3a4560', hat: '#1f4f58' }, d = new Batch('plain'); torso(d, o, 0.72, 0);
    for (const [k, l] of d.solid) for (const g of l) { g.translate(-0.36, 0, 0.12); if (!b.solid.has(k)) b.solid.set(k, []); b.solid.get(k).push(g); }
  });
  if (taxi) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.28, 0.2), new THREE.MeshBasicMaterial({ map: sign() })); m.position.set(0, 2.24, -0.15); root.add(m); }
  const wheels = [[-0.8, 1.38], [0.8, 1.38], [-0.8, -1.35], [0.8, -1.35]].map(([x, z]) => part(root, x, 0.38, z, (b) => { b.add(G.cyl, '#2f2b30', { r: [0, 0, Math.PI / 2], s: [0.38, 0.24, 0.38] }).add(G.cyl, '#d6dbe2', { r: [0, 0, Math.PI / 2], s: [0.21, 0.27, 0.21] }); for (let i = 0; i < 5; i++) b.add(G.ball, '#5a606a', { p: [Math.sign(x) * 0.14, Math.cos(i * TAU / 5) * 0.12, Math.sin(i * TAU / 5) * 0.12], s: 0.03 }); }));
  root.scale.setScalar(1.08); group.add(root);
  return { root, update(t) { for (const w of wheels) w.rotation.x = t * 10; } };
}

export function pigeon(b, rng, x, y, z) {
  const a = rng() * TAU, c = rng.pick(['#8f97a6', '#b9bfca', '#6f7686']), f = (d, h, u = 0) => [x + Math.sin(a) * d + Math.cos(a) * u, y + h, z + Math.cos(a) * d - Math.sin(a) * u];
  b.add(G.ball, c, { p: f(0, 0.17), r: [0, a, 0], s: [0.1, 0.1, 0.18], tex: 'plain' }).add(G.ball, '#5f8a86', { p: f(0.14, 0.28), s: 0.065, tex: 'plain' }).add(G.ball, mix(c, '#3a3f4a', 0.4), { p: f(-0.2, 0.17), r: [0, a, 0], s: [0.06, 0.03, 0.12], tex: 'plain' }).add(G.cone, '#e6a04a', { p: f(0.22, 0.27), r: [0, 0, 0], s: 0.025, tex: 'plain' });
  for (const u of [-0.04, 0.04]) b.add(G.cyl6, '#d9705a', { p: f(0.02, 0.05, u), s: [0.01, 0.1, 0.01], tex: 'plain' });
}
