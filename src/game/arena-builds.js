// Construções detalhadas dos cenários: casa na árvore, chalé, guardião de
// pedra, coluna, templo, obelisco e boca de cascata. Desenho próprio.
import * as THREE from 'three';
import { G, TAU, boulder, limbGeometry, mix } from './arena-kit.js';

const V = (x, y, z) => [x, y, z];

// rotação local (x, z) seguida do giro em Y, na ordem XYZ usada pelo Batch
export function aimed(x, y, z) {
  const e = new THREE.Euler(x, y, z, 'YXZ').reorder('XYZ');
  return [e.x, e.y, e.z];
}

// perfil girado: pontos [raio, altura]
export function lathe(points, segs = 40) {
  return new THREE.LatheGeometry(new THREE.CatmullRomCurve3(points.map(([r, y]) => new THREE.Vector3(r, y, 0))).getPoints(points.length * 6).map((p) => new THREE.Vector2(Math.max(0.001, p.x), p.y)), segs);
}

// ------------------------------------------------------------ floresta
// Plataforma em volta de um tronco, com escoras, guarda-corpo, lanternas e
// escada em caracol até o chão. gaps: ângulos (mundo) onde chegam as pontes.
export function treeDeck(b, rng, x, z, y, groundAt, w, { gaps = [], radius = 4, hut = false, stairFrom = 0, lantern }) {
  const wood = ['#a97d50', '#936a42', '#b98d5e', '#9d744a'];
  const near = (a, list, d) => list.some((g) => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))) < d);
  const n = 34;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, m = (radius + w * 0.7) / 2;
    b.add(G.box, wood[i % 4], { p: V(x + Math.cos(a) * m, y, z + Math.sin(a) * m), r: [0, -a, 0], s: [radius - w * 0.7, 0.2, (TAU * radius) / n * 0.97], sharp: true, tex: 'wood' });
  }
  b.add(new THREE.TorusGeometry(radius - 0.08, 0.15, 8, 48), '#6b4c36', { p: V(x, y - 0.12, z), r: [Math.PI / 2, 0, 0], tex: 'wood' });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2, c = Math.cos(a), s = Math.sin(a); b.add(limbGeometry([V(x + c * w * 0.6, y - 2.7, z + s * w * 0.6), V(x + c * radius * 0.62, y - 1, z + s * radius * 0.62), V(x + c * radius * 0.92, y - 0.15, z + s * radius * 0.92)], [0.2, 0.17, 0.15], { sides: 8, segs: 7 }), '#6b4c36', { tex: 'bark' }); }
  const stairTop = stairFrom, posts = 22;
  for (let i = 0; i < posts; i++) {
    const a = (i / posts) * TAU, a2 = ((i + 1) / posts) * TAU, r = radius - 0.12;
    if (near(a, gaps, 0.36) || near(a, [stairTop], 0.26)) continue;
    b.add(G.cyl6, '#6b4c36', { p: V(x + Math.cos(a) * r, y + 0.65, z + Math.sin(a) * r), s: [0.09, 1.3, 0.09], tex: 'wood' });
    if (near(a2, gaps, 0.36) || near(a2, [stairTop], 0.26)) continue;
    for (const h of [0.6, 1.2]) b.add(limbGeometry([V(x + Math.cos(a) * r, y + h, z + Math.sin(a) * r), V(x + Math.cos((a + a2) / 2) * r, y + h - 0.06, z + Math.sin((a + a2) / 2) * r), V(x + Math.cos(a2) * r, y + h, z + Math.sin(a2) * r)], [0.05, 0.05], { sides: 6, segs: 4 }), '#c9ab78');
    if (i % 5 === 0) lantern(x + Math.cos(a) * r, y + 1.75, z + Math.sin(a) * r);
  }
  // escada em caracol
  const g0 = groundAt(x, z), steps = Math.ceil((y - g0) / 0.36);
  for (let i = 0; i <= steps; i++) {
    const a = stairTop + i * 0.17, r = w * 1.05 + 1.15, sy = y - i * 0.36, sx = x + Math.cos(a) * r, sz = z + Math.sin(a) * r;
    if (sy < groundAt(sx, sz) - 0.4) break;
    b.add(G.box, wood[i % 4], { p: V(sx, sy, sz), r: [0, -a, 0], s: [1.9, 0.16, 0.62], sharp: true, tex: 'wood' });
    b.add(limbGeometry([V(x + Math.cos(a) * w * 0.8, sy - 0.55, z + Math.sin(a) * w * 0.8), V(sx, sy - 0.1, sz)], [0.09, 0.07], { sides: 6, segs: 2 }), '#6b4c36', { tex: 'bark' });
    const o = r + 0.88; b.add(G.cyl6, '#6b4c36', { p: V(x + Math.cos(a) * o, sy + 0.5, z + Math.sin(a) * o), s: [0.05, 1.1, 0.05], tex: 'wood' });
    const a3 = a + 0.17; if (i < steps) b.add(limbGeometry([V(x + Math.cos(a) * o, sy + 1.05, z + Math.sin(a) * o), V(x + Math.cos(a3) * o, sy + 0.69, z + Math.sin(a3) * o)], [0.045, 0.045], { sides: 6, segs: 2 }), '#c9ab78');
  }
  if (!hut) return;
  // cabana redonda abraçando o tronco
  const r = w + 1.25;
  for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU; if (near(a, gaps, 0.24)) continue; b.add(G.box, mix('#b58a5c', '#8d6640', rng()), { p: V(x + Math.cos(a) * r, y + 1.5, z + Math.sin(a) * r), r: [0, -a, 0], s: [0.16, 2.9, (TAU * r) / 26], sharp: true, tex: 'wood' }); }
  for (let k = 0; k < 4; k++) b.add(new THREE.CylinderGeometry(0.66 + k * 0.02, 1, 1, 40, 1, true), mix('#8a5a44', '#a8714e', k / 3), { p: V(x, y + 3.2 + k * 0.62, z), s: [(r + 1) * (1 - k * 0.19), 1, (r + 1) * (1 - k * 0.19)], tex: 'tiles' });
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.5; if (near(a, gaps, 0.4)) continue; b.add(G.cyl, '#f3e6c8', { p: V(x + Math.cos(a) * (r + 0.05), y + 1.75, z + Math.sin(a) * (r + 0.05)), r: aimed(0, -a, Math.PI / 2), s: [0.52, 0.14, 0.52] }).add(G.cyl, '#ffd98c', { p: V(x + Math.cos(a) * (r + 0.11), y + 1.75, z + Math.sin(a) * (r + 0.11)), r: aimed(0, -a, Math.PI / 2), s: [0.4, 0.1, 0.4], glow: true }); }
}

