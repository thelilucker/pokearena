// Pulo duplo de cada Pokémon. `keys` é a trilha do corpo (choreo.js) e a última pose
// segue até o pouso; `fx` são os efeitos com hora marcada. A altura e a duração do pulo
// são as mesmas para todos: só muda o jeito de subir.
import { K } from './fx-sprites.js';

const PI = Math.PI, TAU = PI * 2;
const at = (a, y = 0, f = 0) => ({ x: a.pos.x + Math.sin(a.yaw) * f * a.size, y: a.pos.y + a.headY * y, z: a.pos.z + Math.cos(a.yaw) * f * a.size });

// lufada: anel e riscos para baixo, a partir dos pés
const gust = (b, a, color, { r = 1.6, n = 8, y = 0, shape = 'spark', c2 = '#ffffff' } = {}) => {
  const p = at(a, y);
  b.effects.ring({ ...p, y: Math.max(0.05, p.y) }, { color, startRadius: 0.25 * a.size, endRadius: r * a.size, life: 0.34, y: 0 });
  b.effects.spawnParticles(p, { count: n, colors: [color, c2], speed: [2.5 * a.size + 1, 6 * a.size + 1], direction: { x: 0, y: -1, z: 0 }, spread: 0.75, size: [0.05, 0.12], life: [0.2, 0.42], radius: 0.4 * a.size, shape });
};
const puff = (b, a, ca, cb, n = 7, y = 0.1, s = 0.5) => {
  const p = at(a, y);
  for (let i = 0; i < n; i++) { const g = (i / n) * TAU; b.effects.fx.add({ kind: K.PUFF, x: p.x, y: p.y, z: p.z, vx: Math.cos(g) * 2.6 * a.size, vy: -0.9 * a.size, vz: Math.sin(g) * 2.6 * a.size, size: s * 0.6 * a.size, end: s * 1.3 * a.size, life: 0.42, drag: 3.5, rot: g, spin: 1.5, a: ca, b: cb }); }
};
const swirl = (b, a, color, { y = 0.5, r = 1.1, sweep = 5.2, life = 0.36, tilt = 0 } = {}) => b.effects.slash({ x: a.pos.x, y: a.pos.y, z: a.pos.z }, a.yaw, { color, radius: r * a.size, arc: 2.6, sweep, life, y: a.headY * y, tilt });
const leaves = (b, a, ca, cb, n, y, kind = K.LEAF) => {
  const p = at(a, y);
  for (let i = 0; i < n; i++) { const g = (i / n) * TAU + Math.random() * 0.4, v = (2 + Math.random() * 2) * a.size; b.effects.fx.add({ kind, x: p.x, y: p.y, z: p.z, vx: Math.cos(g) * v, vy: (Math.random() - 0.3) * 2, vz: Math.sin(g) * v, size: 0.13 * a.size + 0.03, life: 0.55, drag: 2.4, gravity: 2, rot: g, spin: 6, a: ca, b: cb }); }
};

const CURL = { A: [-0.95, 0, -0.15], F: [-1.2, 0, 0], T: [-1.15, 0, 0], K: 1.35, S: [0.45, 0, 0], H: [0.30, 0, 0], B: [0.15, 0] };
const LOAD = { A: [0.35, 0, 0.45], F: [-0.6, 0, 0], T: [-0.85, 0, 0.05], K: 1.25, S: [0.28, 0, 0], H: [0.05, 0, 0] };
const LAND = { A: [-0.45, 0, 0.75], F: [-0.35, 0, 0], T: [-0.35, 0, 0.05], K: 0.45, S: [0.10, 0, 0], H: [0.05, 0, 0] };
const QCURL = { A: [-0.55, 0, 0.1], F: [1.35, 0, 0], T: [-0.55, 0, 0.1], K: 1.35, S: [0.25, 0, 0], H: [0.2, 0, 0] };
const QLAND = { A: [-0.45, 0, 0.08], F: [0.35, 0, 0], T: [-0.25, 0, 0.06], K: 0.45, S: [0.06, 0, 0], H: [0.05, 0, 0] };

