// Colossos de pedra, cactos, túneis, paredão de cascata, ilhas, bangalôs e
// barcos. Tudo de desenho próprio, montado com arena-kit.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Batch, G, TAU, bush, limbGeometry, mix, ramp, ridge } from './arena-kit.js';
import { aimed, lathe } from './arena-builds.js';

const A = '#c98f58', B = '#b57c4b', C = '#e0b07a', D = '#8f5a38', T = '#4fb8a8';

// versões leves para peças pequenas e repetidas
const tinyBall = new THREE.SphereGeometry(1, 8, 6), tinyCone = new THREE.ConeGeometry(1, 1, 5, 1);

// escultor: peças em coordenadas locais multiplicadas por k
function carver(b, k) {
  const add = (g, c, p, s = 1, r = [0, 0, 0], o = {}) => b.add(g, c, { p: p.map((v) => v * k), s: Array.isArray(s) ? s.map((v) => v * k) : s * k, r, tex: 'stone', shade: 0.3, ...o });
  const limb = (pts, rad, c, o = {}) => b.add(limbGeometry(pts.map((q) => q.map((v) => v * k)), rad.map((v) => v * k), { sides: 16, segs: 22 }), c, { tex: 'stone', shade: 0.25, ...o });
  const plinth = (w, d) => {
    for (let i = 0; i < 3; i++) add(G.box, [B, A, C][i], [0, -0.7 + i * 0.9, 0], [w - i * 1.1, 1, d - i * 1.1], [0, 0, 0], { tex: 'blocks' });
    for (let i = 0; i < Math.floor(w / 1.3); i++) add(G.box, i % 2 ? T : D, [(i - (Math.floor(w / 1.3) - 1) / 2) * 1.2, 0.25, d / 2 - 0.5], [0.5, 0.5, 0.14], [0, 0, i % 2 ? Math.PI / 4 : 0], { sharp: true, tex: 'plain' });
  };
  const eye = (p, r = 0.3) => { add(G.ball, D, p, r * 1.45); add(G.ball, '#63eadb', [p[0] * 1.06, p[1], p[2] + r * 0.75], r, [0, 0, 0], { glow: true }); };
  return { add, limb, plinth, eye };
}

// Tartaruga que carrega um santuário no casco
export function tortoise(b, x, y, z, ry, k = 1) {
  b.at(x, y, z, ry); const { add, limb, plinth, eye } = carver(b, k); plinth(13, 16);
  add(G.ball, B, [0, 4.6, -0.6], [5, 2, 6]); add(G.ball, A, [0, 5.1, -0.8], [5.3, 4.1, 6.3]);
  add(new THREE.TorusGeometry(1, 0.085, 10, 60), C, [0, 5, -0.8], [5.45, 6.45, 4.5], [Math.PI / 2, 0, 0]);
  // placas do casco
  const n = new THREE.Vector3();
  for (let i = 0; i < 34; i++) {
    const t = 1 - (i + 0.6) / 40, a = i * 2.39996, q = Math.sqrt(1 - t * t), px = Math.cos(a) * q, pz = Math.sin(a) * q;
    if (t > 0.93) continue; n.set(px / 5.3, t / 4.1, pz / 6.3).normalize();
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n)), at = [px * 5.25, 5.1 + t * 4.05, pz * 6.25 - 0.8], r = [e.x, e.y, e.z];
    add(G.cyl6, i % 3 ? C : '#d6a068', at, [1.22, 0.5, 1.22], r); add(G.cyl6, i % 5 === 0 ? T : B, at.map((v, j) => v + n.getComponent(j) * 0.18), [0.72, 0.42, 0.72], r);
  }
  for (const e of [-1, 1]) for (const f of [-1, 1]) {
    limb([[e * 3.4, 4.6, f * 3.6 - 0.6], [e * 4.5, 3.4, f * 4.3 - 0.6], [e * 4.6, 1.7, f * 4.6 - 0.3]], [1.4, 1.35, 1.2], A);
    for (let q = -1; q <= 1; q++) add(G.ball, D, [e * 4.6 + q * 0.62, 1.95, f * 4.6 + 0.85], [0.34, 0.42, 0.6]);
    for (let q = 0; q < 6; q++) add(G.ball, B, [e * (4.7 + (q % 2) * 0.75), 2.6 + Math.floor(q / 2) * 0.62, f * 4.4 - 0.4 + (q % 3) * 0.4], [0.32, 0.3, 0.32]);
  }
  limb([[0, 4.8, 4.2], [0, 5.6, 6], [0, 7, 7]], [1.5, 1.2, 1.05], A);
  for (let i = 0; i < 4; i++) add(new THREE.TorusGeometry(1.24 - i * 0.05, 0.1, 8, 26), D, [0, 5.1 + i * 0.42, 5.2 + i * 0.45], 1, [-0.75, 0, 0]);
  add(G.ball, A, [0, 7.5, 7.6], [1.35, 1.15, 1.6]); add(G.ball, C, [0, 7.05, 8.5], [0.98, 0.6, 0.95]); limb([[0, 7.5, 9.1], [0, 7.2, 9.6], [0, 6.8, 9.5]], [0.42, 0.3, 0.06], D);
  for (const e of [-1, 1]) { eye([e * 0.95, 7.85, 8.35], 0.27); limb([[e * 0.35, 8.35, 8.7], [e * 0.95, 8.5, 8.3], [e * 1.4, 8.3, 7.4]], [0.2, 0.28, 0.1], B); }
  limb([[0, 4.4, -6.6], [0.3, 3.6, -7.6], [0.8, 3, -8]], [0.7, 0.45, 0.08], A);
  // santuário
  add(G.cyl, C, [0, 9.3, -0.8], [2.3, 0.6, 2.3]);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; add(G.cyl, C, [Math.cos(a) * 1.75, 10.9, Math.sin(a) * 1.75 - 0.8], [0.24, 2.8, 0.24]); }
  add(G.cyl, B, [0, 12.4, -0.8], [2.4, 0.4, 2.4]); add(lathe([[2.2, 0], [1.9, 0.8], [1.1, 1.5], [0.02, 1.9]]), T, [0, 12.6, -0.8], 1, [0, 0, 0], { tex: 'tiles' }); add(G.ball, '#f0c95a', [0, 10.8, -0.8], 0.7, [0, 0, 0], { glow: true });
  b.at();
}