// ---------------------------------------------------------------- neve
// Chalé de toras: base de pedra, sacada, janelas com venezianas, beiral largo
// com neve acumulada, estalactites de gelo, lenha e chaminé.
export function chalet(b, rng, x, y, z, ry, { w = 7.4, d = 7, log = '#94603f', trim = '#e9d6b4', shutter = '#3f7f78', two = true } = {}) {
  b.at(x, y, z, ry);
  const H = two ? 6 : 3.7, f = d / 2, hw = w / 2, dark = mix(log, '#1c0f0a', 0.35);
  b.add(G.box, '#8d94a4', { p: [0, -1, 0], s: [w + 0.5, 3.2, d + 0.5], sharp: true, tex: 'blocks' });
  for (let k = 0; k * 0.36 < H - 0.5; k++) {
    const ly = 0.78 + k * 0.36, c = mix(log, k % 2 ? '#d29a68' : '#6b4028', 0.14);
    for (const e of [-1, 1]) { b.add(G.cyl6, c, { p: [0, ly, e * f], r: [0, 0, Math.PI / 2], s: [0.2, w + 0.9, 0.2], tex: 'bark', shade: 0.35 }); b.add(G.cyl6, c, { p: [e * hw, ly + 0.18, 0], r: [Math.PI / 2, 0, 0], s: [0.2, d + 0.9, 0.2], tex: 'bark', shade: 0.35 }); }
  }
  b.add(G.box, dark, { p: [0, H / 2 + 0.4, 0], s: [w - 0.1, H, d - 0.1], sharp: true, tex: 'wood' });
  // empena com tábuas verticais (cumeeira ao longo de z)
  const rise = w * 0.48, top = H + 0.55;
  for (const e of [-1, 1]) for (let k = -9; k <= 9; k++) { const px = (k / 9.5) * hw, hh = rise * (1 - Math.abs(px) / hw); if (hh > 0.1) b.add(G.box, mix(log, k % 2 ? '#c98f5e' : '#7a4c30', 0.25), { p: [px, top + hh / 2 - 0.05, e * (f - 0.05)], s: [hw / 9.8, hh + 0.12, 0.2], sharp: true, tex: 'wood' }); }
  // telhado, manta de neve e estalactites
  const over = 1.25, run = hw + over, sl = Math.hypot(run, rise * run / hw), an = Math.atan2(rise, hw), L = d + 2.7;
  for (const e of [-1, 1]) {
    const cx = e * run / 2, cy = top + rise - (rise * run / hw) / 2;
    b.add(G.box, '#6b4430', { p: [cx, cy + 0.08, 0], r: [0, 0, e * -an], s: [sl, 0.22, L], sharp: true, tex: 'wood' });
    b.add(G.box, '#f7fbff', { p: [cx + e * 0.05, cy + 0.42, 0], r: [0, 0, e * -an], s: [sl + 0.12, 0.55, L + 0.2], tex: 'snow', shade: 0.12 });
    for (let k = 0; k < 9; k++) b.add(G.ball, '#f7fbff', { p: [e * (run - 0.05), top + rise - rise * run / hw + 0.34, -L / 2 + (k + 0.5) * L / 9], s: [0.42, 0.3 + rng() * 0.1, L / 15], tex: 'snow', shade: 0.15 });
    for (let k = 0; k < 15; k++) { const q = rng.range(0.25, 0.85); b.add(G.cone, '#d4efff', { p: [e * (run - 0.02), top + rise - rise * run / hw - q / 2 + 0.05, -L / 2 + (k + rng()) * L / 15], r: [Math.PI, 0, 0], s: [0.07, q, 0.07], tex: 'ice' }); }
    for (const g of [-1, 1]) b.add(G.box, trim, { p: [cx, cy - 0.1, g * (L / 2 - 0.05)], r: [0, 0, e * -an], s: [sl, 0.34, 0.14], sharp: true, tex: 'wood' });
    for (let k = 0; k < 4; k++) b.add(G.box, dark, { p: [e * hw * 0.98, top - 0.05, -f + 0.6 + k * (d - 1.2) / 3], s: [1.5, 0.22, 0.22], sharp: true, tex: 'wood' });
  }
  b.add(G.cyl, '#f7fbff', { p: [0, top + rise + 0.42, 0], r: [Math.PI / 2, 0, 0], s: [0.42, L + 0.15, 0.3], tex: 'snow', shade: 0.1 });
  const win = (wx, wy, wz, side = 0, q = 1) => {
    // side 0: fachada (+z); ±1: laterais
    const at = (u, v, o) => (side ? [side * (hw + 0.16 + o), wy + v, wz - side * u] : [wx + u, wy + v, f + 0.16 + o]), R = side ? [0, side * Math.PI / 2, 0] : [0, 0, 0];
    b.add(G.box, trim, { p: at(0, 0, 0), r: R, s: [1.35 * q, 1.45 * q, 0.2], sharp: true, tex: 'wood' }).add(G.box, '#ffd687', { p: at(0, 0, 0.08), r: R, s: [1.08 * q, 1.18 * q, 0.08], glow: true });
    b.add(G.box, trim, { p: at(0, 0, 0.13), r: R, s: [0.08, 1.2 * q, 0.06], sharp: true }).add(G.box, trim, { p: at(0, 0.12, 0.13), r: R, s: [1.1 * q, 0.08, 0.06], sharp: true });
    for (const e of [-1, 1]) { b.add(G.box, shutter, { p: at(e * 1.02 * q, 0, 0.02), r: R, s: [0.56 * q, 1.42 * q, 0.12], sharp: true, tex: 'wood' }); b.add(G.ball, trim, { p: at(e * 1.02 * q, 0.2, 0.09), s: [0.1, 0.1, 0.04] }); }
    b.add(G.box, '#7a4c34', { p: at(0, -0.86 * q, 0.2), r: R, s: [1.5 * q, 0.26, 0.36], sharp: true, tex: 'wood' }).add(G.ball, '#f7fbff', { p: at(0, -0.7 * q, 0.22), r: R, s: [0.74 * q, 0.13, 0.2], tex: 'snow' });
  };
  win(-w * 0.27, 2.1, 0); win(0, two ? 5.1 : 4.9, 0, 0, two ? 1 : 0.75);
  for (const e of [-1, 1]) { win(0, 2.1, -d * 0.2, e); if (two) { win(e * w * 0.29, 5.1, 0, 0, 0.85); win(0, 4.9, d * 0.16, e, 0.85); } }
  // porta com arco, degraus e lampião
  const px = w * 0.22;
  b.add(G.box, trim, { p: [px, 1.75, f + 0.16], s: [1.6, 2.7, 0.22], sharp: true, tex: 'wood' }).add(G.box, shutter, { p: [px, 1.62, f + 0.27], s: [1.2, 2.3, 0.12], sharp: true, tex: 'wood' }).add(G.cyl, '#ffd687', { p: [px, 2.3, f + 0.34], r: [Math.PI / 2, 0, 0], s: [0.26, 0.05, 0.26], glow: true }).add(G.ball, '#e8c25a', { p: [px + 0.42, 1.5, f + 0.38], s: 0.07 });
  for (let k = 0; k < 3; k++) b.add(G.box, '#a4acbc', { p: [px, 0.42 - k * 0.24, f + 0.7 + k * 0.42], s: [2.1 + k * 0.3, 0.26, 0.6], tex: 'stone' });
  b.add(new THREE.TorusGeometry(0.34, 0.09, 8, 20), '#3f7f52', { p: [px, 2.3, f + 0.36], tex: 'leafy' });
  b.add(G.box, '#3a3230', { p: [px + 1.15, 2.7, f + 0.42], s: [0.08, 0.08, 0.5], sharp: true }).add(G.box, '#ffdf9a', { p: [px + 1.15, 2.4, f + 0.62], s: [0.24, 0.36, 0.24], glow: true }).add(G.cone, '#3a3230', { p: [px + 1.15, 2.68, f + 0.62], s: [0.24, 0.18, 0.24] });
  if (two) {
    // sacada recortada
    b.add(G.box, '#7a4c34', { p: [0, 3.72, f + 0.75], s: [w + 0.3, 0.2, 1.5], sharp: true, tex: 'wood' });
    for (let k = 0; k <= 16; k++) b.add(G.box, k % 2 ? trim : '#b57c50', { p: [-hw + k * w / 16, 4.2, f + 1.42], s: [w / 22, 0.85, 0.07], sharp: true, tex: 'wood' });
    b.add(G.box, '#7a4c34', { p: [0, 4.68, f + 1.42], s: [w + 0.4, 0.13, 0.18], sharp: true, tex: 'wood' }).add(G.box, '#f7fbff', { p: [0, 4.8, f + 1.42], s: [w + 0.35, 0.29, 0.29], tex: 'snow' });
    for (const e of [-1, 1]) { b.add(G.box, '#7a4c34', { p: [e * hw, 2, f + 1.35], s: [0.24, 3.5, 0.24], sharp: true, tex: 'wood' }); b.add(limbGeometry([[e * hw, 2.6, f + 1.35], [e * (hw - 0.35), 3.3, f + 1.35], [e * (hw - 1), 3.62, f + 1.35]], [0.09, 0.09], { sides: 6, segs: 6 }), '#7a4c34', { tex: 'wood' }); }
  }
  // chaminé de pedra com boné de neve, pilha de lenha, trenó de neve na base
  b.add(G.box, '#8d94a4', { p: [-w * 0.27, top + rise * 0.9, -d * 0.2], s: [1.1, 3.2, 1.1], sharp: true, tex: 'blocks' }).add(G.box, '#a4acbc', { p: [-w * 0.27, top + rise * 0.9 + 1.65, -d * 0.2], s: [1.4, 0.3, 1.4], tex: 'stone' }).add(G.ball, '#f7fbff', { p: [-w * 0.27, top + rise * 0.9 + 1.85, -d * 0.2], s: [0.72, 0.22, 0.72], tex: 'snow' });
  for (let r = 0; r < 5; r++) for (let k = 0; k < 8 - (r % 2); k++) { const lz = -d * 0.32 + k * 0.34 + (r % 2) * 0.17; b.add(G.cyl6, '#8a5f42', { p: [-hw - 0.75, 0.25 + r * 0.3, lz], r: [0, 0, Math.PI / 2], s: [0.17, 0.95, 0.17], tex: 'bark' }).add(G.cyl6, '#e0b98a', { p: [-hw - 1.24, 0.25 + r * 0.3, lz], r: [0, 0, Math.PI / 2], s: [0.14, 0.03, 0.14] }); }
  b.add(G.ball, '#f7fbff', { p: [-hw - 0.75, 1.72, -d * 0.32 + 1.2], s: [0.62, 0.2, 1.5], tex: 'snow' });
  for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU; if (Math.sin(a) > 0.75) continue; b.add(G.ball, '#f1f7ff', { p: [Math.cos(a) * (hw + 0.7), 0.05, Math.sin(a) * (f + 0.7)], s: [1.5, rng.range(0.4, 0.75), 1.3], tex: 'snow', shade: 0.1 }); }
  b.at();
}

