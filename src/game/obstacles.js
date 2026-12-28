// Obstáculos das arenas: objetos quebráveis, explosivos e coberturas sólidas.
// Aqui ficam modelos, disposição, destroços e aparência; as regras de colisão
// e dano estão em battle-obstacles.js.
import * as THREE from 'three';
import { Batch, G, TAU, boulder, mix, seeded } from './arena-kit.js';
import { crate } from './arena-cosmos.js';

// r: raio de colisão · h: altura · hp: Infinity = sólido · boom: explode
const KINDS = {
  // ------------------------------------------------------------- estádio
  boneco: { r: 0.75, h: 2.5, hp: 20, debris: ['#e8b04a', '#8f4a3a', '#f4e6c4'], make(b) {
    b.add(G.cyl, '#4a4f78', { p: [0, 0.15, 0], s: [0.8, 0.3, 0.8] }).add(G.cyl, '#8f4a3a', { p: [0, 0.7, 0], s: [0.16, 1, 0.16] });
    b.add(G.cyl, '#e8b04a', { p: [0, 1.5, 0], s: [0.58, 1.3, 0.58] }).add(G.cyl, '#f4e6c4', { p: [0, 1.5, 0], s: [0.61, 0.34, 0.61] }).add(G.ball, '#e8b04a', { p: [0, 2.25, 0], s: [0.4, 0.34, 0.4] });
  } },
  caixaSom: { top: true, r: 1.05, h: 2.5, hp: 26, debris: ['#2c2f52', '#565c96', '#ffd45e'], make(b) {
    b.add(G.box, '#3a3f6e', { p: [0, 1.25, 0], s: [1.7, 2.5, 1.3] });
    for (const z of [0.67, -0.67]) for (const [y, q] of [[0.75, 0.55], [1.85, 0.36]]) b.add(G.cyl, '#1e2140', { p: [0, y, z], r: [Math.PI / 2, 0, 0], s: [q, 0.08, q] }).add(G.cyl, '#ffd45e', { p: [0, y, z * 1.06], r: [Math.PI / 2, 0, 0], s: [q * 0.42, 0.06, q * 0.42] });
  } },
  capsula: { top: true, r: 0.75, h: 1.9, hp: 12, boom: true, debris: ['#ff6b7d', '#ffd45e', '#c9d0ee'], make(b) {
    b.add(G.cyl, '#c9d0ee', { p: [0, 0.16, 0], s: [0.72, 0.32, 0.72] }).add(G.cyl, '#ff7a5c', { p: [0, 0.95, 0], s: [0.52, 1.3, 0.52], glow: true }).add(G.cyl, '#c9d0ee', { p: [0, 1.72, 0], s: [0.66, 0.3, 0.66] });
    for (let i = 0; i < 4; i++) b.add(G.box, '#6a74ae', { p: [Math.cos(i * TAU / 4) * 0.58, 0.95, Math.sin(i * TAU / 4) * 0.58], s: [0.14, 1.4, 0.14] });
  } },
  painel: { top: true, r: 1.35, h: 2.3, hp: Infinity, debris: ['#8f9ad0'], make(b) {
    b.add(G.cyl6, '#59639c', { p: [0, 1, 0], s: [1.3, 2, 1.3] }).add(G.cyl6, '#9fd0ff', { p: [0, 1.5, 0], s: [1.34, 0.18, 1.34], glow: true }).add(G.cyl6, '#7e89c4', { p: [0, 2.12, 0], s: [1.42, 0.3, 1.42] });
  } },
  // ---------------------------------------------------------------- nave
  conteiner: { top: true, tex: 'metal', r: 1.15, h: 2.3, hp: 22, debris: ['#e08a4a', '#dfe4f6', '#5f7fd0'], make(b) {
    crate(b, -0.62, 0, 0.1, 0.1, '#e08a4a', 1.2); crate(b, 0.66, 0, -0.1, -0.2, '#5f7fd0', 1.1); crate(b, 0, 1.22, 0, 0.5, '#8f9ac8', 1.05);
  } },
  robo: { tex: 'metal', r: 0.95, h: 2.4, hp: 16, debris: ['#eef0fa', '#ff9a6a', '#4d5887'], make(b) {
    for (const e of [-1, 1]) { b.add(G.box, '#4d5887', { p: [e * 0.62, 0.36, 0], s: [0.4, 0.62, 1.5] }); for (const z of [-0.45, 0, 0.45]) b.add(G.cyl, '#aab4da', { p: [e * 0.84, 0.34, z], r: [0, 0, Math.PI / 2], s: [0.19, 0.06, 0.19] }); b.add(G.ball, '#ff9a6a', { p: [e * 0.72, 1.5, 0], s: [0.26, 0.28, 0.28] }).add(G.cyl, '#aab4da', { p: [e * 0.8, 1.05, 0.24], r: [-0.6, 0, 0], s: [0.1, 0.8, 0.1] }).add(G.box, '#4d5887', { p: [e * 0.8, 0.72, 0.5], s: [0.3, 0.2, 0.36] }); }
    b.add(G.cyl, '#8f9ac8', { p: [0, 0.6, 0], s: [0.5, 0.34, 0.5] }).add(G.box, '#eef0fa', { p: [0, 1.25, 0], s: [1.15, 1.1, 0.95] }).add(G.box, '#262d4e', { p: [0, 1.32, 0.49], s: [0.62, 0.46, 0.05], sharp: true }).add(G.cyl, '#8f9ac8', { p: [0, 1.86, 0], s: [0.2, 0.16, 0.2] }).add(G.ball, '#eef0fa', { p: [0, 2.08, 0], s: [0.5, 0.36, 0.42] }).add(G.box, '#1c2444', { p: [0, 2.08, 0.32], s: [0.66, 0.2, 0.22] });
    for (const e of [-1, 1]) b.add(G.ball, '#7fffe0', { p: [e * 0.17, 2.08, 0.43], s: [0.08, 0.07, 0.03], glow: true }); for (let i = 0; i < 3; i++) b.add(G.box, ['#7fffc0', '#ffc46b', '#5fe0ff'][i], { p: [-0.18 + i * 0.18, 1.38, 0.53], s: [0.1, 0.1, 0.02], glow: true }); b.add(G.cyl6, '#aab4da', { p: [0.28, 2.5, 0], s: [0.025, 0.4, 0.025] }).add(G.ball, '#ff9a6a', { p: [0.28, 2.72, 0], s: 0.07, glow: true });
  } },
  plasma: { top: true, tex: 'metal', r: 0.85, h: 2.3, hp: 10, boom: true, debris: ['#5fe0ff', '#ffffff', '#ffc46b'], make(b) {
    b.add(G.cyl, '#c3cbe8', { p: [0, 0.2, 0], s: [0.85, 0.4, 0.85] }).add(G.cyl, '#5fe0ff', { p: [0, 1.15, 0], s: [0.5, 1.5, 0.5], glow: true }).add(G.cyl, '#c3cbe8', { p: [0, 2.05, 0], s: [0.78, 0.36, 0.78] }).add(G.cyl, '#ffc46b', { p: [0, 0.44, 0], s: [0.76, 0.08, 0.76], glow: true }).add(G.cyl, '#59648f', { p: [0, 2.3, 0], s: [0.3, 0.16, 0.3] });
    for (const y of [0.85, 1.45]) b.add(G.cyl, '#dfe4f6', { p: [0, y, 0], s: [0.58, 0.1, 0.58] }); for (let i = 0; i < 4; i++) b.add(G.box, '#59648f', { p: [Math.cos(i * TAU / 4) * 0.66, 1.15, Math.sin(i * TAU / 4) * 0.66], r: [0, -i * TAU / 4, 0], s: [0.14, 1.6, 0.2] });
  } },
  gerador: { top: true, tex: 'metal', r: 1.35, h: 3.2, hp: Infinity, debris: ['#aab4da'], make(b) {
    b.add(G.cyl6, '#4d5887', { p: [0, 0.3, 0], s: [1.35, 0.6, 1.35] }).add(G.cyl6, '#aab4da', { p: [0, 1.5, 0], s: [1.02, 2.2, 1.02] }).add(G.cyl6, '#5fe0ff', { p: [0, 0.72, 0], s: [1.12, 0.1, 1.12], glow: true }).add(G.cyl6, '#a78bff', { p: [0, 2.45, 0], s: [1.1, 0.12, 1.1], glow: true }).add(G.cyl6, '#dfe4f6', { p: [0, 2.72, 0], s: [1.28, 0.4, 1.28] }).add(G.cyl, '#59648f', { p: [0, 3.02, 0], s: [0.7, 0.24, 0.7] });
    for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + 0.39; b.add(G.box, '#dfe4f6', { p: [Math.cos(a) * 1.02, 1.55, Math.sin(a) * 1.02], r: [0, -a, 0], s: [0.4, 1.9, 0.42] }); const c = a + TAU / 8; b.add(G.box, '#262d4e', { p: [Math.cos(c) * 0.96, 1.6, Math.sin(c) * 0.96], r: [0, -c, 0], s: [0.1, 1.1, 0.5], sharp: true }); for (let k = 0; k < 4; k++) b.add(G.box, k % 2 ? '#5fe0ff' : '#ffc46b', { p: [Math.cos(c) * 1.02, 1.25 + k * 0.22, Math.sin(c) * 1.02], r: [0, -c, 0], s: [0.04, 0.08, 0.34], glow: true }); }
  } },
  // ------------------------------------------------------------ floresta
  toras: { top: true, tex: 'wood', r: 1.15, h: 1.8, hp: 22, debris: ['#8a5f42', '#d9ab74', '#6b4c3a'], make(b) {
    for (const [x, y] of [[-0.62, 0.5], [0.62, 0.5], [0, 1.4]]) { b.add(G.cyl, '#8a5f42', { p: [x, y, 0], r: [Math.PI / 2, 0, 0], s: [0.55, 1.9, 0.55] }); for (const z of [0.97, -0.97]) b.add(G.cyl, '#e0b57f', { p: [x, y, z], r: [Math.PI / 2, 0, 0], s: [0.42, 0.04, 0.42] }); }
  } },
  cogumelo: { top: true, r: 0.95, h: 2.5, hp: 16, debris: ['#e5677a', '#f3ead0', '#ffffff'], make(b) {
    b.add(G.taper, '#f3ead0', { p: [0, 0.8, 0], s: [0.5, 1.7, 0.5] }).add(G.ball, '#e5677a', { p: [0, 1.8, 0], s: [1.35, 0.75, 1.35], shade: 0.4 });
    for (let i = 0; i < 6; i++) b.add(G.ball, '#fff3dc', { p: [Math.cos(i * 1.05) * 0.95, 2.18, Math.sin(i * 1.05) * 0.95], s: [0.2, 0.1, 0.2] });
  } },
  colmeia: { r: 0.8, h: 2.1, hp: 10, boom: true, debris: ['#ffc94d', '#e08a2e', '#fff0a8'], make(b) {
    b.add(G.cyl, '#6b4c3a', { p: [0, 0.3, 0], s: [0.62, 0.6, 0.62] });
    for (let i = 0; i < 5; i++) b.add(G.cyl, i % 2 ? '#e8a03a' : '#ffc94d', { p: [0, 0.75 + i * 0.3, 0], s: [[0.52, 0.72, 0.76, 0.6, 0.34][i], 0.32, [0.52, 0.72, 0.76, 0.6, 0.34][i]] });
    b.add(G.ball, '#fff0a8', { p: [0, 1.25, 0.7], s: 0.2, glow: true }).add(G.ball, '#fff0a8', { p: [0, 1.25, -0.7], s: 0.2, glow: true });
  } },
  rochaMusgo: { top: true, r: 1.45, h: 2.3, hp: Infinity, debris: ['#8b9180'], make(b, rng) {
    boulder(b, rng, 0, 0, 0, 1.75, '#8b9180'); b.add(G.ball, '#6fa84e', { p: [0.1, 1.75, 0], s: [1.15, 0.4, 1.05] });
  } },
  // -------------------------------------------------------------- cidade
  vendedora: { top: true, r: 0.95, h: 2.5, hp: 26, debris: ['#4be1ff', '#f4f1ff', '#ff5fb7'], make(b) {
    b.add(G.box, '#e9508f', { p: [0, 1.25, 0], s: [1.5, 2.5, 1.1] });
    for (const z of [0.57, -0.57]) { b.add(G.box, '#bff4ff', { p: [-0.18, 1.55, z], s: [0.95, 1.35, 0.06], glow: true }).add(G.box, '#2a2348', { p: [-0.05, 0.45, z], s: [1, 0.34, 0.08] }); for (let i = 0; i < 9; i++) b.add(G.cyl6, ['#ff9f5c', '#7a5cff', '#3fae7a'][i % 3], { p: [-0.48 + (i % 3) * 0.3, 1.1 + (i / 3 | 0) * 0.42, z * 1.08], s: [0.09, 0.28, 0.09] }); }
  } },
  caixas: { top: true, tex: 'wood', r: 1.1, h: 2, hp: 18, debris: ['#c98f58', '#e8bd84', '#8f6340'], make(b) {
    for (const [x, y, z, q, ry] of [[-0.5, 0.5, 0.1, 1, 0.1], [0.58, 0.45, -0.1, 0.9, -0.3], [0, 1.45, 0, 0.9, 0.5]]) { b.add(G.box, '#c98f58', { p: [x, y, z], r: [0, ry, 0], s: q }); b.add(G.box, '#8f6340', { p: [x, y, z], r: [0, ry, 0], s: [q * 1.03, q * 0.13, q * 1.03] }); }
  } },
  botijao: { r: 0.7, h: 1.8, hp: 10, boom: true, debris: ['#ff8a3d', '#ffe066', '#5a5480'], make(b) {
    b.add(G.cyl, '#ff8a3d', { p: [0, 0.8, 0], s: [0.55, 1.3, 0.55] }).add(G.ball, '#ff8a3d', { p: [0, 1.42, 0], s: [0.55, 0.28, 0.55] }).add(G.cyl, '#5a5480', { p: [0, 1.72, 0], s: [0.2, 0.26, 0.2] }).add(G.cyl, '#ffe066', { p: [0, 0.85, 0], s: [0.57, 0.22, 0.57], glow: true });
  } },
  jardineira: { top: true, tex: 'plaster', r: 1.35, h: 2, hp: Infinity, debris: ['#c0b094'], make(b) {
    b.add(G.box, '#c0b094', { p: [0, 0.6, 0], s: [2.1, 1.2, 2.1] }).add(G.box, '#4be1ff', { p: [0, 1.12, 0], s: [2.14, 0.1, 2.14], glow: true });
    for (const [x, z] of [[-0.5, -0.5], [0.5, -0.4], [-0.45, 0.5], [0.5, 0.5], [0, 0]]) b.add(G.ball, mix('#3f8a48', '#86bf58', x + 0.5), { p: [x, 1.5, z], s: [0.62, 0.5, 0.62], tex: 'leafy' });
  } },
  // ------------------------------------------------------------- deserto
  jarros: { tex: 'stone', r: 1, h: 1.7, hp: 12, debris: ['#c9693f', '#e39a62', '#5fc0b0'], make(b) {
    for (const [x, z, q] of [[-0.5, 0.2, 1], [0.5, 0.35, 0.72], [0.1, -0.55, 0.85]]) b.add(G.ball, '#c9693f', { p: [x, q * 0.62, z], s: [q * 0.52, q * 0.68, q * 0.52] }).add(G.cyl, '#5fc0b0', { p: [x, q * 0.78, z], s: [q * 0.515, q * 0.14, q * 0.515] }).add(G.cyl, '#e39a62', { p: [x, q * 1.4, z], s: [q * 0.3, q * 0.28, q * 0.3] });
  } },
  coluna: { top: true, tex: 'stone', r: 0.95, h: 3.4, hp: 28, debris: ['#d9a86c', '#cd9a5f', '#b8824f'], make(b) {
    b.add(G.box, '#b8824f', { p: [0, 0.2, 0], s: [1.8, 0.4, 1.8] }); for (let i = 0; i < 3; i++) b.add(G.cyl, i % 2 ? '#cd9a5f' : '#d9a86c', { p: [i * 0.05, 0.85 + i * 0.95, 0], r: [0, i, 0], s: [0.72, 0.93, 0.72] });
  } },
  braseiro: { tex: 'stone', r: 0.85, h: 1.9, hp: 12, boom: true, debris: ['#ff8a3d', '#6b4630', '#ffe08a'], make(b) {
    b.add(G.taper, '#6b4630', { p: [0, 0.5, 0], s: [0.62, 1, 0.62] }).add(G.cyl, '#8f5f3c', { p: [0, 1.15, 0], s: [0.82, 0.36, 0.82] }).add(G.cone, '#ff9a3d', { p: [0, 1.65, 0], s: [0.55, 0.9, 0.55], glow: true }).add(G.cone, '#fff0a8', { p: [0.1, 1.6, 0.35], s: [0.28, 0.62, 0.28], glow: true });
  } },
  blocoTalhado: { top: true, tex: 'stone', r: 1.4, h: 2.2, hp: Infinity, debris: ['#c08a55'], make(b) {
    b.add(G.box, '#c08a55', { p: [0, 1, 0], r: [0.05, 0.4, 0.06], s: [2.2, 2.2, 2], shade: 0.4 }).add(G.box, '#a87545', { p: [0, 1.35, 0], r: [0.05, 0.4, 0.06], s: [2.26, 0.3, 2.06] });
  } },
  // ---------------------------------------------------------------- neve
  bonecoNeve: { tex: 'snow', r: 0.95, h: 2.6, hp: 14, debris: ['#ffffff', '#dcecff', '#ff9a4d'], make(b) {
    for (const [y, q] of [[0.7, 0.9], [1.65, 0.62], [2.35, 0.42]]) b.add(G.ball, '#f6faff', { p: [0, y, 0], s: q, shade: 0.18 });
    b.add(G.cyl, '#3f9c8f', { p: [0, 2.02, 0], s: [0.5, 0.17, 0.5] }).add(G.cone, '#ff9a4d', { p: [0, 2.35, 0.55], r: [Math.PI / 2, 0, 0], s: [0.09, 0.4, 0.09] });
    for (const e of [-1, 1]) b.add(G.ball, '#1b1526', { p: [e * 0.15, 2.48, 0.37], s: 0.055 }).add(G.cyl6, '#6b4c3a', { p: [e * 0.9, 1.85, 0], r: [0, 0, e * -1], s: [0.05, 0.9, 0.05] });
  } },
  blocoGelo: { top: true, tex: 'ice', r: 1.05, h: 2, hp: 22, debris: ['#a9defa', '#e6f8ff', '#7fc4ee'], make(b) {
    b.add(G.box, '#a9defa', { p: [0, 0.65, 0], r: [0, 0.2, 0], s: [1.7, 1.3, 1.5] }).add(G.box, '#cfeefd', { p: [0.1, 1.6, 0], r: [0, -0.3, 0], s: [1, 0.8, 1] });
  } },
  estufa: { r: 0.8, h: 2.4, hp: 14, boom: true, debris: ['#ff8a3d', '#4a4a66', '#ffd27a'], make(b) {
    b.add(G.cyl, '#4a4a66', { p: [0, 0.8, 0], s: [0.7, 1.4, 0.7] }).add(G.cyl, '#33334d', { p: [0, 1.95, 0], s: [0.17, 0.95, 0.17] }).add(G.cone, '#33334d', { p: [0, 2.5, 0], s: [0.34, 0.24, 0.34] }).add(G.cyl, '#ff9a3d', { p: [0, 0.8, 0], s: [0.715, 0.42, 0.715], glow: true });
  } },
  rochaNeve: { top: true, r: 1.45, h: 2.4, hp: Infinity, debris: ['#7f95b8'], make(b, rng) {
    boulder(b, rng, 0, 0, 0, 1.75, '#7f95b8'); b.add(G.ball, '#ffffff', { p: [0, 1.8, 0], s: [1.2, 0.42, 1.1], shade: 0.1 });
  } },
  // ------------------------------------------------------------- caverna
  drusa: { r: 1.05, h: 2.3, hp: 20, debris: ['#5cf2dc', '#9a8bff', '#ffffff'], make(b) {
    boulder(b, seeded(4), 0, -0.2, 0, 0.9, '#85788a'); for (let i = 0; i < 5; i++) b.add(G.crystal, i % 2 ? '#9a8bff' : '#5cf2dc', { p: [Math.cos(i * 1.26) * 0.42, 0.35, Math.sin(i * 1.26) * 0.42], r: [Math.sin(i * 1.26) * 0.4, i, -Math.cos(i * 1.26) * 0.4], s: [0.27, i ? 0.62 : 0.95, 0.27], shade: 0.45 });
  } },
  vagonete: { top: true, tex: 'wood', r: 1.2, h: 1.9, hp: 26, debris: ['#8a6248', '#b9b4cc', '#ffd27a'], make(b) {
    b.add(G.box, '#8d7462', { p: [0, 0.95, 0], s: [2, 1.1, 1.4] }).add(G.box, '#b9b4cc', { p: [0, 1.5, 0], s: [2.15, 0.16, 1.55] });
    for (const x of [-0.6, 0.6]) for (const z of [-0.75, 0.75]) b.add(G.cyl, '#3d3258', { p: [x, 0.33, z], r: [Math.PI / 2, 0, 0], s: [0.33, 0.16, 0.33] });
    for (let i = 0; i < 5; i++) b.add(G.rock, i % 2 ? '#ffd27a' : '#8f7bb8', { p: [-0.7 + i * 0.35, 1.65, (i % 2 - 0.5) * 0.5], s: 0.33 });
  } },
  barril: { top: true, tex: 'wood', r: 0.8, h: 1.7, hp: 10, boom: true, debris: ['#ff7ed0', '#8a6248', '#ffd27a'], make(b) {
    b.add(G.cyl, '#9c6a4a', { p: [0, 0.8, 0], s: [0.66, 1.6, 0.66] }); for (const y of [0.35, 1.25]) b.add(G.cyl, '#b9b4cc', { p: [0, y, 0], s: [0.7, 0.14, 0.7] }); b.add(G.cyl, '#ff7ed0', { p: [0, 0.8, 0], s: [0.675, 0.3, 0.675], glow: true });
  } },
  estalagmite: { tex: 'rock', r: 1.3, h: 4.2, hp: Infinity, debris: ['#94868f'], make(b) {
    b.add(G.cone, '#94868f', { p: [0, 2.1, 0], s: [1.35, 4.4, 1.35], shade: 0.4 }).add(G.cone, '#a2939a', { p: [1, 0.9, 0.3], s: [0.6, 1.9, 0.6] }).add(G.cone, '#a2939a', { p: [-0.8, 0.7, -0.7], s: [0.55, 1.5, 0.55] });
  } },
  // --------------------------------------------------------------- praia
  castelo: { tex: 'sand', r: 1.2, h: 2, hp: 12, debris: ['#e3c384', '#f8e6b4', '#ff6f91'], make(b) {
    b.add(G.box, '#e3c384', { p: [0, 0.45, 0], s: [1.7, 0.9, 1.7] }); for (const x of [-0.8, 0.8]) for (const z of [-0.8, 0.8]) b.add(G.cyl, '#ecd29a', { p: [x, 0.65, z], s: [0.36, 1.3, 0.36] }).add(G.cone, '#d9b36f', { p: [x, 1.52, z], s: [0.42, 0.5, 0.42] });
    b.add(G.cyl, '#ecd29a', { p: [0, 1.1, 0], s: [0.45, 0.9, 0.45] }).add(G.box, '#ff6f91', { p: [0.25, 1.95, 0], s: [0.5, 0.3, 0.05] });
  } },
  guardaSol: { r: 0.8, h: 2.9, hp: 14, debris: ['#ff8a5c', '#ffffff', '#58b9c9'], make(b) {
    b.add(G.cyl6, '#fdf6ea', { p: [0, 1.4, 0], s: [0.08, 2.8, 0.08] }).add(G.cone, '#ff8a5c', { p: [0, 2.65, 0], s: [1.6, 0.7, 1.6] }).add(G.cone, '#ffffff', { p: [0, 2.86, 0], s: [0.85, 0.42, 0.85] }).add(G.box, '#58b9c9', { p: [0, 0.35, 0.1], s: [1, 0.7, 0.8] }).add(G.box, '#ffffff', { p: [0, 0.75, 0.1], s: [1.06, 0.16, 0.86] });
  } },
  barrilMar: { top: true, tex: 'wood', r: 0.75, h: 1.6, hp: 10, boom: true, debris: ['#e85460', '#fdf6ea', '#ffd45e'], make(b) {
    b.add(G.cyl, '#e85460', { p: [0, 0.75, 0], s: [0.64, 1.5, 0.64] }).add(G.cyl, '#fdf6ea', { p: [0, 0.75, 0], s: [0.66, 0.42, 0.66] }).add(G.ball, '#ffe08a', { p: [0, 1.55, 0], s: 0.24, glow: true });
  } },
  rochaMar: { top: true, r: 1.45, h: 2.3, hp: Infinity, debris: ['#bd9270'], make(b, rng) {
    boulder(b, rng, 0, 0, 0, 1.75, '#bd9270'); boulder(b, rng, 1.1, -0.1, 0.6, 0.7, '#a87f60');
  } },
};