const AIR = {
  // bola elétrica: enrola, gira para a frente e solta uma descarga no chão
  pikachu: { dur: 0.58, keys: [[0, LOAD], [0.10, { ...CURL, Q: [0.5, 0, 0] }], [0.40, { ...CURL, Q: [TAU, 0, 0] }, 'lin'], [0.56, { ...LAND, A: [-0.3, 0, 1.1], S: [-0.14, 0, 0], B: [-0.3, 0], Q: [TAU, 0, 0] }], [0.75, { ...LAND, Q: [TAU, 0, 0] }]],
    fx: [[0, (b, a) => { b.effects.lightning(at(a, 0.4), { x: a.pos.x, y: 0.05, z: a.pos.z }, { color: '#ffb300', coreColor: '#fff27a', radius: 0.10 + 0.05 * a.size, life: 0.22 }); gust(b, a, '#ffd21c'); }],
      ...[0.12, 0.22, 0.32].map((t) => [t, (b, a) => b.effects.crackle(at(a, 0.5), { radius: a.mid * 1.2, life: 0.1, count: 3 })])] },
  // foguete: aponta a cauda para baixo e sobe rodopiando na labareda
  charmander: { dur: 0.6, keys: [[0, { ...LOAD, B: [-0.35, 0] }], [0.12, { A: [0.55, 0, 0.35], F: [-0.2, 0, 0], T: [0.35, 0, 0], K: 0.5, S: [-0.20, 0, 0], H: [-0.25, 0, 0], B: [-0.42, 0], J: 0.3, Q: [-0.25, 0.6, 0] }], [0.44, { A: [0.30, 0, 0.9], F: [-0.2, 0, 0], T: [0.25, 0, 0.1], K: 0.6, S: [-0.16, 0, 0], H: [-0.2, 0, 0], B: [-0.36, 0], J: 0.35, Q: [-0.12, TAU, 0] }, 'lin'], [0.68, { ...LAND, Q: [0, TAU, 0] }]],
    fx: [[0, (b, a) => { gust(b, a, '#ff5a14', { shape: 'ember', n: 12, c2: '#ffd23f' }); puff(b, a, '#ffd23f', '#ff4a12', 6); }], ...[0.08, 0.16, 0.24, 0.32].map((t) => [t, (b, a) => b.effects.spawnParticles(at(a, 0.15, -0.3), { count: 5, colors: ['#ffd23f', '#ff5a14'], shape: 'ember', speed: [2, 4], direction: { x: 0, y: -1, z: 0 }, spread: 0.4, size: [0.08, 0.16], life: [0.2, 0.35] })])] },
  // recolhe para dentro do casco e gira como pião, jorrando água em espiral
  squirtle: { dur: 0.62, keys: [[0, LOAD], [0.12, { C: 1, Q: [0.25, 1.2, 0] }], [0.44, { C: 1, Q: [0.25, TAU * 2.6, 0] }, 'lin'], [0.60, { ...LAND, A: [-0.5, 0, 1.0], Q: [0, TAU * 3, 0] }, 'out'], [0.75, { ...LAND, Q: [0, TAU * 3, 0] }]],
    fx: [[0.02, (b, a) => gust(b, a, '#38a8ff', { shape: 'orb', n: 12, c2: '#bdf0ff' })], ...[0.10, 0.22, 0.34].map((t, i) => [t, (b, a) => { swirl(b, a, '#54c2ff', { y: 0.35 + i * 0.1, r: 1.15, tilt: i % 2 ? 0.08 : -0.08 }); b.effects.spawnParticles(at(a, 0.4), { count: 6, colors: ['#bdf0ff', '#1f86ff'], shape: 'orb', speed: [3, 5], size: [0.06, 0.12], life: [0.25, 0.4], gravity: 7 }); }])] },
  // apoia dois cipós no chão e se arremessa para cima
  bulbasaur: { dur: 0.62, keys: [[0, { ...QCURL, O: [0, -0.05, 0] }], [0.14, { A: [0.25, 0, 0.35], F: [0.1, 0, 0], T: [0.45, 0, 0.3], K: 0.15, S: [-0.08, 0, 0], H: [-0.25, 0, 0], J: 0.3, Q: [-0.22, 0, 0] }], [0.40, { A: [-0.35, 0, 0.45], F: [0.35, 0, 0], T: [0.2, 0, 0.35], K: 0.4, H: [-0.1, 0, 0], J: 0.2, Q: [0.05, 0, 0] }], [0.7, QLAND]],
    fx: [[0, (b, a) => { for (const s of [-1, 1]) { const c = Math.cos(a.yaw) * s * a.size, d = -Math.sin(a.yaw) * s * a.size; b.effects.lightning({ x: a.pos.x + c * 0.25, y: a.pos.y + a.mid, z: a.pos.z + d * 0.25 }, { x: a.pos.x + c * 1.3, y: 0.05, z: a.pos.z + d * 1.3 }, { color: '#2f9e45', coreColor: '#9be35a', whip: true, radius: 0.09, life: 0.42, jitter: 0.5 }); b.effects.ring({ x: a.pos.x + c * 1.3, y: 0, z: a.pos.z + d * 1.3 }, { color: '#86ff70', startRadius: 0.1, endRadius: 0.7, life: 0.3 }); } }], [0.1, (b, a) => leaves(b, a, '#c8f56a', '#2f9e45', 8, 0.3)]] },
  // patada dupla no ar: as garras rasgam para cima e puxam o corpo
  ursaring: { dur: 0.62, keys: [[0, { ...LOAD, A: [0.6, 0, 0.35], S: [0.42, 0, 0], O: [0, -0.04, 0] }], [0.16, { A: [-2.5, 0, 0.45], F: [-0.35, 0, 0], T: [0.30, 0, 0.1], K: 0.35, S: [-0.30, 0, 0], H: [-0.35, 0, 0], J: 0.5 }, 'in'], [0.36, { A: [-2.3, 0, 0.75], F: [-0.45, 0, 0], T: [-0.3, 0, 0.12], K: 0.7, S: [-0.24, 0, 0], H: [-0.25, 0, 0], J: 0.4 }], [0.72, { ...LAND, A: [-1.3, 0, 0.7], S: [0.16, 0, 0] }]],
    fx: [[0, (b, a) => { gust(b, a, '#d9d0a8', { r: 1.9 }); puff(b, a, '#fff6dc', '#c9a56a', 6); }], [0.1, (b, a) => swirl(b, a, '#f1ecd2', { y: 0.8, r: 1.1, sweep: 1.6, tilt: 0.42, life: 0.26 })]] },
  // abre os élitros, as asas zumbem e ele sobe com o chifre na frente
  heracross: { dur: 0.66, keys: [[0, LOAD], [0.14, { A: [0.55, 0, 0.45], F: [-0.4, 0, 0], T: [0.55, 0, 0.05], K: 0.35, S: [-0.10, 0, 0], H: [0.30, 0, 0], Q: [-0.10, 0, 0], O: [0, 0.03, 0] }], [0.44, { A: [0.45, 0, 0.6], F: [-0.5, 0, 0], T: [0.35, 0, 0.1], K: 0.7, H: [0.05, 0, 0], Q: [0.18, 0, 0] }], [0.78, LAND]],
    fx: [...[0, 0.13, 0.26].map((t, i) => [t, (b, a) => gust(b, a, '#ffc4a8', { r: 1.5 - i * 0.25, n: 5, y: 0.25 })])] },
  // uma única batida, ampla e silenciosa
  noctowl: { dur: 0.7, keys: [[0, { A: [0, 0, 0.4], T: [0.2, 0, 0], K: 0.4 }], [0.14, { A: [0.1, 0.35, 2.3], F: [0, 0, 0.35], T: [0.35, 0, 0], K: 0.7, S: [0.12, 0, 0], H: [-0.1, 0, 0], B: [0.3, 0] }], [0.36, { A: [-0.35, -0.3, 0.35], F: [-0.1, 0, -0.3], T: [0.1, 0, 0], K: 0.9, S: [-0.10, 0, 0], H: [0.05, 0, 0], B: [-0.35, 0], O: [0, 0.06, 0] }, 'in'], [0.62, { A: [0, 0.1, 1.75], F: [0, 0, 0.25], T: [0.2, 0, 0], K: 0.7, S: [0.10, 0, 0], B: [-0.1, 0] }], [0.9, { A: [0, 0.1, 1.55], F: [0, 0, 0.2], T: [-0.2, 0, 0], K: 0.4, S: [0.04, 0, 0], B: [-0.25, 0] }]],
    fx: [[0.24, (b, a) => { gust(b, a, '#a98ff3', { r: 2.3, n: 6 }); leaves(b, a, '#f4e6cf', '#9a6b43', 7, 0.45); }]] },
  // salto de sapo: encolhe tudo e estica as pernas até o fim
  croagunk: { dur: 0.6, keys: [[0, { A: [-0.7, 0, 0.15], F: [-0.8, 0, 0], T: [-1.45, 0, 0.35], K: 2.0, S: [0.35, 0, 0], H: [-0.2, 0, 0] }], [0.10, { A: [-0.7, 0, 0.15], F: [-0.8, 0, 0], T: [-1.45, 0, 0.35], K: 2.0, S: [0.38, 0, 0], H: [-0.25, 0, 0] }], [0.22, { A: [0.75, 0, 0.35], F: [-0.1, 0, 0], T: [0.45, 0, 0.15], K: 0.02, S: [-0.12, 0, 0], H: [-0.2, 0, 0], J: 0.3, O: [0, 0.05, 0] }, 'in'], [0.42, { A: [-0.4, 0, 0.9], F: [-0.6, 0, 0], T: [-0.9, 0, 0.45], K: 1.5, S: [0.1, 0, 0] }], [0.74, { ...LAND, T: [-0.8, 0, 0.35], K: 1.1 }]],
    fx: [[0.10, (b, a) => { gust(b, a, '#b455b3', { shape: 'orb', n: 9, c2: '#5a1c5c' }); puff(b, a, '#d78fe0', '#6a2370', 5); }]] },
  // osso vira hélice acima da cabeça
  marowak: { dur: 0.64, keys: [[0, LOAD], [0.12, { A: [-0.4, 0, 0.6], R: [-2.2, 0, -0.1], T: [-0.3, 0, 0.1], K: 0.8, S: [-0.10, 0, 0], H: [-0.15, 0, 0], Q: [0, -0.9, 0] }], [0.48, { A: [-0.4, 0, 0.9], R: [-2.3, 0, -0.3], T: [-0.2, 0, 0.15], K: 0.7, S: [-0.10, 0, 0], H: [-0.15, 0, 0], J: 0.3, Q: [0, -TAU * 2, 0] }, 'lin'], [0.74, { ...LAND, Q: [0, -TAU * 2, 0] }]],
    fx: [[0, (b, a) => gust(b, a, '#e2bf65')], ...[0.1, 0.24, 0.38].map((t) => [t, (b, a) => swirl(b, a, '#fff6d8', { y: 1.02, r: 0.95, sweep: -5.2, life: 0.24 })])] },
  // pesado demais para bater os pés: cria um degrau de pedra e pisa nele
  aggron: { dur: 0.62, keys: [[0, { A: [-0.6, 0, 0.5], F: [-0.7, 0, 0], T: [-1.0, 0, 0.1], K: 1.3, S: [0.22, 0, 0] }], [0.12, { A: [0.5, 0, 0.55], F: [-0.4, 0, 0], T: [0.12, 0, 0.12], K: 0.05, S: [0.10, 0, 0], H: [-0.2, 0, 0], J: 0.4, O: [0, 0.02, 0] }, 'in'], [0.38, { A: [-1.0, 0, 0.7], F: [-0.7, 0, 0], T: [-0.6, 0, 0.12], K: 0.95, S: [-0.12, 0, 0], H: [-0.15, 0, 0] }], [0.74, { ...LAND, T: [-0.15, 0, 0.1], K: 0.2 }]],
    fx: [[0.08, (b, a) => { const p = at(a, 0); b.effects.explosion(p, { el: 'rock', radius: 1.3, count: 14, light: false, life: 0.4, ring: false }); gust(b, a, '#b6a136', { r: 1.7, n: 4 }); b.addShake?.(0.12); }]] },
  // vira de lado e some num risco vermelho
  scizor: { dur: 0.56, keys: [[0, LOAD], [0.08, { A: [0.7, 0, 0.3], F: [-0.3, 0, 0], T: [0.45, 0, 0], K: 0.4, S: [0.12, 0, 0], H: [-0.1, 0, 0], Q: [0.2, 0, 0.5] }], [0.36, { A: [0.8, 0, 0.25], F: [-0.2, 0, 0], T: [0.55, 0, 0], K: 0.3, S: [0.10, 0, 0], H: [-0.1, 0, 0], Q: [0.2, 0, TAU] }, 'lin'], [0.54, { ...LAND, A: [-0.6, 0, 1.0], Q: [0, 0, TAU] }, 'out'], [0.75, { ...LAND, Q: [0, 0, TAU] }]],
    fx: [[0, (b, a) => { gust(b, a, '#ffffff', { n: 4, c2: '#ff5a4a' }); for (let i = 0; i < 6; i++) b.effects.fx.add({ kind: K.SPARK, ...at(a, 0.2 + i * 0.12), vy: -2.5, vx: Math.sin(i * 2) * 0.6, vz: Math.cos(i * 2) * 0.6, size: 0.05, life: 0.32, stretch: 7, a: '#ffffff', b: '#ff3b30' }); }], [0.12, (b, a) => swirl(b, a, '#ff5a4a', { y: 0.5, r: 0.95, tilt: 0.45, life: 0.24 })]] },
  // desfaz-se em sombra e reaparece mais acima, rodando o manto
  mismagius: { dur: 0.66, keys: [[0, { S: [0.2, 0, 0], H: [0.2, 0, 0] }], [0.12, { A: [-0.4, 0, -0.2], S: [0.35, 0, 0], H: [0.35, 0, 0], O: [0, -0.08, 0], Q: [0, 1.4, 0] }], [0.42, { A: [0.2, 0, 0.9], S: [-0.15, 0, 0], H: [-0.2, 0, 0], O: [0, 0.08, 0], Q: [0, TAU, 0] }], [0.8, { A: [0, 0, 0.4], S: [0.05, 0, 0], Q: [0, TAU, 0] }]],
    fx: [[0, (b, a) => { puff(b, a, '#b98cff', '#3d1c6e', 9, 0.35, 0.6); b.effects.ring(at(a, 0.1), { color: '#8a6bbd', startRadius: 1.3 * a.size, endRadius: 0.2, life: 0.3 }); }], [0.24, (b, a) => { puff(b, a, '#efe6ff', '#8a6bbd', 5, 0.5, 0.35); leaves(b, a, '#ffd0f2', '#8a6bbd', 6, 0.5, K.STAR); }]] },
  // duas batidas secas de asa de aço
  skarmory: { dur: 0.72, keys: [[0, { A: [0, 0.1, 0.5], T: [0.3, 0, 0], K: 0.4 }], [0.10, { A: [0.1, 0.3, 1.45], F: [0, 0, 0.4], T: [0.5, 0, 0], K: 0.5, S: [0.10, 0, 0], H: [-0.1, 0, 0], Q: [-0.12, 0, 0] }], [0.22, { A: [-0.2, -0.2, -1.15], F: [0, 0, -0.45], T: [0.55, 0, 0], K: 0.4, S: [-0.08, 0, 0], Q: [-0.30, 0, 0], O: [0, 0.05, 0] }, 'in'], [0.36, { A: [0.1, 0.3, 1.35], F: [0, 0, 0.35], T: [0.6, 0, 0], K: 0.4, Q: [-0.30, 0, 0] }], [0.48, { A: [-0.2, -0.2, -1.05], F: [0, 0, -0.40], T: [0.6, 0, 0], K: 0.4, Q: [-0.18, 0, 0], O: [0, 0.05, 0] }, 'in'], [0.72, { A: [0, 0.1, 0.40], F: [0, 0, 0.1], T: [0.35, 0, 0], K: 0.4, Q: [0.12, 0, 0] }], [0.95, { A: [0, 0.1, 0.55], T: [-0.3, 0, 0], K: 0.3 }]],
    fx: [0.16, 0.42].map((t) => [t, (b, a) => { gust(b, a, '#cfd6ff', { r: 2.0, n: 7, y: 0.2 }); leaves(b, a, '#ffffff', '#c23b4a', 4, 0.5, K.SHARD); }]) },
  // canhões para baixo e fogo
  magmortar: { dur: 0.62, keys: [[0, { A: [-0.2, 0, 0.3], F: [-0.4, 0, 0], T: [-0.7, 0, 0.1], K: 0.9, S: [0.2, 0, 0] }], [0.10, { A: [0.55, 0, 0.10], F: [0.45, 0, 0], T: [-0.5, 0, 0.1], K: 0.8, S: [0.10, 0, 0], H: [0.2, 0, 0] }], [0.18, { A: [0.25, 0, 0.35], F: [0.1, 0, 0], T: [-0.2, 0, 0.15], K: 0.5, S: [-0.20, 0, 0], H: [-0.2, 0, 0], O: [0, 0.05, 0] }, 'out'], [0.42, { A: [0.45, 0, 0.30], F: [0.2, 0, 0], T: [-0.3, 0, 0.12], K: 0.6, S: [-0.05, 0, 0] }], [0.74, LAND]],
    fx: [[0.08, (b, a) => { for (const s of [-1, 1]) { const p = { x: a.pos.x + Math.cos(a.yaw) * s * 0.75 * a.size, y: a.pos.y + 0.1, z: a.pos.z - Math.sin(a.yaw) * s * 0.75 * a.size }; b.effects.explosion(p, { el: 'fire', radius: 0.95, count: 10, light: s > 0, life: 0.36, ring: false }); b.effects.spawnParticles(p, { count: 7, colors: ['#ffd23f', '#ff4a12'], shape: 'ember', speed: [3, 7], direction: { x: 0, y: -1, z: 0 }, spread: 0.3, size: [0.12, 0.24], life: [0.2, 0.38] }); } gust(b, a, '#ff7a2a', { n: 0, r: 2 }); }]] },
  // bote de predador: o corpo inteiro vira lança, a boca abre e fecha no alto, e ele mergulha
  feraligatr: { dur: 0.74, keys: [[0, { ...LOAD, S: [0.35, 0, 0], B: [0.2, 0.3] }], [0.14, { A: [0.85, 0, 0.05], F: [0.25, 0, 0], T: [0.75, 0, 0], K: 0.15, S: [-0.10, 0, 0], H: [-0.45, 0, 0], B: [0.05, -0.12], J: 0.35, Q: [-0.80, 0, 0], O: [0, 0.07, 0] }, 'in'], [0.32, { A: [0.80, 0, 0.12], F: [0.2, 0, 0], T: [0.80, 0, 0.05], K: 0.2, S: [-0.12, 0, 0], H: [-0.30, 0, 0], B: [0.05, 0.12], J: 0.95, Q: [-0.72, 0, 0.18], O: [0, 0.08, 0] }], [0.40, { A: [0.55, 0, 0.25], F: [0, 0, 0], T: [0.65, 0, 0.05], K: 0.35, S: [0.12, 0, 0], H: [0.12, 0, 0], B: [0.05, 0.1], J: 0, Q: [-0.25, 0, 0.08] }, 'in'], [0.62, { A: [-0.5, 0, 0.5], F: [-0.4, 0, 0], T: [0.40, 0, 0.05], K: 0.5, S: [0.18, 0, 0], H: [-0.15, 0, 0], B: [0.12, -0.15], J: 0.25, Q: [0.62, 0, 0] }], [0.9, { ...LAND, A: [-0.9, 0, 0.5], S: [0.12, 0, 0], J: 0.2, Q: [0.12, 0, 0] }]],
    fx: [[0, (b, a) => { const p = at(a, 0); b.effects.explosion(p, { el: 'water', radius: 1.35, count: 24, light: false, life: 0.45, ring: true }); }], ...[0.08, 0.16, 0.24].map((t) => [t, (b, a) => b.effects.spawnParticles(at(a, 0.15), { count: 6, colors: ['#bdf0ff', '#1f86ff'], shape: 'orb', speed: [1, 2.6], size: [0.07, 0.15], life: [0.3, 0.5], gravity: 8 })]), [0.38, (b, a) => b.effects.flash(at(a, 0.98, 0.7), { color: '#ffffff', radius: 0.7 * a.size, life: 0.14 })]] },
  // roda como planta seca no vento, soltando espinhos
  cacturne: { dur: 0.64, keys: [[0, LOAD], [0.12, { A: [0, 0, 0.75], F: [0, 0, 0.3], T: [-0.1, 0, 0], K: 0.3, S: [0.05, 0, 0.08], Q: [0.08, 0.7, 0.10] }], [0.48, { A: [0, 0, 0.85], F: [0, 0, 0.35], T: [0.1, 0, 0], K: 0.15, S: [0, 0, -0.06], Q: [0.08, TAU * 2, -0.08] }, 'lin'], [0.74, { ...LAND, A: [-0.2, 0, 0.5], Q: [0, TAU * 2, 0] }]],
    fx: [[0, (b, a) => gust(b, a, '#8fd46a', { n: 5 })], ...[0.12, 0.26, 0.40].map((t) => [t, (b, a) => { leaves(b, a, '#e9ffb0', '#3f8f3a', 7, 0.6, K.SPARK); swirl(b, a, '#8fd46a', { y: 0.55, r: 1.0, life: 0.24 }); }])] },
  // braços giram como dínamo e o empurram para cima
  elekid: { dur: 0.6, keys: [[0, LOAD], [0.06, { A: [0, 0, 0.1], T: [-0.6, 0, 0], K: 1.0 }], [0.46, { A: [-TAU * 2, 0, 0.1], T: [-0.2, 0, 0.1], K: 0.6, S: [-0.08, 0, 0] }, 'lin'], [0.72, { ...LAND, A: [-TAU * 2 - 0.3, 0, 0.6] }]],
    fx: [[0, (b, a) => gust(b, a, '#ffd21c', { n: 6 })], ...[0.08, 0.18, 0.28, 0.38].map((t) => [t, (b, a) => { for (const s of [-1, 1]) b.effects.crackle({ x: a.pos.x + Math.cos(a.yaw) * s * a.mid, y: a.pos.y + a.mid * 1.1, z: a.pos.z - Math.sin(a.yaw) * s * a.mid }, { radius: a.mid * 0.8, life: 0.08, count: 2 }); }])] },
  // impulso psíquico: recolhe as garras, paira imóvel e o campo o empurra em pulsos
  metagross: { dur: 0.72, keys: [[0, { A: [-0.10, 0, 0.05], T: [0.10, 0, 0.05], O: [0, -0.03, 0] }], [0.16, { A: [-0.25, 0, -0.45], F: [0.2, 0, -0.55], T: [0.25, 0, -0.45], K: 0.2, H: [-0.05, 0, 0], O: [0, 0.03, 0], Q: [-0.10, 0, 0] }], [0.46, { A: [-0.25, 0, -0.50], F: [0.2, 0, -0.60], T: [0.25, 0, -0.50], K: 0.2, O: [0, 0.05, 0], Q: [0.02, 0, 0] }], [0.62, { A: [-0.15, 0, -0.1], F: [0.1, 0, -0.1], T: [0.15, 0, -0.1], O: [0, 0.03, 0], Q: [0.02, 0, 0] }], [0.9, { A: [-0.05, 0, 0.12], T: [0.05, 0, 0.12], Q: [0, 0, 0] }]],
    fx: [...[0, 0.14, 0.28].map((t, i) => [t, (b, a) => { b.effects.ring(at(a, 0.05), { color: i % 2 ? '#7de8ff' : '#f0509c', startRadius: 0.2, endRadius: (2.1 - i * 0.35) * a.size, life: 0.42 }); b.effects.fx.add({ kind: K.RING, ...at(a, 0.45), size: 1.9 * a.size, end: 1.2 * a.size, life: 0.3, a: '#ffffff', b: '#f0509c', param: 0.7 }); }]), [0.02, (b, a) => b.effects.charge(at(a, 0.4), { el: 'psy', life: 0.26, size: 1.6 * a.size })]] },
  // empina sobre um disco de gelo que ele mesmo congela no ar
  aurorus: { dur: 0.7, keys: [[0, { A: [-0.2, 0, 0], F: [0.5, 0, 0], T: [-0.3, 0, 0.05], K: 0.7, H: [0.15, 0, 0], O: [0, -0.02, 0] }], [0.20, { A: [-0.75, 0, 0.12], F: [1.1, 0, 0], T: [0.35, 0, 0.05], K: 0.1, S: [-0.10, 0, 0], H: [-0.20, 0, 0], B: [0.05, 0], Q: [-0.38, 0, 0], O: [0, 0.03, 0] }], [0.46, { A: [-0.65, 0, 0.12], F: [0.9, 0, 0], T: [0.15, 0, 0.05], K: 0.4, S: [-0.05, 0, 0], H: [-0.05, 0, 0], Q: [-0.10, 0, 0] }], [0.8, { ...QLAND, Q: [0.06, 0, 0] }]],
    fx: [[0, (b, a) => { const p = at(a, 0); for (let i = 0; i < 14; i++) { const g = i / 14 * TAU, r = 1.0 * a.size; b.effects.fx.add({ kind: K.SHARD, x: p.x + Math.cos(g) * r, y: p.y, z: p.z + Math.sin(g) * r, vx: Math.cos(g) * 1.2, vy: 0.6, vz: Math.sin(g) * 1.2, size: 0.18 * a.size, life: 0.6, gravity: 5, drag: 1, rot: g, spin: 4, a: '#d9fbff', b: '#58b9ec' }); } gust(b, a, '#8fe0ff', { r: 1.8, n: 0 }); gust(b, a, '#d9fbff', { r: 1.2, n: 6 }); }]] },
  // asas enormes: puxa o ar de uma vez e rola o corpo
  salamence: { dur: 0.74, keys: [[0, { ...QLAND, W: 0.1 }], [0.14, { A: [0.35, 0, 0.1], F: [0.6, 0, 0], T: [0.35, 0, 0], K: 0.6, H: [0.1, 0, 0], W: 0.65, Q: [-0.10, 0, 0] }], [0.30, { A: [0.5, 0, 0.05], F: [0.7, 0, 0], T: [0.55, 0, 0], K: 0.4, H: [-0.2, 0, 0], B: [0.12, 0], J: 0.35, W: -0.80, Q: [-0.28, 0, 0], O: [0, 0.06, 0] }, 'in'], [0.54, { A: [0.4, 0, 0.05], F: [0.7, 0, 0], T: [0.45, 0, 0], K: 0.5, W: 0.30, Q: [-0.05, 0, 0] }], [0.9, { ...QLAND, W: 0.15 }]],
    fx: [[0.20, (b, a) => { gust(b, a, '#a7b6ff', { r: 2.6, n: 12, y: 0.15 }); puff(b, a, '#dfe4ff', '#7a86d8', 7, 0.05, 0.4); }]] },
  // salto de caça: coice de brasa negra e mortal estendido
  houndoom: { dur: 0.64, keys: [[0, { ...QCURL, O: [0, -0.03, 0] }], [0.14, { A: [-0.95, 0, 0.05], F: [0.15, 0, 0], T: [0.85, 0, 0.05], K: 0.1, S: [-0.12, 0, 0], H: [-0.15, 0, 0], B: [0.2, 0], J: 0.35, Q: [-0.30, 0, 0] }, 'in'], [0.38, { ...QCURL, B: [0.1, 0.2], J: 0.2, Q: [0.15, 0, 0] }], [0.76, { ...QLAND, A: [-0.6, 0, 0.05], F: [0.15, 0, 0], Q: [0.12, 0, 0] }]],
    fx: [[0.02, (b, a) => { const p = at(a, 0.05, -0.6); b.effects.explosion(p, { el: 'fire', radius: 0.9, count: 12, light: false, life: 0.36, ring: false }); puff(b, a, '#6b3a4a', '#1d1016', 6, 0.05, 0.4); gust(b, a, '#ff5a14', { n: 0 }); }]] },
  // soco no vazio: o punho desce e o tranco joga ele para cima
  granbull: { dur: 0.62, keys: [[0, { A: [-0.4, 0, 0.3], R: [-2.0, 0, 0], F: [-0.8, 0, 0], T: [-0.8, 0, 0.1], K: 1.1, S: [-0.10, 0.4, 0] }], [0.13, { A: [-0.3, 0, 0.7], R: [-0.1, 0, -0.45], F: [-0.2, 0, 0], T: [-0.9, 0, 0.15], K: 1.3, S: [0.55, -0.45, 0], H: [0.05, 0.2, 0], J: 0.4 }, 'in'], [0.34, { A: [-1.7, 0, 0.8], F: [-0.4, 0, 0], T: [0.15, 0, 0.12], K: 0.4, S: [-0.22, 0, 0], H: [-0.2, 0, 0], J: 0.4 }], [0.74, LAND]],
    fx: [[0.10, (b, a) => { b.effects.flash(at(a, 0.05), { color: '#ffb0e0', radius: 1.1 * a.size, life: 0.16 }); gust(b, a, '#ff8fd0', { r: 2.1, n: 10 }); puff(b, a, '#ffe3f4', '#e78ac0', 6, 0.02, 0.4); }]] },
  // mortal para trás desenhando uma lua minguante
  umbreon: { dur: 0.66, keys: [[0, QCURL], [0.12, { A: [-0.9, 0, 0.05], F: [0.1, 0, 0], T: [0.7, 0, 0], K: 0.2, S: [-0.2, 0, 0], H: [-0.25, 0, 0], B: [0.15, 0], E: 0.2, Q: [-0.7, 0, 0] }], [0.48, { ...QCURL, S: [-0.08, 0, 0], H: [-0.1, 0, 0], E: 0.15, Q: [-TAU, 0, 0] }, 'lin'], [0.76, { ...QLAND, Q: [-TAU, 0, 0] }]],
    fx: [[0, (b, a) => { gust(b, a, '#ffe14d', { n: 5, c2: '#3d2c6e' }); }], [0.08, (b, a) => { b.effects.fx.add({ kind: K.SLASH, ...at(a, 0.6), size: 1.5 * a.size, end: 1.6 * a.size, life: 0.5, a: '#fff7c0', b: '#ffd21c', flat: true, rot: a.yaw, tilt: PI / 2, sweep: -4.4, param: 3.4 }); leaves(b, a, '#fff7c0', '#ffd21c', 6, 0.6, K.STAR); }]] },
};

export const airMoveOf = (id) => AIR[id] || AIR.charmander;