// ------------------------------------------------------------- deserto
export function flutedColumn(H, r) {
  const g = new THREE.CylinderGeometry(r * 0.84, r, H, 72, 14), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), q = Math.hypot(x, z); if (q < 0.01) continue;
    const t = p.getY(i) / H + 0.5, k = 1 + Math.sin(t * Math.PI) * 0.05 - 0.07 * Math.abs(Math.sin(Math.atan2(z, x) * 9));
    p.setX(i, x * k); p.setZ(i, z * k);
  }
  g.computeVertexNormals();
  return g;
}

export function column(b, rng, x, y, z, H, r, { broken = false } = {}) {
  const c = rng.pick(['#d9a86c', '#cd9a5f', '#dfb27a']);
  b.add(G.box, '#b8824f', { p: [x, y + 0.3, z], s: [r * 3, 0.6, r * 3], tex: 'stone' }).add(lathe([[r * 1.4, 0], [r * 1.5, 0.18], [r * 1.18, 0.42], [r * 1.28, 0.6], [r, 0.8]]), '#cd9a5f', { p: [x, y + 0.6, z], tex: 'stone' });
  b.add(flutedColumn(H, r), c, { p: [x, y + 1.3 + H / 2, z], r: [0, rng() * 3, 0], tex: 'stone', shade: 0.2 });
  const t = y + 1.3 + H;
  if (broken) { for (let k = 0; k < 5; k++) boulder(b, rng, x + rng.range(-0.4, 0.4) * r, t - 0.35, z + rng.range(-0.4, 0.4) * r, r * rng.range(0.4, 0.62), c); return; }
  // capitel em forma de flor aberta
  b.add(lathe([[r * 0.84, 0], [r * 0.95, 0.12], [r * 0.82, 0.24], [r * 1.05, 0.8], [r * 1.75, 1.5], [r * 1.65, 1.62], [0.01, 1.64]]), '#e0b57c', { p: [x, t - 0.1, z], tex: 'stone' });
  for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; b.add(limbGeometry([[x + Math.cos(a) * r * 0.86, t + 0.1, z + Math.sin(a) * r * 0.86], [x + Math.cos(a) * r * 1.12, t + 0.8, z + Math.sin(a) * r * 1.12], [x + Math.cos(a) * r * 1.85, t + 1.38, z + Math.sin(a) * r * 1.85]], [0.1, 0.17, 0.05], { sides: 7, segs: 8 }), k % 2 ? '#58a99a' : '#d08a4e', { tex: 'stone' }); }
  b.add(G.box, '#b8824f', { p: [x, t + 1.8, z], s: [r * 3, 0.5, r * 3], tex: 'stone' });
}