// Lagarto coroado, deitado, com gola em leque
export function collarLizard(b, x, y, z, ry, k = 1) {
  b.at(x, y, z, ry); const { add, limb, plinth, eye } = carver(b, k); plinth(12, 17);
  limb([[0, 3.6, 4], [0, 3.7, 1], [0, 3.4, -3], [1.4, 3, -6.2], [4.4, 2.7, -6.4], [5.2, 2.5, -2.8], [4.8, 2.4, 0.2]], [2, 2.5, 2.1, 1.2, 0.8, 0.5, 0.1], A);
  for (let i = 0; i < 9; i++) for (const e of [-1, 0, 1]) add(G.ball, i % 2 ? T : D, [e * 0.95, 6 - Math.abs(e) * 0.42 - (i > 6 ? (i - 6) * 0.3 : 0), 2.6 - i * 0.85], [0.4, 0.2, 0.46]);
  for (const e of [-1, 1]) for (const f of [0, 1]) {
    const zz = f ? 3 : -2.6; limb([[e * 1.5, 3.7, zz], [e * 3.5, 4.1, zz + (f ? 0.3 : -0.4)], [e * 3.8, 2.1, zz + 1.5]], [1.15, 0.8, 0.55], A);
    for (let q = -1; q <= 1; q++) limb([[e * 3.8, 2.15, zz + 1.6], [e * (3.8 + q * 0.5), 2.15, zz + 2.4], [e * (3.8 + q * 0.62), 1.98, zz + 2.95]], [0.4, 0.28, 0.06], D);
  }
  limb([[0, 4.2, 4], [0, 6.4, 5.4], [0, 8.4, 5.6]], [1.8, 1.35, 1.15], A);
  // gola: membrana ondulada com raios
  const R = 4.4, pos = [], idx = [], M = 60;
  for (let i = 0; i <= M; i++) for (let j = 0; j <= 8; j++) { const a = -0.75 + (i / M) * (Math.PI + 1.5), r = 0.9 + (j / 8) * (R - 0.9) * (1 + 0.07 * Math.sin(i * 1.57)); pos.push(Math.cos(a) * r * k, (8.1 + Math.sin(a) * r) * k, (5 - (j / 8) ** 1.6 * 1.3 + Math.sin(i * 1.57) * 0.16 * (j / 8)) * k); if (i < M && j < 8) { const q = i * 9 + j; idx.push(q, q + 1, q + 9, q + 1, q + 10, q + 9); } }
  const face = new THREE.BufferGeometry(); face.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); face.setIndex(idx); face.computeVertexNormals();
  const back = face.clone(); back.setIndex(idx.map((v, i) => idx[i - (i % 3) + (2 - (i % 3))])); back.computeVertexNormals();
  b.add(face, '#d99a62', { tex: 'stone', shade: 0.15 }).add(back, B, { tex: 'stone', shade: 0.15, p: [0, 0, -0.12 * k] });
  for (let i = 0; i <= 14; i++) { const a = -0.75 + (i / 14) * (Math.PI + 1.5), c = Math.cos(a), s = Math.sin(a); limb([[c * 0.9, 8.1 + s * 0.9, 5.1], [c * 2.8, 8.1 + s * 2.8, 4.7], [c * 4.85, 8.1 + s * 4.85, 3.6]], [0.22, 0.17, 0.07], C); add(G.ball, i % 2 ? T : '#f0d08a', [c * 3.6, 8.1 + s * 3.6, 4.55], 0.27, [0, 0, 0], { tex: 'plain' }); }
  // cabeça e coroa
  add(G.ball, A, [0, 8.7, 6.2], [1.35, 1.15, 1.5]); add(G.ball, C, [0, 8.35, 7.5], [0.95, 0.62, 1.15]);
  for (const e of [-1, 1]) { eye([e * 0.98, 9.05, 6.9], 0.29); add(G.ball, D, [e * 0.32, 8.6, 8.58], 0.1); limb([[e * 0.25, 9.35, 7.3], [e * 0.95, 9.6, 6.8], [e * 1.45, 9.5, 5.9]], [0.18, 0.26, 0.08], B); }
  limb([[-0.85, 8.1, 7.7], [0, 8.02, 8.62], [0.85, 8.1, 7.7]], [0.07, 0.07], D);
  for (let i = 0; i < 5; i++) add(G.box, '#f0c95a', [(i - 2) * 0.42, 10 + (i % 2 ? 0 : 0.18), 6], [0.32, i === 2 ? 1.15 : 0.75, 0.24], [0, 0, (2 - i) * 0.14], { sharp: true, tex: 'plain' });
  b.at();
}

// Escaravelho erguendo o disco solar
export function sunScarab(b, x, y, z, ry, k = 1) {
  b.at(x, y, z, ry); const { add, limb, plinth, eye } = carver(b, k); plinth(13, 14);
  add(G.ball, B, [0, 4.2, -1.4], [3.9, 2.5, 4.6]);
  for (const e of [-1, 1]) { add(G.ball, A, [e * 1.75, 4.9, -1.8], [2.3, 2.75, 4.5], [0, e * 0.06, e * -0.12]); for (let i = 0; i < 4; i++) limb([[e * (0.8 + i * 0.75), 7.35 - i * i * 0.18, 0.7], [e * (0.9 + i * 0.85), 7.5 - i * i * 0.2, -2], [e * (0.6 + i * 0.6), 5.8 - i * 0.2, -5.4]], [0.07, 0.11, 0.05], D); }
  add(G.ball, C, [0, 5, 2.4], [3.3, 2.2, 1.9]); add(G.ball, A, [0, 4.6, 4.4], [2, 1.4, 1.4]);
  for (let i = -3; i <= 3; i++) add(G.box, D, [i * 0.6, 4.2 - Math.abs(i) * 0.1, 5.7 - Math.abs(i) * 0.22], [0.42, 0.42, 1], [0.35, i * 0.2, 0]);
  for (const e of [-1, 1]) { eye([e * 1.5, 5.1, 5], 0.3); limb([[e * 0.8, 5.4, 5.3], [e * 1.7, 6.3, 6.1], [e * 2.6, 6.2, 6.6]], [0.13, 0.1, 0.09], D); for (let q = 0; q < 3; q++) add(G.ball, T, [e * (2.6 + q * 0.18), 6.2 + (q - 1) * 0.26, 6.6], [0.12, 0.12, 0.34], [0, 0, 0], { tex: 'plain' });
    for (const [zz, o] of [[-3.4, -1.6], [0, 0.3]]) { limb([[e * 3, 3.8, zz], [e * 5, 4.9, zz + o * 0.5], [e * 5.6, 1.9, zz + o]], [0.62, 0.5, 0.3], A); for (let q = 0; q < 4; q++) add(G.cone, D, [e * (5.2 + q * 0.12), 4 - q * 0.6, zz + o * 0.7], [0.14, 0.5, 0.14], [0, 0, e * -1.5]); }
    limb([[e * 2.7, 5.2, 3], [e * 4.4, 7.4, 3.7], [e * 3.7, 10.2, 3.2], [e * 2.4, 11.4, 3]], [0.65, 0.55, 0.42, 0.25], A); }
  // disco
  add(G.cyl, '#f0c95a', [0, 13, 2.9], [2.75, 0.55, 2.75], [Math.PI / 2, 0, 0], { tex: 'plain' }); add(new THREE.TorusGeometry(2.8, 0.3, 12, 50), C, [0, 13, 2.9]); add(G.cyl, '#ffe9a0', [0, 13, 3.05], [1.7, 0.6, 1.7], [Math.PI / 2, 0, 0], { glow: true });
  for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, l = i % 2 ? 0.9 : 1.5; add(G.cone, i % 2 ? T : '#f0c95a', [Math.cos(a) * (3.15 + l / 2), 13 + Math.sin(a) * (3.15 + l / 2), 2.9], [0.3, l, 0.2], [0, 0, a - Math.PI / 2], { tex: 'plain' }); }
  b.at();
}