// ordem: [sólido, explosivo, quebrável A, quebrável B]
const SETS = {
  estadio: ['painel', 'capsula', 'boneco', 'caixaSom'], nave: ['gerador', 'plasma', 'conteiner', 'robo'],
  floresta: ['rochaMusgo', 'colmeia', 'toras', 'cogumelo'], cidade: ['jardineira', 'botijao', 'caixas', 'vendedora'],
  deserto: ['blocoTalhado', 'braseiro', 'jarros', 'coluna'], neve: ['rochaNeve', 'estufa', 'bonecoNeve', 'blocoGelo'],
  caverna: ['estalagmite', 'barril', 'drusa', 'vagonete'], praia: ['rochaMar', 'barrilMar', 'castelo', 'guardaSol'],
};
// Metade da quadra; a outra é o espelho pelo centro, para ninguém levar vantagem.
// Distantes dos pontos de partida (0, ±9) e do corredor entre eles.
const LAYOUTS = [
  [[9.5, 2, 0], [6.5, 8.5, 1], [-5.6, 4.6, 2], [-11.5, 7, 3], [5.6, 14.5, 2], [15.5, -2.5, 3]],
  [[-8.8, 3.4, 0], [-13.5, -3, 1], [5.8, 4.8, 2], [11.5, 7.5, 3], [-6.2, 11.5, 2], [6, 14.8, 3]],
  [[8, 6, 0], [12.8, 0.8, 1], [-5.8, 5.2, 3], [-12, 4.4, 2], [-5.8, 13.5, 2], [11, 13, 3]],
];