// Guardião: coruja-carneiro sentada, com asas dobradas em camadas de penas,
// chifres em espiral, colar incrustado e pedestal em degraus.
export function guardian(b, rng, x, y, z, ry, k = 1) {
  b.at(x, y, z, ry);
  const A = '#c98f58', B = '#b57c4b', C = '#e0b07a', T = '#4fb8a8', add = (g, c, p, s, r = [0, 0, 0], o = {}) => b.add(g, c, { p: p.map((v) => v * k), s: Array.isArray(s) ? s.map((v) => v * k) : s * k, r, tex: 'stone', shade: 0.3, ...o });
  const limb = (pts, rad, c, o = {}) => b.add(limbGeometry(pts.map((q) => q.map((v) => v * k)), rad.map((v) => v * k), { sides: 14, segs: 18 }), c, { tex: 'stone', shade: 0.25, ...o });
  for (let i = 0; i < 3; i++) add(G.box, [B, A, C][i], [0, -0.6 + i * 1.1, 0.3], [11.4 - i * 1.2, 1.2, 11.4 - i * 1.2], [0, 0, 0], { tex: 'blocks' });
  for (let i = -5; i <= 5; i++) { add(G.box, i % 2 ? T : '#8f5a38', [i * 0.82, 0.55, 5.42], [0.5, 0.5, 0.2], [0, 0, i % 2 ? Math.PI / 4 : 0], { sharp: true }); }
  // corpo, peito e coxas
  b.add(lathe([[3.1, 0], [3.5, 1.4], [3.55, 3.4], [3.1, 5.8], [2.35, 7.8], [1.7, 9]].map(([r, h]) => [r * k, h * k]), 56), A, { p: [0, 2.2 * k, 0], s: [1, 1, 0.92], tex: 'stone', shade: 0.35 });
  add(G.ball, C, [0, 6.1, 1.15], [2.3, 3.4, 2.2]);
  for (let r = 0; r < 7; r++) for (let i = 0; i < 7 - (r % 2); i++) { const n = 7 - (r % 2), u = (i - (n - 1) / 2) * 0.33, yy = 8.4 - r * 0.72, w = Math.cos(u) * (2.1 + Math.sin((r + 1) / 8 * Math.PI) * 0.25); add(G.ball, r % 2 ? '#d6a068' : '#ebc190', [Math.sin(u) * (1.5 + Math.sin((r + 1) / 8 * Math.PI) * 0.75) * 1.05, yy, 1.05 + w * 0.98], [0.4, 0.55, 0.2], [0.25, u, 0]); }
  for (const e of [-1, 1]) {
    add(G.ball, B, [e * 2.3, 3.7, 1.9], [1.45, 1.8, 2]);
    limb([[e * 2.3, 3.4, 2.9], [e * 2.3, 2.6, 3.7], [e * 2.3, 2.45, 4.6]], [0.75, 0.6, 0.5], A);
    for (let q = -1; q <= 1; q++) limb([[e * 2.3 + q * 0.42, 2.7, 4.3], [e * 2.3 + q * 0.6, 2.7, 5], [e * 2.3 + q * 0.66, 2.32, 5.5]], [0.3, 0.27, 0.05], '#8f5a38');
    // asas: três fileiras de penas longas
    for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) {
      const t = i / 7, a = 0.35 + t * 1.75, rr = 3.35 + r * 0.16 - t * 0.25, y0 = 9.1 - r * 1.75 - t * 0.5, len = 3.9 - r * 0.25 + t * 0.6;
      const px = e * Math.sin(a) * rr, pz = Math.cos(a) * rr * 0.95;
      limb([[px * 0.78, y0, pz * 0.78], [px * 1.1, y0 - len * 0.5, pz * 1.1], [px * 1.02, Math.max(2.6, y0 - len), pz * 1.02 - 0.3]], [0.42, 0.5, 0.12], [A, '#d6a068', B][r]);
    }
    add(G.ball, C, [e * 2.45, 9.1, 0.1], [1.25, 1.2, 1.5]);
  }
  // colar
  for (let r = 0; r < 2; r++) for (let i = 0; i < 17; i++) { const u = (i / 16 - 0.5) * 2.7, rr = 1.95 + r * 0.4; add(G.ball, (i + r) % 2 ? T : '#f0d08a', [Math.sin(u) * rr, 9.35 - r * 0.42 - Math.cos(u) * 0.35, Math.cos(u) * rr + 0.2], [0.24, 0.3, 0.17], [0, u, 0], { tex: 'plain' }); }
  // cabeça: disco facial, sobrancelhas, bico curvo e chifres em espiral
  add(G.ball, A, [0, 11.2, 0.15], [2.05, 1.95, 1.9]);
  for (const e of [-1, 1]) {
    add(G.ball, C, [e * 0.82, 11.2, 1.45], [0.98, 1.12, 0.52]);
    for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; add(G.ball, B, [e * 0.82 + Math.cos(a) * 0.88, 11.2 + Math.sin(a) * 1.02, 1.72], [0.13, 0.13, 0.2]); }
    add(G.cyl, '#8f5a38', [e * 0.8, 11.3, 1.95], [0.5, 0.18, 0.5], [Math.PI / 2, 0, 0]); add(G.ball, '#63eadb', [e * 0.8, 11.3, 2.02], [0.36, 0.36, 0.14], [0, 0, 0], { glow: true });
    limb([[e * 0.1, 11.75, 2.2], [e * 0.9, 12.25, 2.1], [e * 1.95, 12.75, 1.2]], [0.3, 0.34, 0.1], B);
    const horn = []; for (let i = 0; i <= 12; i++) { const a = -0.6 + i * 0.44, rr = 1.75 - i * 0.105; horn.push([e * (1.75 + i * 0.075), 11.9 + Math.cos(a) * rr, -0.35 - Math.sin(a) * rr]); }
    b.add(limbGeometry(horn.map((q) => q.map((v) => v * k)), [0.68, 0.62, 0.48, 0.3, 0.08].map((v) => v * k), { sides: 14, segs: 44 }), C, { tex: 'stone' });
  }
  limb([[0, 11.5, 2], [0, 11, 2.65], [0, 10.35, 2.55]], [0.42, 0.36, 0.05], '#8f5a38');
  add(G.cone, T, [0, 13.3, 0.5], [0.4, 0.9, 0.3], [0, 0, 0], { tex: 'plain' });
  // desgaste e areia acumulada
  for (let i = 0; i < 12; i++) { const a = rng() * TAU; add(G.ball, '#ecc68a', [Math.cos(a) * 6.4, -0.5, 0.3 + Math.sin(a) * 6.4], [rng.range(1.5, 3), rng.range(0.4, 1.1), rng.range(1.5, 3)], [0, a, 0], { tex: 'sand' }); }
  b.at();
}