// -------------------------------------------------------------- cactos
function ribbed(pts, rad, ribs = 13) {
  const g = limbGeometry(pts, rad, { sides: ribs * 4, segs: 16 }), p = g.attributes.position, curve = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), sides = ribs * 4, v = new THREE.Vector3();
  for (let i = 0; i <= 16; i++) { const t = i / 16, c = curve.getPointAt(t), end = Math.sqrt(Math.max(0.0005, 1 - ramp(t, 0.86, 1) ** 2)); for (let j = 0; j <= sides; j++) { const q = i * (sides + 1) + j, k = (0.83 + 0.2 * Math.abs(Math.cos((j / sides) * Math.PI * ribs))) * end; v.fromBufferAttribute(p, q).sub(c).multiplyScalar(k).add(c); p.setXYZ(q, v.x, v.y, v.z); } }
  g.computeVertexNormals(); return g;
}
const flower = (b, x, y, z, s, c) => { for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; b.add(tinyBall, c, { p: [x + Math.cos(a) * s * 0.55, y, z + Math.sin(a) * s * 0.55], r: [Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6], s: [s * 0.36, s * 0.12, s * 0.36], tex: 'plain', shade: 0.05 }); } b.add(tinyBall, '#ffe07a', { p: [x, y + s * 0.08, z], s: s * 0.24, tex: 'plain' }); };

// kind: 0 candelabro · 1 bola · 2 palma · 3 agave · 4 órgão · 5 galhos floridos
export function cactus(b, rng, kind, x, y, z, s = 1) {
  const g1 = rng.pick(['#5f9a5c', '#4f8a5a', '#74a75e']);
  if (kind === 0) {
    const H = 5.2 * s, r = 0.5 * s; b.add(ribbed([[x, y - 0.3, z], [x + 0.05, y + H * 0.5, z], [x, y + H, z]], [r * 0.85, r, r * 0.8]), g1, { tex: 'plain', shade: 0.35 }); flower(b, x, y + H, z, 0.34 * s, '#fff3f0');
    const n = 2 + Math.floor(rng() * 3); for (let i = 0; i < n; i++) { const a = i * 2.3 + rng(), h0 = H * rng.range(0.32, 0.6), d = r * 2.7, c = Math.cos(a), q = Math.sin(a), up = H * rng.range(0.2, 0.36); b.add(ribbed([[x + c * r * 0.4, y + h0, z + q * r * 0.4], [x + c * d * 0.8, y + h0 + 0.08 * s, z + q * d * 0.8], [x + c * d, y + h0 + up * 0.5, z + q * d], [x + c * d, y + h0 + up, z + q * d]], [r * 0.55, r * 0.66, r * 0.66, r * 0.55], 10), g1, { tex: 'plain', shade: 0.2 }); if (rng() < 0.7) flower(b, x + c * d, y + h0 + up, z + q * d, 0.26 * s, '#f58aa8'); }
  } else if (kind === 1) {
    const n = 1 + Math.floor(rng() * 4); for (let i = 0; i < n; i++) { const a = i * 2.1, d = i ? 1.05 * s : 0, q = s * (i ? rng.range(0.35, 0.6) : 0.8), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; b.add(ribbed([[px, y - 0.15, pz], [px, y + q * 0.8, pz], [px, y + q * 1.6, pz]], [q * 0.62, q * 1.02, q * 0.55], 17), mix(g1, '#c9b24a', 0.25), { tex: 'plain', shade: 0.4 }); for (let k = 0; k < 6; k++) flower(b, px + Math.cos(k * 1.05) * q * 0.38, y + q * 1.5, pz + Math.sin(k * 1.05) * q * 0.38, q * 0.2, i % 2 ? '#ff7a5c' : '#ffcf4a'); }
  } else if (kind === 2) {
    const pad = (px, py, pz, w, ry, tilt, lvl) => { const up = [Math.sin(tilt) * Math.cos(ry), Math.cos(tilt), -Math.sin(tilt) * Math.sin(ry)], c = [px + up[0] * w, py + up[1] * w, pz + up[2] * w]; b.add(G.ball, mix('#7ba85a', '#5d9468', rng()), { p: c, r: aimed(0, ry, -tilt), s: [w * 0.78, w * 1.05, w * 0.2], tex: 'plain', shade: 0.25 }); const top = [px + up[0] * w * 1.95, py + up[1] * w * 1.95, pz + up[2] * w * 1.95]; if (lvl < 3) { const n = lvl ? 1 + (rng() < 0.6) : 2; for (let i = 0; i < n; i++) { const e = (n === 1 ? 0 : i ? 0.55 : -0.55) + rng.range(-0.2, 0.2); pad(top[0] - up[0] * w * 0.15, top[1] - up[1] * w * 0.15, top[2] - up[2] * w * 0.15, w * rng.range(0.7, 0.86), ry + rng.range(-0.7, 0.7), tilt * 0.6 + e, lvl + 1); } } else for (const e of [-0.4, 0.1, 0.5]) b.add(tinyBall, '#d8455f', { p: [top[0] + e * w * Math.cos(ry), top[1] - Math.abs(e) * w * 0.3, top[2] - e * w * Math.sin(ry)], s: [w * 0.14, w * 0.22, w * 0.14], tex: 'plain' }); };
    for (let i = 0; i < 3; i++) pad(x + Math.cos(i * 2.1) * 0.45 * s, y - 0.15, z + Math.sin(i * 2.1) * 0.45 * s, 0.62 * s, i * 1.1 + rng(), (i - 1) * 0.35, 0);
  } else if (kind === 3) {
    for (let r = 0; r < 3; r++) { const n = 12 - r * 3; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + r * 0.3, l = (1.7 - r * 0.25) * s, e = 0.45 + r * 0.38, c = Math.cos(a), q = Math.sin(a); b.add(limbGeometry([[x + c * 0.1, y, z + q * 0.1], [x + c * l * 0.5, y + l * e * 0.65, z + q * l * 0.5], [x + c * l * (1 - r * 0.2), y + l * e * 1.05, z + q * l * (1 - r * 0.2)]], [0.13 * s, 0.19 * s, 0.01], { sides: 8, segs: 9 }), mix('#7fa99a', '#c8d6a0', r * 0.25), { tex: 'plain', shade: 0.45 }); } }
    if (rng() < 0.5) { b.add(limbGeometry([[x, y, z], [x, y + 3 * s, z], [x + 0.2, y + 5 * s, z]], [0.1 * s, 0.07 * s, 0.03], { sides: 8, segs: 8 }), '#a9a35a', { tex: 'plain' }); for (let i = 0; i < 14; i++) b.add(tinyBall, '#f5d65a', { p: [x + Math.cos(i * 2.4) * 0.42 * s * (1 - i / 22), y + (3.3 + i * 0.13) * s, z + Math.sin(i * 2.4) * 0.42 * s * (1 - i / 22)], s: 0.15 * s, tex: 'plain' }); }
  } else if (kind === 4) {
    for (let i = 0; i < 9; i++) { const a = i * 2.4, d = i ? 0.42 * Math.sqrt(i) * s : 0, H = (3.8 - i * 0.28) * s * rng.range(0.85, 1.1), c = Math.cos(a), q = Math.sin(a); b.add(ribbed([[x + c * d * 0.5, y - 0.2, z + q * d * 0.5], [x + c * d, y + H * 0.35, z + q * d], [x + c * d * 1.15, y + H, z + q * d * 1.15]], [0.22 * s, 0.27 * s, 0.24 * s], 8), mix(g1, '#3f7a6a', 0.35), { tex: 'plain', shade: 0.4 }); if (i % 3 === 0) flower(b, x + c * d * 1.15, y + H, z + q * d * 1.15, 0.2 * s, '#d98af0'); }
  } else for (let i = 0; i < 11; i++) { const a = i * 2.4, l = rng.range(0.6, 1.5) * s, H = rng.range(2.8, 4.6) * s, c = Math.cos(a), q = Math.sin(a); b.add(limbGeometry([[x, y - 0.1, z], [x + c * l * 0.4, y + H * 0.5, z + q * l * 0.4], [x + c * l, y + H, z + q * l]], [0.09 * s, 0.07 * s, 0.03 * s], { sides: 6, segs: 9 }), '#7a8a55', { tex: 'bark' }); for (let k = 0; k < 6; k++) b.add(tinyBall, '#f0533f', { p: [x + c * l * (1 - k * 0.03), y + H - k * 0.13 * s, z + q * l * (1 - k * 0.03)], s: [0.1 * s, 0.14 * s, 0.1 * s], tex: 'plain' }); }
}