// Superfície onde dá para ficar em pé: alturas medidas no próprio modelo, numa
// grade em volta do centro (0 = sem nada embaixo).
const GRID = 11;
const caster = new THREE.Raycaster();
function measureTop(group, r) {
  const size = r + 0.35, map = new Float32Array(GRID * GRID), from = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0);
  group.updateMatrixWorld(true);
  for (let i = 0; i < GRID; i++) for (let j = 0; j < GRID; j++) {
    from.set(((i / (GRID - 1)) * 2 - 1) * size, 8, ((j / (GRID - 1)) * 2 - 1) * size);
    if (Math.hypot(from.x, from.z) > size) continue;
    caster.set(from, down);
    map[i * GRID + j] = caster.intersectObject(group, true)[0]?.point.y || 0;
  }
  return { size, map };
}

const MAX_DEBRIS = 260;
const chipGeometry = new THREE.IcosahedronGeometry(1, 1);

export function createObstacles(scene) {
  const root = new THREE.Group();
  root.name = 'obstaculos';
  scene.add(root);
  let list = [];
  const ready = new Map(); // objetos já montados, por arena

  // destroços: uma única malha instanciada com física simples
  const chips = new THREE.InstancedMesh(chipGeometry, new THREE.MeshLambertMaterial(), MAX_DEBRIS);
  chips.frustumCulled = false;
  chips.castShadow = true;
  const bits = Array.from({ length: MAX_DEBRIS }, () => ({ life: 0, size: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Vector3(), w: new THREE.Vector3() }));
  const o = new THREE.Object3D(), color = new THREE.Color();
  o.scale.setScalar(0); o.updateMatrix();
  for (let i = 0; i < MAX_DEBRIS; i++) { chips.setMatrixAt(i, o.matrix); chips.setColorAt(i, color.set('#ffffff')); }
  scene.add(chips);
  let next = 0, liveBits = false;

  function setArena(id) {
    prepare(id);
    for (const [key, r] of ready) { r.root.visible = key === id; if (key === id) root.add(r.root); else r.root.removeFromParent(); }
    list = ready.get(id)?.list || [];
  }

  function prepare(id) {
    const set = SETS[id];
    if (!set || ready.has(id)) return;
    const own = new THREE.Group(), list = [];
    own.visible = false;
    root.add(own);
    ready.set(id, { root: own, list });
    const n = Object.keys(SETS).indexOf(id), rng = seeded(700 + n);
    for (const [x, z, slot] of LAYOUTS[n % LAYOUTS.length]) for (const side of [1, -1]) {
      const def = KINDS[set[slot]], group = new THREE.Group(), b = new Batch(def.tex);
      def.make(b, rng);
      b.build(group);
      for (const m of group.children) m.material.transparent = true; // já pronto para esmaecer
      const top = def.top ? measureTop(group, def.r) : null;
      group.position.set(x * side, 0, z * side);
      group.rotation.y = rng() * TAU;
      own.add(group);
      list.push({ def, group, x: x * side, z: z * side, r: def.r, h: def.h, top, yaw: group.rotation.y, hp: def.hp, solid: def.hp === Infinity, broken: false, shake: 0, grow: 1, respawn: 0, alpha: 1 });
    }
  }

  return {
    get list() { return list; },
    setArena,
    prepare,
    // altura do topo do objeto neste ponto da quadra
    heightAt(p, x, z) {
      if (!p.top) return 0;
      const { size, map } = p.top, c = Math.cos(p.yaw), s = Math.sin(p.yaw), dx = x - p.x, dz = z - p.z;
      const i = Math.round(((c * dx - s * dz) / size + 1) * 0.5 * (GRID - 1)), j = Math.round(((s * dx + c * dz) / size + 1) * 0.5 * (GRID - 1));
      return i < 0 || j < 0 || i >= GRID || j >= GRID ? 0 : map[i * GRID + j];
    },
    set visible(v) { root.visible = v; },
    reset() {
      for (const p of list) { p.hp = p.def.hp; p.broken = false; p.grow = 1; p.shake = 0; p.group.visible = true; }
      for (const b of bits) b.life = 0;
      liveBits = true;
    },
    restore(p) { p.hp = p.def.hp; p.broken = false; p.grow = 0; p.shake = 0; p.group.visible = true; },
    // dir: direção do golpe, para os pedaços voarem no sentido certo
    debris(p, dir, count = 20, power = 1) {
      liveBits = true;
      for (let i = 0; i < count; i++) {
        const b = bits[next], a = Math.random() * TAU, q = Math.random() * p.r;
        b.p.set(p.x + Math.cos(a) * q, 0.3 + Math.random() * p.h * 0.85, p.z + Math.sin(a) * q);
        b.v.set(Math.cos(a) * 3 + (dir?.x || 0) * 6, 2.5 + Math.random() * 5.5, Math.sin(a) * 3 + (dir?.z || 0) * 6).multiplyScalar(power * (0.6 + Math.random() * 0.7));
        b.w.set(Math.random() * 14 - 7, Math.random() * 14 - 7, Math.random() * 14 - 7);
        b.size = 0.1 + Math.random() * 0.24;
        b.life = 1.6 + Math.random() * 1.2;
        chips.setColorAt(next, color.set(p.def.debris[i % p.def.debris.length]));
        next = (next + 1) % MAX_DEBRIS;
      }
      chips.instanceColor.needsUpdate = true;
    },
    update(time, dt, camera, focus) {
      for (const p of list) {
        if (p.broken) continue;
        p.shake = Math.max(0, p.shake - dt * 3.2);
        p.grow = Math.min(1, p.grow + dt * 2.4);
        const g = p.group, wob = Math.sin(time * 58) * p.shake * 0.09, e = 1 - (1 - p.grow) ** 3;
        g.position.set(p.x + wob, 0, p.z + wob * 0.6);
        // danificado: inclina de leve
        g.rotation.z = p.solid ? 0 : (1 - p.hp / p.def.hp) * 0.13;
        g.scale.set(1, Math.max(0.01, e), 1);

        // transparente quando fica entre a câmera e o jogador
        let hide = false;
        if (camera && focus) {
          const cx = camera.position.x, cz = camera.position.z;
          for (const who of focus) {
          const dx = who.x - cx, dz = who.z - cz;
          const t = ((p.x - cx) * dx + (p.z - cz) * dz) / (dx * dx + dz * dz || 1);
          hide ||= t > -0.15 && t < 0.92 && Math.hypot(cx + dx * t - p.x, cz + dz * t - p.z) < p.r + 0.7;
          }
        }
        p.alpha += ((hide ? 0.22 : 1) - p.alpha) * (1 - Math.exp(-12 * dt));
        const see = p.alpha < 0.97;
        for (const m of g.children) {
          m.material.opacity = see ? p.alpha : 1;
        }
      }
      if (!liveBits) return;
      liveBits = false;
      bits.forEach((b, i) => {
        if (b.life > 0) {
          liveBits = true;
          b.life -= dt;
          b.v.y -= 24 * dt;
          b.p.addScaledVector(b.v, dt);
          if (b.p.y < b.size * 0.6) { b.p.y = b.size * 0.6; b.v.y = b.v.y < -2 ? -b.v.y * 0.38 : 0; b.v.x *= 0.72; b.v.z *= 0.72; b.w.multiplyScalar(0.7); }
          b.r.addScaledVector(b.w, dt);
          o.position.copy(b.p);
          o.rotation.set(b.r.x, b.r.y, b.r.z);
          o.scale.setScalar(b.size * Math.min(1, Math.max(0, b.life) * 2.5));
        } else o.scale.setScalar(0);
        o.updateMatrix();
        chips.setMatrixAt(i, o.matrix);
      });
      chips.instanceMatrix.needsUpdate = true;
    },
  };
}