export function obelisk(b, rng, x, y, z, H) {
  const sq = (rt, rb, h) => new THREE.CylinderGeometry(rt * Math.SQRT2, rb * Math.SQRT2, h, 4, 1).rotateY(Math.PI / 4).toNonIndexed(), flat = (g) => { g.computeVertexNormals(); return g; };
  b.at(x, y, z, Math.atan2(-x, -z));
  b.add(G.box, '#b8824f', { p: [0, 0.4, 0], s: [4.6, 1.4, 4.6], tex: 'blocks' }).add(G.box, '#c98f58', { p: [0, 1.5, 0], s: [3.5, 0.9, 3.5], tex: 'stone' });
  b.add(flat(sq(0.85, 1.25, H)), '#d9a86c', { p: [0, 1.9 + H / 2, 0], tex: 'stone' }).add(flat(sq(0.01, 0.87, 1.7)), '#f0c95a', { p: [0, 2.75 + H, 0], tex: 'plain' });
  // glifos inventados: formas geométricas entalhadas
  for (let q = 0; q < 4; q++) for (let i = 0; i < Math.floor(H / 1.35); i++) {
    const c = Math.cos(q * Math.PI / 2), s = Math.sin(q * Math.PI / 2), t = (i * 1.35 + 0.9) / H, rr = 1.25 - 0.4 * t + 0.03, yy = 1.9 + i * 1.35 + 0.9, put = (g, u, v, sz, rz = 0) => b.add(g, (i + q) % 3 ? '#8f5a38' : '#4fb8a8', { p: [c * u + s * rr, yy + v, -s * u + c * rr], r: aimed(0, q * Math.PI / 2, rz), s: sz, sharp: true, tex: 'plain' });
    const k = Math.floor(rng() * 4);
    if (k === 0) { put(G.box, 0, 0, [0.62, 0.62, 0.06], Math.PI / 4); } else if (k === 1) { for (const v of [-0.25, 0, 0.25]) put(G.box, 0, v, [0.9 - Math.abs(v), 0.1, 0.06]); } else if (k === 2) { b.add(new THREE.TorusGeometry(0.32, 0.07, 6, 20), '#8f5a38', { p: [s * rr, yy, c * rr], r: [0, q * Math.PI / 2, 0], tex: 'plain' }); put(G.box, 0, 0, [0.16, 0.16, 0.08]); } else { put(G.box, -0.24, 0, [0.14, 0.75, 0.06], 0.4); put(G.box, 0.24, 0, [0.14, 0.75, 0.06], -0.4); }
  }
  b.at();
}