// ------------------------------------------------------------- caverna
// Boca de túnel com escoras, moldura de rocha lisa e lampiões; +z local sai
// para fora. O fundo escuro esconde o corte.
export function tunnel(b, rng, x, y, z, ry, { w = 4.4, H = 5.4, rails = false, depth = 7, lamp } = {}) {
  b.at(x, y, z, ry);
  // tubo interno, visto por dentro
  const M = 30, N = 8, pos = [], idx = [], prof = (a) => { const c = Math.cos(a), s = Math.sin(a), k = 1 + 0.06 * Math.sin(a * 7); return [c * w * 0.62 * k, Math.max(-0.1, H * 0.42 + s * H * 0.6 * k)]; };
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const [px, py] = prof(-0.8 + (j / M) * (Math.PI + 1.6)); pos.push(px * (1 + 0.05 * Math.sin(i * 2)), py, 0.6 - (i / N) * depth); if (i < N && j < M) { const q = i * (M + 1) + j; idx.push(q, q + 1, q + M + 1, q + 1, q + M + 2, q + M + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  b.add(g, '#5a4c60', { tex: 'rock', shade: 0 }).add(G.box, '#0d0a14', { p: [0, H * 0.45, 0.4 - depth], s: [w * 1.6, H * 1.4, 0.2], sharp: true, tex: 'plain', shade: 0 }).add(G.box, '#5f5262', { p: [0, -0.12, 0.6 - depth / 2], s: [w * 1.1, 0.2, depth], sharp: true, tex: 'dirt' });
  // moldura: anel espesso de rocha contínua
  const P = 64, Q = 12, rp = [], ri = [];
  for (let i = 0; i <= P; i++) { const a = -0.55 + (i / P) * (Math.PI + 1.1), c = Math.cos(a), s = Math.sin(a); for (let j = 0; j <= Q; j++) { const t = j / Q, out = w * 0.62 + t * (w * 0.75 + Math.sin(a * 5 + 1) * 0.5 + Math.sin(a * 11) * 0.25), ou = H * 0.6 + t * (H * 0.42 + Math.sin(a * 4) * 0.5), zz = 0.6 + Math.sin(Math.min(1, t * 1.6) * Math.PI) * (1.2 + 0.4 * Math.sin(a * 9)) - t * t * 4.2; rp.push(c * out, H * 0.42 + s * ou, zz); if (i < P && j < Q) { const q = i * (Q + 1) + j; ri.push(q, q + 1, q + Q + 1, q + 1, q + Q + 2, q + Q + 1); } } }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rg.setIndex(ri); rg.computeVertexNormals(); b.add(rg, '#8d8088', { tex: 'rock', shade: 0.35 });
  // cobertura: rocha por cima e dos lados da galeria escavada
  for (let i = 0; i < 3; i++) { const zz = -2.6 - i * depth * 0.34; b.add([G.rock, G.rockB, G.rockC][i], '#85788a', { p: [Math.sin(i * 2) * 0.6, H * 1.42, zz], r: [0, i * 1.3, 0], s: [w * 1.25, H * 0.46, depth * 0.36], shade: 0.35 }); for (const e of [-1, 1]) b.add([G.rockB, G.rockC, G.rock][i], '#7d7082', { p: [e * w * 1.32, H * 0.5, zz], r: [0, i + e, 0], s: [w * 0.55, H * 0.85, depth * 0.33], shade: 0.35 }); }
  // pórticos de madeira
  for (let i = 0; i < 3; i++) { const zz = 0.9 - i * 2.2, c = i % 2 ? '#7a5a44' : '#8d6a50'; for (const e of [-1, 1]) { b.add(G.box, c, { p: [e * w * 0.5, H * 0.42, zz], r: [0, 0, e * 0.06], s: [0.44, H * 0.88, 0.44], tex: 'wood' }); b.add(G.box, c, { p: [e * w * 0.36, H * 0.77, zz], r: [0, 0, e * 0.78], s: [0.26, w * 0.32, 0.26], tex: 'wood' }); } b.add(G.box, c, { p: [0, H * 0.88, zz], s: [w * 1.22, 0.48, 0.5], tex: 'wood' }); for (const e of [-1, 1]) b.add(G.cyl6, '#4a4454', { p: [e * w * 0.5, H * 0.88, zz + 0.27], r: [Math.PI / 2, 0, 0], s: [0.09, 0.08, 0.09], tex: 'plain' }); }
  for (const e of [-1, 1]) { b.add(G.box, '#3a3230', { p: [e * w * 0.5, H * 0.66, 1.3], s: [0.07, 0.07, 0.5], sharp: true, tex: 'plain' }).add(G.ball, '#ffd98c', { p: [e * w * 0.5, H * 0.58, 1.5], s: [0.19, 0.25, 0.19], glow: true }).add(G.cone, '#3a3230', { p: [e * w * 0.5, H * 0.65, 1.5], s: [0.24, 0.16, 0.24], tex: 'plain' }); lamp?.(x + Math.cos(ry) * e * w * 0.5 + Math.sin(ry) * 1.6, y + H * 0.58, z - Math.sin(ry) * e * w * 0.5 + Math.cos(ry) * 1.6); }
  if (rails) { for (let i = 0; i < 9; i++) b.add(G.box, '#7a5a44', { p: [0, 0.04, 4 - i * 1.15], s: [2.7, 0.16, 0.42], sharp: true, tex: 'wood' }); for (const e of [-1, 1]) b.add(G.box, '#a8a4b4', { p: [e * 0.85, 0.2, -0.6], s: [0.13, 0.17, 10], sharp: true, tex: 'plain' }); }
  b.at();
}

// Paredão esculpido: pilares lisos de calcário, lábio de onde a água cai,
// gruta e três bacias em degraus.
export function fallCliff(b, rng, a, w, { r = 79, top = 20, base = -1.1 }) {
  const c = Math.cos(a), s = Math.sin(a), ry = -a - Math.PI / 2, W = w * 0.5 + 15, Y0 = -5, Y1 = top + 11, M = 110, N = 150, pos = [], col = [], idx = [], ph = rng() * 9, k1 = new THREE.Color();
  const vH = w * 0.42 + 2.2;
  const hole = (u, y) => { const q = Math.abs(u) / (w * 0.56), v = (y - top) / (w * 0.42 + 2.2); return v < 0 || v > 1 ? 0 : 1 - ramp(q * q + Math.max(0, v - 0.25) ** 2 * 1.75, 0.72, 1.02); };
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) {
    const y = Y0 + (i / N) * (Y1 - Y0), u = ((j / M) * 2 - 1) * W, e = Math.abs(u), in1 = w * 0.6;
    // recuo no canal, pilares nas laterais e fusão com a parede nas bordas
    let z = -1.6 + ramp(e, in1 * 0.8, in1 + 1.7) * 4.6 - ramp(e, in1 + 3.2, W) * 12;
    // teto da gruta: a rocha avança por cima da saída da água
    z += ramp(y, top + vH * 0.72, top + vH + 1.4) * 5.2 * (1 - ramp(e, in1 * 0.7, in1 + 1.7));
    z += ramp(top - y, -6, top) * 1.9 * ramp(e, in1 * 0.6, in1 + 1); z += (ridge(u * 0.075 + ph, y * 0.05) - 0.45) * 5.2 * ramp(e, in1 * 0.7, in1 + 1.6);
    const flute = Math.abs(Math.sin(u * 1.5 + Math.sin(y * 0.22 + ph) * 1.1)); z += flute * 0.55 * ramp(e, in1 * 0.8, in1 + 1.4);
    const st = y / 2.5 + Math.sin(u * 0.3 + ph) * 0.4, f = st - Math.floor(st); z += (ramp(f, 0, 0.3) - f) * (0.16 + 0.34 * ridge(u * 0.05 + ph, y * 0.03));
    const lip = Math.exp(-(((y - top + 0.5) / 0.75) ** 2)) * (1 - ramp(e, w * 0.44, w * 0.62)); z += lip * 1.9;
    const hh = hole(u, y); z -= hh * 5.5;
    if (y > top + 5) z -= (y - top - 5) * 0.95;
    pos.push(u, y, z);
    k1.set(mix(mix('#7d707f', '#a99a9c', flute * 0.5 + f * 0.3), '#d9c9b4', lip * 0.8)); const wet = (1 - ramp(e, w * 0.45, w * 0.8)) * (y < top ? 0.38 : 0); k1.multiplyScalar((1 - hh * 0.86) * (1 - wet)); if (y < 3) k1.lerp(new THREE.Color('#3f7f78'), ramp(3 - y, 0, 5) * 0.5); col.push(k1.r, k1.g, k1.b);
    if (i < N && j < M) { const q = i * (M + 1) + j; idx.push(q, q + 1, q + M + 1, q + 1, q + M + 2, q + M + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  b.at(c * r, 0, s * r, ry); b.add(g, '#ffffff', { tex: 'rock', shade: 0 });
  for (let i = 0; i < 7; i++) { const q = i * 0.9 + 0.2, e = i % 2 ? 1 : -1; b.add(G.crystal, i % 3 ? '#6fe8da' : '#b79bff', { p: [e * w * 0.38 + Math.sin(q) * 0.5, top + 0.1, -3.4 + Math.cos(q) * 0.5], r: [0.3 * Math.sin(q), q, 0.3 * Math.cos(q)], s: [0.2, rng.range(0.4, 0.9), 0.2] }); }
  // bacias
  const pools = [];
  for (const [u, y, z, q] of [[0, base + 0.5, 4.6, w * 0.82], [w * 0.95, base + 0.05, 7.4, w * 0.5], [-w * 0.9, base + 0.2, 7, w * 0.42]]) { b.add(lathe([[q * 0.86, -0.2], [q * 0.9, 0.12], [q, 0.2], [q * 1.05, 0.02], [q * 0.98, -0.9], [q * 0.8, -2.6]], 56), '#b8a8a4', { p: [u, y, z], tex: 'rock', shade: 0.35 }); pools.push([c * r + Math.sin(ry) * z + Math.cos(ry) * u, y + 0.07, s * r + Math.cos(ry) * z - Math.sin(ry) * u, q * 0.92]); }
  for (let i = 0; i < 9; i++) { const e = i % 2 ? 1 : -1; b.leaves.rosette(rng, 'fern', e * (w * 0.62 + rng.range(0.5, 4)), rng.range(2, top), 3.1 + rng.range(-0.6, 0.6), rng.range(0.9, 1.7), '#4f9a8c', 7, 1.2); }
  b.at();
  const A2 = 44, B2 = 16, wp = [], uv = [], wi = [];
  for (let i = 0; i <= A2; i++) { const t = i / A2, run = Math.min(1, t / 0.2), f = Math.max(0, (t - 0.2) / 0.8), d = r + 4.4 - run * 5.4 - Math.sqrt(f) * 3.7, y = top + 0.42 - fall(f) * (top - base - 0.4), ww = w * (0.8 + f * 0.3); for (let j = 0; j <= B2; j++) { const u = j / B2 - 0.5, dd = d - Math.cos(u * Math.PI) * 0.45 * Math.min(1, f * 5) + Math.sin(j * 2.1) * 0.1 * f; wp.push(c * dd - s * u * ww, y, s * dd + c * u * ww); uv.push(j / B2, 1 - t); if (i < A2 && j < B2) { const q = i * (B2 + 1) + j; wi.push(q, q + 1, q + B2 + 1, q + 1, q + B2 + 2, q + B2 + 1); } } }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); wg.setIndex(wi);
  return { geometry: wg, splash: [c * (r - 4.6), base + 0.5, s * (r - 4.6)], pools };
}
const fall = (f) => f * f * 0.35 + f * 0.65;

// --------------------------------------------------------------- praia
// Ilha com praia, encosta e topo gramado. Devolve a altura em cada ponto.
export function island(b, rng, x, z, R, H, { rocky = 0.4, seed = 1, low = false } = {}) {
  const rad = (a) => R * (1 + 0.14 * Math.sin(a * 3 + seed) + 0.08 * Math.sin(a * 5 - seed * 2));
  const hf = (px, pz) => { const dx = px - x, dz = pz - z, t = Math.hypot(dx, dz) / rad(Math.atan2(dz, dx)), hill = (1 - ramp(t, 0.12, 0.74)) * H * (0.62 + 0.55 * ridge(px * 0.045 + seed, pz * 0.045)); return hill + 1.1 - ramp(t, 0.72, 1.08) * 4.4; };
  const make = (tMax, n, off, tint) => { const pos = [], col = [], idx = [], S = 88, k = new THREE.Color(); for (let i = 0; i <= n; i++) for (let j = 0; j <= S; j++) { const a = (j / S) * TAU, d = rad(a) * tMax * (i / n), px = Math.cos(a) * d, pz = Math.sin(a) * d, y = hf(x + px, z + pz) + off - (i === n && off ? 0.5 : 0); pos.push(px, y, pz); k.set(tint(px, y, pz, i / n)); col.push(k.r, k.g, k.b); if (i < n && j < S) { const q = i * (S + 1) + j, m = q + S + 1; idx.push(q, q + 1, m, q + 1, m + 1, m); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  b.add(make(1.12, 34, 0, (px, y) => (y > 2.4 && rocky ? mix('#e8cf9a', '#b08a68', ramp(y, 2, 4)) : y < -0.4 ? '#d9c18c' : '#f3dfad')), '#ffffff', { p: [x, 0, z], tex: rocky && H > 7 ? 'rock' : 'sand', shade: 0 });
  if (!low) b.add(make(0.7, 26, 0.1, (px, y, pz) => mix('#5f9f4a', '#9ac75a', 0.5 + 0.5 * Math.sin(px * 0.3) * Math.cos(pz * 0.27))), '#ffffff', { p: [x, 0, z], tex: 'grass', shade: 0 });
  return hf;
}

const THATCH = ['#d6b06a', '#c49a56', '#e0bf7e'];
// Bangalô de palha sobre palafitas, com varanda, rede e escada. floor: altura do piso
export function bungalow(b, rng, x, floor, z, ry, { legs = 4, wall = '#e9d3a4', door = '#3f8f9c', hammock = true } = {}) {
  b.at(x, floor, z, ry);
  for (const e of [-1, 0, 1]) for (const f of [-1, 0, 1]) b.add(G.cyl6, '#8f6b4b', { p: [e * 3.3, -legs / 2, f * 3.3], s: [0.2, legs, 0.2], tex: 'bark' });
  for (const e of [-1, 1]) for (const q of [-1, 1]) b.add(limbGeometry([[e * 3.3, -legs * 0.8, -3.3 * q], [e * 3.3, -0.3, 0]], [0.09, 0.09], { sides: 6, segs: 2 }), '#8f6b4b', { tex: 'bark' });
  for (let i = 0; i < 17; i++) b.add(G.box, ['#b88d60', '#a97d52', '#c79c6e'][i % 3], { p: [-3.8 + i * 0.475, 0, 0.5], s: [0.44, 0.2, 9], sharp: true, tex: 'wood' });
  // paredes de bambu com janelas
  const W = 2.9, bam = (px, pz, len, h0 = 0.1) => b.add(G.cyl6, mix(wall, '#b58e4e', rng() * 0.45), { p: [px, h0 + len / 2, pz], s: [0.17, len, 0.17], tex: 'plain', shade: 0.2 });
  for (let i = 0; i <= 17; i++) { const u = -W + i * (W * 2 / 17), win = Math.abs(u + 1.5) < 0.7, dr = Math.abs(u - 1.1) < 0.72; for (const side of [0, 1, 2, 3]) { const pz = side === 0 ? 1.6 : side === 1 ? -3.6 : u * 0.9 - 1, px = side < 2 ? u : side === 2 ? -W : W; if (side === 0 && dr) { bam(px, pz, 0.55, 2.55); continue; } if (side === 0 ? win : Math.abs(u) < 0.75) { bam(px, pz, 1, 0.1); bam(px, pz, 0.75, 2.35); } else bam(px, pz, 3); } }
  const frame = (p, r, s) => { b.add(G.box, '#4a8a98', { p, r, s: [1.35 * s, 1.15 * s, 0.05], sharp: true, tex: 'plain' }); for (const e of [-1, 1]) { b.add(G.box, '#fdf3da', { p: [p[0], p[1] + e * 0.62 * s, p[2] + 0.06], r, s: [1.6 * s, 0.13, 0.14], sharp: true, tex: 'wood' }); b.add(G.box, '#fdf3da', { p: [p[0] + e * 0.74 * s, p[1], p[2] + 0.06], r, s: [0.13, 1.35 * s, 0.14], sharp: true, tex: 'wood' }); } b.add(G.box, '#fdf3da', { p: [p[0], p[1], p[2] + 0.06], s: [0.08, 1.2, 0.08], sharp: true }); };
  frame([-1.5, 1.72, 1.62], [0, 0, 0], 1);
  b.add(G.box, door, { p: [1.1, 1.3, 1.6], s: [1.2, 2.4, 0.14], sharp: true, tex: 'wood' }).add(G.box, '#fdf3da', { p: [1.1, 2.58, 1.65], s: [1.6, 0.16, 0.2], sharp: true, tex: 'wood' }).add(G.ball, '#f0c95a', { p: [1.55, 1.3, 1.73], s: 0.07 });
  for (const e of [-1, 1]) for (const f of [-1, 1]) b.add(G.cyl, '#a5784e', { p: [e * W, 1.65, f > 0 ? 1.6 : -3.6], s: [0.2, 3.3, 0.2], tex: 'bark' });
  // telhado de palha em camadas franjadas
  for (let k = 0; k < 5; k++) { const q = 1 - k * 0.185, y = 3 + k * 0.72; b.add(new THREE.CylinderGeometry(0.74, 1, 1, 4, 1, true).rotateY(Math.PI / 4), THATCH[k % 3], { p: [0, y + 0.3, -0.6], s: [6.4 * q, 0.95, 6.9 * q], tex: 'bark', shade: 0.35 }); const n = Math.round(26 * q); for (let i = 0; i < n; i++) for (let sd = 0; sd < 4; sd++) { const u = ((i + 0.5) / n - 0.5) * 2, X = 4.5 * q, Z = 4.88 * q, p = sd < 2 ? [u * X, y - 0.18, (sd ? -1 : 1) * Z - 0.6] : [(sd === 2 ? -1 : 1) * X, y - 0.18, u * Z - 0.6]; b.add(tinyCone, THATCH[(i + sd) % 3], { p, r: [Math.PI, 0, 0], s: [0.24, rng.range(0.4, 0.75), 0.13], tex: 'plain', shade: 0 }); } }
  b.add(G.ball, '#b58a48', { p: [0, 6.9, -0.6], s: [0.6, 0.45, 0.65], tex: 'bark' });
  // varanda
  for (let i = 0; i < 12; i++) for (const e of [-1, 1]) b.add(G.cyl6, '#c79c6e', { p: [e * 3.8, 0.55, -3.6 + i * 0.76], s: [0.05, 0.95, 0.05] });
  for (let i = 0; i <= 10; i++) { const u = -3.8 + i * 0.76; if (u > 0.3 && u < 2) continue; b.add(G.cyl6, '#c79c6e', { p: [u, 0.55, 4.9], s: [0.05, 0.95, 0.05] }); }
  for (const e of [-1, 1]) b.add(G.box, '#a97d52', { p: [e * 3.8, 1.05, 0.5], s: [0.14, 0.12, 9], sharp: true, tex: 'wood' }); b.add(G.box, '#a97d52', { p: [-1.75, 1.05, 4.9], s: [4.1, 0.12, 0.14], sharp: true, tex: 'wood' }).add(G.box, '#a97d52', { p: [2.95, 1.05, 4.9], s: [1.7, 0.12, 0.14], sharp: true, tex: 'wood' });
  for (const e of [-3.7, 3.7]) b.add(G.cyl6, '#a5784e', { p: [e, 1.55, 4.8], s: [0.11, 3.1, 0.11], tex: 'bark' });
  if (hammock) { const g = new THREE.PlaneGeometry(2.9, 0.95, 18, 6).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / 1.45; p.setY(i, u * u * 0.75 + (p.getZ(i) / 0.48) ** 2 * 0.16); } g.computeVertexNormals(); const back = g.clone(); back.index.array.reverse(); back.computeVertexNormals(); for (const q of [g, back]) b.add(q, '#e8705f', { p: [-1.9, 0.62, 3.5], tex: 'plain', shade: 0 }); for (const e of [-1, 1]) b.add(limbGeometry([[-1.9 + e * 1.4, 1.35, 3.5], [-1.9 + e * 1.75, 2.2, 4]], [0.03, 0.03], { sides: 5, segs: 2 }), '#f3e6c8'); }
  b.add(lathe([[0.2, 0], [0.32, 0.25], [0.24, 0.55], [0.3, 0.62]], 20), '#c9693f', { p: [3.2, 0.1, 2.2], tex: 'stone' }); b.leaves.rosette(rng, 'fern', 3.2, 0.7, 2.2, 0.8, '#5aa84a', 8, 0.8);
  b.add(G.ball, '#ffdf9a', { p: [0.1, 2.75, 1.95], s: [0.16, 0.22, 0.16], glow: true });
  for (let i = 0; i < Math.ceil(legs / 0.36); i++) b.add(G.box, '#a97d52', { p: [1.1, -0.2 - i * 0.36, 5.2 + i * 0.36], s: [1.5, 0.13, 0.42], sharp: true, tex: 'wood' });
  b.at();
}

// passarela de tábuas entre dois pontos, com estacas e cordas
export function boardwalk(b, rng, p, q, y = 0.75, wide = 2.2) {
  const L = Math.hypot(q[0] - p[0], q[1] - p[1]), ry = Math.atan2(-(q[1] - p[1]), q[0] - p[0]), n = Math.floor(L / 0.52), at = (t, e = 0) => [p[0] + (q[0] - p[0]) * t + Math.sin(ry) * e, p[1] + (q[1] - p[1]) * t + Math.cos(ry) * e];
  for (let i = 0; i <= n; i++) { const [x, z] = at(i / n); b.add(G.box, rng.pick(['#b88d60', '#a97d52', '#c79c6e']), { p: [x, y + rng.range(-0.02, 0.02), z], r: [0, ry + rng.range(-0.03, 0.03), 0], s: [0.46, 0.14, wide], sharp: true, tex: 'wood' }); }
  const m = Math.max(1, Math.round(L / 4)); for (let i = 0; i <= m; i++) for (const e of [-1, 1]) { const [x, z] = at(i / m, e * wide * 0.52); b.add(G.cyl6, '#8f6b4b', { p: [x, y - 1.3, z], s: [0.15, 4.6, 0.15], tex: 'bark' }).add(new THREE.TorusGeometry(0.17, 0.045, 6, 14), '#f3e6c8', { p: [x, y + 0.72, z], r: [Math.PI / 2, 0, 0] }); if (i < m) { const [u, v] = at((i + 1) / m, e * wide * 0.52); b.add(limbGeometry([[x, y + 0.75, z], [(x + u) / 2, y + 0.42, (z + v) / 2], [u, y + 0.75, v]], [0.045, 0.045], { sides: 6, segs: 8 }), '#f3e6c8'); } }
}

export function lighthouse(b, rng, x, y, z) {
  b.at(x, y, z, Math.atan2(-x, -z));
  b.add(G.cyl, '#b9a88e', { p: [0, 0.2, 0], s: [4.8, 2.4, 4.8], tex: 'blocks' });
  const R = (t) => 3 - 1.35 * t ** 0.8; for (let i = 0; i < 6; i++) b.add(new THREE.CylinderGeometry(R((i + 1) / 6), R(i / 6), 3.4, 44, 3), i % 2 ? '#e2584d' : '#fdf6ea', { p: [0, 3.1 + i * 3.4, 0], tex: 'plaster', shade: 0.08 });
  for (let i = 0; i < 4; i++) { const t = (i * 4.6 + 3) / 20.4, a = i * 0.75; b.add(G.box, '#4a5f70', { p: [Math.sin(a) * (R(t) + 0.02), 4 + i * 4.6, Math.cos(a) * (R(t) + 0.02)], r: [0, a, 0], s: [0.7, 1.2, 0.2], sharp: true, tex: 'plain' }).add(G.box, '#d9cbb0', { p: [Math.sin(a) * (R(t) + 0.06), 3.3 + i * 4.6, Math.cos(a) * (R(t) + 0.06)], r: [0, a, 0], s: [1, 0.16, 0.4], sharp: true }); }
  b.add(G.box, '#3f8f9c', { p: [0, 2.4, 3], s: [1.3, 2.3, 0.3], sharp: true, tex: 'wood' }).add(G.box, '#d9cbb0', { p: [0, 3.68, 3], s: [1.9, 0.3, 0.6], tex: 'stone' });
  const y1 = 21.8; b.add(lathe([[1.6, 0], [2.6, 0.6], [2.65, 0.85], [0.02, 0.86]]), '#fdf6ea', { p: [0, y1 - 0.2, 0], tex: 'plaster' });
  for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU; b.add(G.cyl6, '#38505a', { p: [Math.cos(a) * 2.45, y1 + 1.15, Math.sin(a) * 2.45], s: [0.045, 1, 0.045], tex: 'plain' }); } for (const e of [0.7, 1.15]) b.add(new THREE.TorusGeometry(2.45, 0.055, 6, 48), '#38505a', { p: [0, y1 + 0.5 + e, 0], r: [Math.PI / 2, 0, 0], tex: 'plain' });
  b.add(G.cyl, '#fff0b0', { p: [0, y1 + 2, 0], s: [0.85, 1.7, 0.85], glow: true }); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; b.add(G.cyl6, '#38505a', { p: [Math.cos(a) * 1.45, y1 + 1.95, Math.sin(a) * 1.45], s: [0.06, 2.5, 0.06], tex: 'plain' }); }
  b.add(lathe([[1.85, 0], [1.6, 0.5], [0.9, 1.2], [0.18, 1.6], [0.12, 2.1]]), '#c94f4a', { p: [0, y1 + 3.2, 0], tex: 'plain' }).add(G.ball, '#f0c95a', { p: [0, y1 + 5.4, 0], s: 0.24, tex: 'plain' });
  // casa do faroleiro
  b.add(G.box, '#fdf3e0', { p: [5.2, 1.9, -0.4], s: [5, 3.4, 4.6], sharp: true, tex: 'plaster' }); for (const e of [-1, 1]) b.add(G.box, '#c4644a', { p: [5.2, 4.35, -0.4 + e * 1.35], r: [e * 0.66, 0, 0], s: [5.7, 0.24, 3.5], sharp: true, tex: 'tiles' });
  for (const u of [3.9, 6.4]) b.add(G.box, '#fbf4e6', { p: [u, 2.1, 1.95], s: [1.2, 1.3, 0.16], sharp: true }).add(G.box, '#5f8fb0', { p: [u, 2.1, 2.04], s: [0.9, 1, 0.1], sharp: true }).add(G.box, '#5f8fb0', { p: [u, 1.3, 2.2], s: [1.3, 0.24, 0.4], sharp: true, tex: 'wood' });
  b.add(G.box, '#3f8f9c', { p: [5.15, 1.4, 1.95], s: [0.95, 2.1, 0.14], sharp: true, tex: 'wood' }).add(G.box, '#a86a50', { p: [6.9, 5.6, -0.9], s: [0.7, 1.8, 0.7], sharp: true, tex: 'brick' }); b.at();
}

// arco marinho contínuo, com copa verde
export function seaArch(b, rng, x, z, ry, k = 1) {
  b.at(x, 0, z, ry); const pts = []; for (let i = 0; i <= 9; i++) { const t = Math.PI * (i / 9); pts.push([Math.cos(t) * 12 * k, -5 + Math.sin(t) * 21 * k, Math.sin(t * 2) * 1.6 * k]); }
  const g = limbGeometry(pts, [6.4, 5, 4, 3.6, 4.2, 5.2, 6.8].map((v) => v * k), { sides: 46, segs: 70 }), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const n = (ridge(p.getX(i) * 0.07 + 4, p.getY(i) * 0.09 + p.getZ(i) * 0.06) - 0.45) * 2.6 * k, st = Math.sin(p.getY(i) * 1.7) * 0.16; p.setXYZ(i, p.getX(i) * (1 + n * 0.018) + st, p.getY(i) + n * 0.25, p.getZ(i) * (1 + n * 0.13) + st); } g.computeVertexNormals();
  b.add(g, '#c49a76', { tex: 'rock', shade: 0.35 }); for (let i = 0; i < 9; i++) { const t = 0.75 + i * 0.205; bush(b, rng, Math.cos(t) * 12.6 * k, -5 + Math.sin(t) * 24 * k, rng.range(-1.6, 1.6) * k, rng.range(1.3, 2.2) * k, '#5fae52'); } b.at();
}

// --------------------------------------------------------------- barcos
// casco: seções ao longo de z com proa levantada
function hull(L, W, H) {
  const N = 30, M = 14, pos = [], idx = []; for (let i = 0; i <= N; i++) { const t = i / N, u = t * 2 - 1, w = W * Math.sqrt(Math.max(0.004, 1 - Math.abs(u) ** (u > 0 ? 2.2 : 4.5))), top = H * (0.62 + 0.42 * Math.max(0, u) ** 2 + 0.16 * Math.max(0, -u) ** 2); for (let j = 0; j <= M; j++) { const a = (j / M) * Math.PI, k = Math.sin(a) ** 0.62; pos.push(-Math.cos(a) * w * (0.8 + 0.2 * (1 - k)), top - k * (top + H * 0.42 * (1 - Math.max(0, u) ** 3)), u * L / 2); if (i < N && j < M) { const q = i * (M + 1) + j, m = q + M + 1; idx.push(q, q + 1, m, q + 1, m + 1, m); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// vela triangular enfunada: três cantos e barriga
function sail(a, c, d, belly) {
  const N = 18, pos = [], idx = [], col = [], v = (p, i) => p[i]; for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const t = i / N, s = j / N, m = [0, 1, 2].map((k) => v(a, k) * (1 - t) + (v(c, k) * (1 - s) + v(d, k) * s) * t); m[0] += belly * Math.sin(Math.PI * s) * Math.sin(Math.PI * Math.min(1, t * 0.9)) * t; pos.push(...m); const band = Math.floor(t * 6) % 2 ? 1 : 0.86; col.push(band, band, band); if (i < N && j < N) { const q = i * (N + 1) + j, w = q + N + 1; idx.push(q, w, q + 1, q + 1, w, w + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); const r = g.clone(); r.setIndex(idx.map((q, i) => idx[i - (i % 3) + (2 - (i % 3))])); r.computeVertexNormals(); return mergeGeometries([g.toNonIndexed(), r.toNonIndexed()]);
}
export function sailboat(group, rng, { color = '#ff8a5c', trim = '#3f8f9c', crew = null } = {}) {
  const root = new THREE.Group(), b = new Batch('wood'), g = hull(9.6, 1.65, 1.7), inner = hull(9.2, 1.5, 1.6); inner.index.array.reverse(); inner.computeVertexNormals();
  b.add(g, '#a86f48', { shade: 0.35 }).add(inner, '#c99a68', { shade: 0.2 });
  for (const e of [-1, 1]) for (const [y, r, c] of [[0, 0.1, '#f7ead0'], [-0.26, 0.07, trim]]) { const pts = []; for (let i = 0; i <= 12; i++) { const u = (i / 12) * 2 - 1, w = 1.67 * Math.sqrt(Math.max(0.004, 1 - Math.abs(u) ** (u > 0 ? 2.2 : 4.5))); pts.push([e * w, y + 1.7 * (0.62 + 0.42 * Math.max(0, u) ** 2 + 0.16 * Math.max(0, -u) ** 2), u * 4.8]); } b.add(limbGeometry(pts, [r, r], { sides: 7, segs: 36 }), c, { tex: 'plain' }); }
  for (let i = 0; i < 12; i++) b.add(G.box, i % 2 ? '#c99a68' : '#b8875a', { p: [0, 0.42, -4 + i * 0.62], s: [2.5 * Math.sqrt(1 - Math.abs(-4 + i * 0.62) ** 2.4 / 60), 0.09, 0.58], sharp: true });
  for (const z of [-2.9, 1.6]) b.add(G.box, '#a86f48', { p: [0, 0.92, z], s: [2.7, 0.12, 0.6], sharp: true });
  b.add(limbGeometry([[0, 0.2, 0.7], [0, 5, 0.6], [0, 10.2, 0.45]], [0.17, 0.13, 0.07], { sides: 10, segs: 8 }), '#8a5a3c').add(limbGeometry([[0, 1.95, 0.7], [0.4, 1.85, -4.2]], [0.09, 0.07], { sides: 8, segs: 3 }), '#8a5a3c').add(limbGeometry([[0, 1.55, 4.3], [0, 2, 6.4]], [0.1, 0.05], { sides: 8, segs: 3 }), '#8a5a3c');
  b.add(sail([0, 9.9, 0.35], [0, 2.1, 0.5], [0.4, 2, -4.1], 0.95), color, { tex: 'plain', shade: 0 }).add(sail([0, 8.7, 0.7], [0, 2.1, 6.2], [0.35, 2, 1], 0.75), '#fdf6e6', { tex: 'plain', shade: 0 });
  for (const [p, q] of [[[0, 10, 0.45], [0, 2, 6.4]], [[0, 10, 0.45], [0, 1.4, -4.7]], [[0, 7.5, 0.5], [1.5, 1.15, 0.2]], [[0, 7.5, 0.5], [-1.5, 1.15, 0.2]]]) b.add(limbGeometry([p, q], [0.022, 0.022], { sides: 4, segs: 2 }), '#f3e6c8', { tex: 'plain' });
  b.add(G.box, trim, { p: [0.25, 10.05, 0.05], s: [0.05, 0.36, 0.8], sharp: true, tex: 'plain' }).add(G.box, '#8a5a3c', { p: [0, 0.35, -4.95], s: [0.12, 1.9, 0.7], sharp: true }).add(limbGeometry([[0, 1.45, -4.9], [0, 1.55, -3.6]], [0.06, 0.05], { sides: 6, segs: 2 }), '#8a5a3c');
  b.add(G.cyl, '#9c6a4a', { p: [0.7, 0.85, 2.8], s: [0.36, 0.8, 0.36] }).add(G.box, '#c98f58', { p: [-0.6, 0.75, 2.7], r: [0, 0.3, 0], s: [0.7, 0.6, 0.7], sharp: true }); for (const e of [-1, 1]) b.add(new THREE.TorusGeometry(0.33, 0.1, 9, 22), e > 0 ? '#e2584d' : '#fdf6ea', { p: [e * 1.62, 0.78, -1], r: [0, Math.PI / 2, 0], tex: 'plain' });
  crew?.(b); b.build(root); group.add(root); return root;
}