// Fachada de templo, virada para +z local.
export function temple(b, rng, x, y, z, ry) {
  b.at(x, y, z, ry);
  for (let i = 0; i < 9; i++) b.add(G.box, i % 2 ? '#c9945c' : '#d6a36a', { p: [0, -0.2 + i * 0.42, 13.6 - i * 0.85], s: [17 - i * 0.2, 0.5, 1.1], sharp: true, tex: 'stone' });
  b.add(G.box, '#b8824f', { p: [0, 0.6, -4], s: [54, 6, 20], sharp: true, tex: 'blocks' });
  const pyl = new THREE.CylinderGeometry(0.8 * Math.SQRT1_2, Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4).toNonIndexed(); pyl.computeVertexNormals();
  for (const e of [-1, 1]) {
    b.add(pyl, '#cf9a60', { p: [e * 17.5, 14, -4], s: [17, 21, 11], tex: 'blocks', shade: 0.3 });
    for (let i = 0; i < 3; i++) b.add(G.box, ['#b8824f', '#e0b57c', '#4fb8a8'][i], { p: [e * 17.5, 24.8 + i * 0.75, -4], s: [15 + i * 1.1 - (i === 2 ? 2 : 0), i === 2 ? 0.35 : 0.9, 10 + i - (i === 2 ? 2 : 0)], sharp: true, tex: 'stone' });
    for (let i = 0; i < 13; i++) b.add(G.cyl, i % 2 ? '#4fb8a8' : '#d08a4e', { p: [e * 17.5 - 6.5 + i * 1.08, 24.2, 0.85], s: [0.34, 1.3, 0.34], tex: 'plain' });
    // relevo: sol com raios
    b.add(G.cyl, '#e8bd7e', { p: [e * 17.5, 16, 0.95], r: [Math.PI / 2 - 0.05, 0, 0], s: [2.7, 0.5, 2.7], tex: 'stone' }).add(G.cyl, '#4fb8a8', { p: [e * 17.5, 16, 1.2], r: [Math.PI / 2 - 0.05, 0, 0], s: [1.7, 0.4, 1.7], tex: 'plain' }).add(G.ball, '#f0c95a', { p: [e * 17.5, 16, 1.4], s: [0.95, 0.95, 0.35], tex: 'plain' });
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; b.add(G.box, '#b87a48', { p: [e * 17.5 + Math.cos(a) * 3.7, 16 + Math.sin(a) * 3.7, 1 - Math.sin(a) * 0.35], r: [0, 0, a], s: [i % 2 ? 1.1 : 1.7, 0.3, 0.3], tex: 'stone' }); }
    b.add(G.cyl6, '#7a4c34', { p: [e * 9.7, 16, 2.6], s: [0.17, 27, 0.17], tex: 'wood' }).add(G.box, e > 0 ? '#c4503f' : '#3f9a8c', { p: [e * 9.7 + 1.5, 27.6, 2.6], r: [0, 0.2, 0.05], s: [2.9, 1.6, 0.07], sharp: true, tex: 'plain' });
  }
  // pórtico
  for (let i = -2; i <= 2; i++) if (i) column(b, rng, i * 3.6, 3.5, 3.6, 8.4, 0.85);
  b.add(G.box, '#c98f58', { p: [0, 15.2, 3], s: [19.5, 1.6, 4.4], tex: 'blocks' }).add(G.box, '#e0b57c', { p: [0, 16.5, 3], s: [21, 1, 5.2], tex: 'stone' });
  for (let i = 0; i < 19; i++) b.add(G.box, i % 2 ? '#4fb8a8' : '#b86a40', { p: [-9 + i, 15.2, 5.25], s: [0.6, 1, 0.16], sharp: true, tex: 'plain' });
  b.add(G.box, '#33201a', { p: [0, 7.8, 0.6], s: [5.4, 8.8, 0.6], sharp: true, tex: 'plain' }).add(G.box, '#e0b57c', { p: [0, 12.5, 0.9], s: [7.4, 1.1, 1], tex: 'stone' });
  for (const e of [-1, 1]) { b.add(G.box, '#e0b57c', { p: [e * 3.2, 7.8, 0.9], s: [1.1, 8.8, 1], tex: 'stone' }); b.add(lathe([[0.7, 0], [0.4, 0.4], [0.35, 1.4], [0.95, 2], [0.8, 2.15]]), '#8f5a38', { p: [e * 5.4, 3.6, 7], tex: 'stone' }).add(G.cone, '#ff9a3d', { p: [e * 5.4, 6.2, 7], s: [0.6, 1.4, 0.6], glow: true }).add(G.cone, '#fff0a8', { p: [e * 5.4, 6, 7.3], s: [0.3, 0.8, 0.3], glow: true }); }
  b.at();
}

// arcada em ruínas ao longo de x local
export function arcade(b, rng, x, y, z, ry, n = 7) {
  b.at(x, y, z, ry);
  for (let i = 0; i <= n; i++) {
    const px = (i - n / 2) * 8, cut = i === 2 || i === 5;
    b.add(G.box, '#c08a55', { p: [px, 3.4, 0], s: [2.5, 9, 3.4], tex: 'blocks', shade: 0.35 }).add(G.box, '#e0b57c', { p: [px, 8, 0], s: [3, 0.7, 3.9], tex: 'stone' });
    if (i === n || cut) { if (cut) for (let k = 0; k < 6; k++) boulder(b, rng, px + rng.range(1, 7), -0.3, rng.range(-3, 3), rng.range(0.6, 1.5), '#c08a55'); continue; }
    for (let k = 0; k < 11; k++) { const a = ((k + 0.5) / 11) * Math.PI; b.add(G.box, k === 5 ? '#e8bd7e' : k % 2 ? '#cf9a60' : '#c08a55', { p: [px + 4 - Math.cos(a) * 3.35, 8.2 + Math.sin(a) * 3.35, 0], r: [0, 0, Math.PI / 2 - a], s: [1, 1.35, 3.3], tex: 'stone' }); }
    if (i !== 3) for (let k = 0; k < 4; k++) b.add(G.box, k % 2 ? '#cf9a60' : '#c98f58', { p: [px + 1 + k * 2, 12.9, 0], s: [2.05, 1.4, 3.5], tex: 'blocks' });
  }
  b.at();
}
