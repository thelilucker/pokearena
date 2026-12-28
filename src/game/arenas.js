// As oito arenas do jogo, com desenho próprio e geradas por código.
// Cada construtor devolve { group, tint, update(time, dt), react?(kind, info) }.
import * as THREE from 'three';
import { addLights, addSky, addStars, glowSprite } from './world-kit.js';
import { addNightSky } from './world-weather.js';
import { paintMaterial } from './paint-textures.js';
import { aimed, arcade, chalet, column, guardian, obelisk, temple, treeDeck } from './arena-builds.js';
import { buildNave } from './arena-cosmos.js';
import { buildEstadio, fireworks } from './arena-grand.js';
import { boardwalk, bungalow, cactus, collarLizard, fallCliff, island, lighthouse, sailboat, seaArch, sunScarab, tortoise, tunnel } from './arena-wilds.js';
import { car, cyclist, person, pigeon, walker } from './arena-life.js';
import {
  Batch, battleFloor, blotches, boulder, bush, cloudSky, cracks, finish, G, grassField, leafyTree, limbGeometry, mix, motes, nearAxis, pine, polar, ramp, ridge, roughGeometry, scene, TAU, terrain, water, wave,
} from './arena-kit.js';

// ================================================================ FLORESTA
// Santuário no fundo da mata: terraços de pedra, riacho, gigantes com raízes,
// passarelas com lanternas e luz filtrada pelas copas.
function buildFloresta(renderer) {
  const s = scene('floresta', 23, 'stone'), { group, rng, b } = s;
  cloudSky(group, { top: '#2f8f9c', mid: '#63bfae', horizon: '#c9efc0', cloud: '#eafbe0', shade: '#8fcfc0', sun: '#fff6c8', cover: 0.5 });
  addLights(group, {
    hemi: [0xbff2e4, 0x24504a, 2.1], sunColor: 0xfff0b4, sunInt: 3.3, sunPos: [-26, 46, -22],
    rimColor: 0x66e0c8, rimInt: 0.8, rimPos: [28, 12, 24], fillColor: 0x9fe0a8, fillInt: 0.35, fillPos: [0, 10, 30],
  });
  battleFloor(group, renderer, rng, {
    base: '#6a9a45', line: 'rgba(250,248,214,.7)', soft: 'rgba(245,255,190,.14)', tex: 'grass',
    paint(ctx, S, m, r) {
      blotches(ctx, S, r, ['rgba(130,182,78,.55)', 'rgba(52,110,66,.5)', 'rgba(96,150,62,.5)'], 150, 60, 230);
      // clareira de terra batida e caminhos até os púlpitos
      ctx.translate(S / 2, S / 2);
      for (let i = 0; i < 460; i++) {
        const t = r(), a = r() * TAU, d = t < 0.45 ? Math.sqrt(r()) * 8.5 * m : 0, y = t < 0.45 ? Math.sin(a) * d : (r() - 0.5) * 46 * m, x = t < 0.45 ? Math.cos(a) * d : Math.sin(y / (6 * m)) * 1.4 * m + (r() - 0.5) * 3.4 * m, q = r.range(26, 90);
        const g = ctx.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, 'rgba(168,132,84,.3)'); g.addColorStop(1, 'rgba(168,132,84,0)'); ctx.fillStyle = g; ctx.fillRect(x - q, y - q, q * 2, q * 2);
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      // manchas de sol entre as folhas
      ctx.globalCompositeOperation = 'soft-light';
      blotches(ctx, S, r, ['rgba(255,250,170,.95)', 'rgba(255,244,190,.8)'], 120, 24, 95);
      blotches(ctx, S, r, ['rgba(8,46,56,.75)'], 90, 60, 190);
    },
  });
  // terraço: degrau de pedra em volta da clareira, com aberturas nos eixos
  const stream = (x, z) => Math.abs(x - 36.5 - Math.sin(z * 0.09) * 2.5);
  const h = (x, z, r) => {
    const gate = nearAxis(x, z, 6.5) ? 0 : 1, hill = ramp(r, 46, 80) * (4 + wave(x, z) * 4) + ramp(r, 85, 150) * 16;
    return (ramp(r, 29.5, 30.8) * 1.5 + ramp(r, 38.5, 40) * 1.7) * gate * (0.9 + wave(x, z, 2) * 0.16) + hill - ramp(stream(x, z), 4.2, 2.2) * (r > 28 ? 2.3 : 0) + wave(x, z, 3) * 0.12;
  };
  terrain(group, { height: h, tex: 'grass', cliff: 'blocks', cliffColor: '#8d937c', color: (x, z, y, r) => mix(mix('#3a7a44', '#7fb04a', 0.5 + wave(x, z, 2.4) * 0.5), '#2a6a5a', ramp(r, 45, 110) * 0.7) });
  const brook = water(group, { deep: '#1c7f8c', shallow: '#4fd0c0', foam: '#e8fff4', horizon: '#2a8c8c', y: 0.75, radius: 1, fade: 200 });
  brook.mesh.geometry.dispose(); brook.mesh.geometry = new THREE.PlaneGeometry(12, 150).translate(36.5, 0, 0);

  // pedras de borda dos terraços
  for (let i = 0; i < 74; i++) {
    const outer = i % 2, [x, z] = polar((i / 74) * TAU + rng.range(-0.02, 0.02), outer ? 39.6 : 30.2), r = Math.hypot(x, z);
    if (nearAxis(x, z, 6) || stream(x, z) < 4) continue;
    boulder(b, rng, x, h(x, z, r) - 0.75, z, rng.range(0.7, 1.35), rng.pick(['#8d937c', '#7c8574', '#9b9d86']));
  }
  // gigantes; lean = inclinação do tronco
  const giant = (x, z, w, i, lean = 2) => {
    const a = Math.atan2(z, x), y = h(x, z, Math.hypot(x, z)), H = rng.range(26, 34), lx = rng.range(-lean, lean), lz = rng.range(-lean, lean), bark = mix('#6d5140', '#7f6a52', rng());
    b.add(limbGeometry([[x, y - 1, z], [x + lx * 0.2, y + H * 0.3, z + lz * 0.3], [x + lx, y + H, z + lz]], [w, w * 0.8, w * 0.5], { sides: 36, segs: 40, flare: 1.5 }), bark, { tex: 'bark', shade: 0.5 });
    for (let k = 0; k < 7; k++) {
      const q = (k / 7) * TAU + i, c = Math.cos(q), n = Math.sin(q), L = w * rng.range(2, 3.1);
      b.add(limbGeometry([[x + c * w * 0.6, y + w * 1.3, z + n * w * 0.6], [x + c * L * 0.62, y + w * 0.32, z + n * L * 0.62], [x + c * L * 1.25, y - 0.7, z + n * L * 1.25]], [w * 0.36, w * 0.27, w * 0.07], { sides: 12, segs: 12 }), bark, { tex: 'bark', shade: 0.4 });
      const by = y + H * rng.range(0.58, 0.95), R = w * rng.range(2.6, 3.8), cx = x + lx * 0.8 + c * R, cz = z + lz * 0.8 + n * R;
      b.add(limbGeometry([[x + lx * 0.7, by - 3, z + lz * 0.7], [x + lx * 0.8 + c * R * 0.5, by - 1, z + lz * 0.8 + n * R * 0.5], [cx, by + 1, cz]], [w * 0.28, w * 0.18, w * 0.06], { sides: 9, segs: 9 }), bark, { tex: 'bark' });
      const q2 = w * rng.range(1.5, 2);
      b.add(G.ball, '#1b4a40', { p: [cx, by + 1.4, cz], s: [q2 * 0.85, q2 * 0.55, q2 * 0.85], tex: 'leafy' });
      b.leaves.crown(rng, cx, by + 1.6, cz, q2 * 1.15, q2 * 0.8, rng.pick(['#3f9a52', '#55a94a', '#2f8a5e']), 44, 0.8);
    }
    // copa do topo
    b.add(G.ball, '#1b4a40', { p: [x + lx, y + H, z + lz], s: [w * 2, w * 1.4, w * 2], tex: 'leafy' });
    b.leaves.crown(rng, x + lx, y + H + 0.4, z + lz, w * 2.5, w * 1.9, '#4aa552', 70, 0.7);
    // hera, cogumelos e samambaias no tronco
    for (let k = 0; k < 14; k++) { const q = rng() * TAU, yy = y + rng.range(1, H * 0.4), rr = w * (1.02 - (yy - y) / H * 0.35); b.leaves.crown(rng, x + Math.cos(q) * rr, yy, z + Math.sin(q) * rr, 0.55, 0.7, '#4fa04c', 5, 1.1); }
    if (i % 2 === 0) for (let k = 0; k < 5; k++) { const q = a + Math.PI + rng.range(-0.7, 0.7), e = 1.1 - k * 0.13; b.add(G.ball, k % 2 ? '#e9b05e' : '#dd8f4a', { p: [x + Math.cos(q) * w * 0.98, y + 2.4 + k * 0.95, z + Math.sin(q) * w * 0.98], s: [e, 0.24, e], tex: 'plain', shade: 0.4 }); }
  };
  // árvores-âncora das passarelas: meio do vão e duas pontas de cada lado
  const DECK = 10.3, hubs = [];
  for (const side of [1, -1]) for (const q of [-0.8, 0, 0.8]) { const [hx, hz] = polar(q, q ? 43.5 : 47.6); hubs.push([side * hx, hz, side, q]); }
  hubs.forEach(([x, z], i) => giant(x, z, 1.9, i * 2, 0.5));
  for (let i = 0; i < 17; i++) {
    const a = (i / 17) * TAU + rng.range(-0.08, 0.08), r = i % 2 ? rng.range(58, 68) : rng.range(44, 48), [x, z] = polar(a, r);
    if (nearAxis(x, z, 8) || stream(x, z) < 6 || hubs.some(([hx, hz]) => Math.hypot(hx - x, hz - z) < 11) || (r < 52 && Math.abs(z) < 36 && Math.abs(x) > 26)) continue;
    giant(x, z, rng.range(1.9, 2.9), i);
  }
  for (let i = 0; i < 64; i++) {
    const r = i % 2 ? rng.range(70, 88) : rng.range(94, 128), [x, z] = polar((i / 64) * TAU + rng.range(-0.03, 0.03), r);
    leafyTree(b, rng, x, h(x, z, r) - 1, z, rng.range(18, 28), i % 2 ? '#3a8a52' : '#3f8f74', '#4f4036', 0.45);
  }
  // passarelas suspensas entre plataformas nas copas
  const lantern = (x, y, z) => {
    b.add(G.cyl6, '#4b3a30', { p: [x, y - 0.1, z], s: [0.03, 0.5, 0.03] }).add(G.cone, '#5a4030', { p: [x, y - 0.38, z], s: [0.42, 0.3, 0.42] }).add(G.ball, '#ffdf9a', { p: [x, y - 0.75, z], s: [0.32, 0.42, 0.32], glow: true }).add(G.cyl, '#5a4030', { p: [x, y - 1.16, z], s: [0.2, 0.08, 0.2] });
    const g = glowSprite('#ffc765', 3.2, 0.4); g.position.set(x, y - 0.75, z); group.add(g);
  };
  for (const side of [1, -1]) {
    // dois vãos: ponta → meio → ponta; o arraste é maior no centro de cada vão
    let prev = null;
    for (let i = -14; i <= 14; i++) {
      const a = i * 0.0507, [x, z] = polar(a, 43.5), u = Math.abs(i) / 14, y = DECK - Math.sin(u * Math.PI) * 1.15 * (u > 0.12 ? 1 : u / 0.12), ry = side * -a;
      b.add(G.box, rng.pick(['#a97d50', '#936a42', '#b98d5e']), { p: [side * x, y, z], r: [0, ry, 0], s: [2.7, 0.18, 2.12], tex: 'wood' });
      if (Math.abs(i) > 1) for (const e of [-1.25, 1.25]) b.add(G.cyl6, '#6b4c36', { p: [side * (x + e), y + 0.6, z], s: [0.085, 1.35, 0.085], tex: 'wood' });
      if (prev && (Math.abs(i) > 1 || Math.abs(prev[3]) > 1)) for (const e of [-1.25, 1.25]) for (const q of [0.55, 1.2]) b.add(limbGeometry([[side * (prev[0] + e), prev[1] + q, prev[2]], [side * ((prev[0] + x) / 2 + e), (prev[1] + y) / 2 + q - 0.14, (prev[2] + z) / 2], [side * (x + e), y + q, z]], [0.05, 0.05], { sides: 6, segs: 6 }), '#c9ab78', { tex: 'plain' });
      if (Math.abs(i) % 4 === 2) lantern(side * (x - 1.25), y - 0.35, z);
      prev = [x, y, z, i];
    }
  }
  for (const [x, z, side, q] of hubs) {
    // direção, a partir da árvore, por onde a ponte chega
    const t = polar(q ? q * 0.88 : 0, 43.5), gap = Math.atan2(t[1] - z, side * t[0] - x);
    treeDeck(b, rng, x, z, DECK - 0.02, (gx, gz) => h(gx, gz, Math.hypot(gx, gz)), 1.9, { gaps: [gap], radius: q ? 4.1 : 4.6, hut: !q, stairFrom: gap + Math.PI * (q ? 0.8 : 1), lantern });
  }
  // portais de pedra nas entradas dos treinadores, cobertos de hera
  for (const e of [1, -1]) {
    for (const d of [-1, 1]) for (let k = 0; k < 5; k++) b.add(G.box, k % 2 ? '#8f957f' : '#a1a58e', { p: [d * 6.3, 0.7 + k * 1.35, e * 34.5], r: [0, rng.range(-0.06, 0.06), 0], s: [1.8, 1.4, 1.8], tex: 'stone' });
    b.add(G.box, '#9aa088', { p: [0, 7.8, e * 34.5], s: [12.9, 1.2, 2.1], tex: 'stone' }).add(G.box, '#858b77', { p: [0, 8.75, e * 34.5], s: [10.6, 0.8, 2.5], tex: 'stone' });
    for (let k = 0; k < 13; k++) b.leaves.crown(rng, -6 + k, 8.4 + rng.range(-1, 0.6), e * 34.5 - e * 0.9, 0.8, 0.8, '#58a84f', 9, 1);
  }
  // sub-bosque
  for (let i = 0; i < 150; i++) {
    const r = rng.range(28.5, 58), [x, z] = polar(rng() * TAU, r), y = h(x, z, r);
    if (nearAxis(x, z, 4.4) || stream(x, z) < 3.4) continue;
    if (i % 4 === 0) boulder(b, rng, x, y - 0.1, z, rng.range(0.35, 1.1), '#8b9180');
    else if (i % 4 === 1) b.leaves.rosette(rng, 'fern', x, y, z, rng.range(1.3, 2.4), '#3f9a4e', 11, 0.95);
    else if (i % 4 === 2) bush(b, rng, x, y - 0.1, z, rng.range(0.7, 1.4), rng.pick(['#3f8f4a', '#5aa64a', '#2f8060']), rng() < 0.35 ? rng.pick(['#fff0f4', '#f7a8c8', '#ffd76a']) : null);
    else for (let k = 0; k < 3; k++) { const q = rng.range(0.25, 0.7), mx = x + rng.range(-0.7, 0.7), mz = z + rng.range(-0.7, 0.7); b.add(limbGeometry([[mx, y - 0.1, mz], [mx + 0.05, y + q * 0.7, mz], [mx + 0.1, y + q * 1.4, mz]], [q * 0.26, q * 0.17, q * 0.2], { sides: 10, segs: 6 }), '#f1e6cc', { tex: 'plain' }).add(new THREE.SphereGeometry(1, 20, 10, 0, TAU, 0, 1.75), rng.pick(['#c8506a', '#e29a48', '#6aa3d8']), { p: [mx + 0.1, y + q * 1.35, mz], s: [q * 0.9, q * 0.62, q * 0.9], tex: 'plain', shade: 0.4 }); }
  }
  b.build(group);
  for (let i = 0; i < 9; i++) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 3.4, 44, 20, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vU; varying vec3 vN,vV; void main(){ vU=uv; vec4 v=modelViewMatrix*vec4(position,1.); vN=normalMatrix*normal; vV=-v.xyz; gl_Position=projectionMatrix*v; }', fragmentShader: 'varying vec2 vU; varying vec3 vN,vV; void main(){ float e=abs(dot(normalize(vN),normalize(vV))); gl_FragColor=vec4(vec3(1.,.96,.68)*pow(e,2.2)*.2*smoothstep(0.,.35,vU.y)*smoothstep(1.,.7,vU.y),1.); }' }));
    const [x, z] = polar(i * 0.7 + 0.4, 15 + (i % 3) * 11); m.position.set(x, 18, z); m.rotation.set(0.3, 0, -0.32); group.add(m);
  }
  const grass = grassField(group, rng, {
    count: 9000, min: 27.5, max: 60, height: 1.5, blades: 8, width: 0.1, spread: 1.7, colors: ['#3f9a4c', '#2f8a56', '#5cae4a', '#2b7a58'], ground: h,
    skip: (x, z) => nearAxis(x, z, 4.6) || stream(x, z) < 3.6, patch: (x, z) => ramp(wave(x, z, 3.4), -0.35, 0.25),
  });
  const flies = motes(group, rng, { count: 230, colors: ['#fff2a0', '#c8ff8a', '#ffffff'], size: 4.2, top: 13, speed: 0.35, sway: 1.4 });
  s.tick.push((t, dt) => { grass.update(t, dt); flies.update(t); brook.update(t); });
  return finish(s, { fog: 0x6fc4b0, density: 0.0092, exposure: 1.05, barrier: 0xbaff9a, stone: '#8b9180' }, { react: (kind, i) => gustOn(grass, kind, i) });
}
const gustOn = (grass, kind, i) => { if (kind !== 'basic') grass.gust(i?.x || 0, i?.z || 0, kind === 'ko' || kind === 'special' ? 1.6 : 0.8); };

// ================================================================== CIDADE
// Praça de uma cidade portuária à noite: sobrados coloridos, torre do
// relógio, estufa, canteiros, varais de bandeirinhas e bonde.
function buildCidade(renderer) {
  const s = scene('cidade', 37, 'plaster'), { group, rng, b } = s;
  cloudSky(group, { top: '#060b28', mid: '#17245c', horizon: '#54457f', cover: 0.5, cloud: '#5a689c', shade: '#141c46', sun: '#fff4d6', sunDir: [-0.42, 0.42, -0.8] });
  addStars(group, 520, 0xffffff, 1.5, 0.9);
  // lua com halo
  { const m = new THREE.Mesh(new THREE.SphereGeometry(17, 40, 24), new THREE.MeshBasicMaterial({ color: 0xfff6dc, fog: false })); m.position.set(-215, 215, -410); group.add(m); const g = glowSprite('#ffeec2', 130, 0.42); g.position.copy(m.position); group.add(g); }
  addLights(group, {
    hemi: [0x93a4e6, 0x3a3358, 1.35], sunColor: 0xb4c6ff, sunInt: 1.25, sunPos: [-24, 40, -32],
    rimColor: 0xff9ac0, rimInt: 0.35, rimPos: [28, 14, 24], fillColor: 0xffc27a, fillInt: 0.45, fillPos: [10, 10, 30],
  });
  battleFloor(group, renderer, rng, {
    base: '#c9b79a', line: 'rgba(255,252,240,.85)', soft: 'rgba(80,120,150,.2)', tex: 'stone',
    paint(ctx, S, m, r) {
      // calçamento em leque
      ctx.lineWidth = 3;
      const q = 0.92 * m, tones = ['#cdbb9f', '#c2ae90', '#d6c6ab', '#bba88c', '#c9b6a2'];
      for (let y = -1; y * q * 0.5 < S + q; y++) for (let x = -1; x * q < S + q; x++) {
        const cx = x * q + (y % 2 ? q / 2 : 0), cy = y * q * 0.5;
        ctx.beginPath(); ctx.arc(cx, cy, q * 0.52, 0, Math.PI); ctx.closePath(); ctx.fillStyle = r.pick(tones); ctx.fill(); ctx.strokeStyle = 'rgba(92,74,56,.42)'; ctx.stroke();
      }
      ctx.translate(S / 2, S / 2);
      for (const [a, c, w] of [[22.6, 'rgba(84,112,136,.75)', 0.9], [12.2, 'rgba(84,112,136,.6)', 0.6], [7, 'rgba(176,98,72,.6)', 0.5]]) { ctx.beginPath(); ctx.arc(0, 0, a * m, 0, TAU); ctx.strokeStyle = c; ctx.lineWidth = w * m; ctx.stroke(); }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      blotches(ctx, S, r, ['rgba(70,56,44,.2)', 'rgba(255,248,226,.2)'], 90, 60, 220);
    },
  });
  terrain(group, { outer: 150, height: (x, z, r) => (r > 34.6 ? 0.16 : 0) - ramp(r, 100, 150) * 4, tex: 'blocks', color: (x, z, y, r) => (r > 34.6 ? '#b9ad9a' : '#8b929c') });
  // trilhos do bonde
  for (const r of [32.55, 34.25]) { const rail = new THREE.Mesh(new THREE.TorusGeometry(r, 0.06, 6, 180), new THREE.MeshLambertMaterial({ color: 0x5f6873 })); rail.rotation.x = Math.PI / 2; rail.position.y = 0.0; group.add(rail); }

  const pane = (x, y, z, w, h, o = {}) => {
    b.add(G.box, o.frame || '#fbf4e6', { p: [x, y, z], s: [w + 0.3, h + 0.3, 0.22], sharp: true });
    // dois terços das janelas acesas, com cortinas
    const on = o.lit || rng() < 0.64;
    if (on) { const tone = o.lit ? '#ffe2a6' : rng.pick(['#ffcf86', '#ffbe6c', '#ffdfa6', '#f7b27a', '#cfe2ff']); b.add(G.box, tone, { p: [x, y, z + 0.09], s: [w, h, 0.12], glow: true }); if (!o.lit) for (const e of [-1, 1]) b.add(G.box, mix(tone, '#a8562e', 0.5), { p: [x + e * w * 0.36, y, z + 0.1], s: [w * 0.26, h, 0.12], glow: true }); }
    else b.add(G.box, '#2f3d63', { p: [x, y, z + 0.09], s: [w, h, 0.12], sharp: true, tex: 'plain', shade: 0.5 });
    b.add(G.box, o.frame || '#fbf4e6', { p: [x, y, z + 0.13], s: [0.09, h, 0.12], sharp: true }).add(G.box, o.frame || '#fbf4e6', { p: [x, y + h * 0.12, z + 0.13], s: [w, 0.09, 0.12], sharp: true });
    b.add(G.box, '#e9dcc4', { p: [x, y - h / 2 - 0.2, z + 0.14], s: [w + 0.6, 0.18, 0.5], sharp: true, tex: 'stone' });
    if (o.shutter) for (const e of [-1, 1]) { b.add(G.box, o.shutter, { p: [x + e * (w * 0.75 + 0.2), y, z + 0.06], s: [w * 0.5, h + 0.12, 0.14], sharp: true, tex: 'wood' }); for (let k = 0; k < 5; k++) b.add(G.box, mix(o.shutter, '#000000', 0.22), { p: [x + e * (w * 0.75 + 0.2), y - h * 0.36 + k * h * 0.18, z + 0.14], s: [w * 0.4, 0.05, 0.05], sharp: true }); }
    if (o.flowers) { b.add(G.box, '#9a5b3e', { p: [x, y - h / 2 - 0.02, z + 0.42], s: [w + 0.3, 0.32, 0.42], tex: 'wood' }); for (let k = 0; k < 4; k++) { const fx = x - w * 0.45 + k * w * 0.3; b.leaves.crown(rng, fx, y - h / 2 + 0.24, z + 0.46, 0.3, 0.24, '#4d9a48', 6, 1.1); b.add(G.ball, o.flowers, { p: [fx + rng.range(-0.1, 0.1), y - h / 2 + 0.42, z + 0.6], s: 0.12 }).add(G.ball, o.flowers, { p: [fx + 0.17, y - h / 2 + 0.3, z + 0.66], s: 0.1 }); } }
  };
  const house = (x, z, ry, o) => {
    const { w, d, floors, wall, roof, trim = '#fbf4e6', shutter, awning, brick, near } = o, H = 4.4 + (floors - 1) * 3.4, f = d / 2;
    b.at(x, 0, z, ry);
    b.add(G.box, wall, { p: [0, H / 2, 0], s: [w, H, d], sharp: true, tex: brick ? 'brick' : 'plaster', shade: 0.16 });
    b.add(G.box, '#a89a86', { p: [0, 0.5, 0], s: [w + 0.3, 1, d + 0.3], tex: 'blocks' });
    for (const e of [-1, 1]) for (let k = 0; k * 0.9 < H - 1.4; k++) b.add(G.box, trim, { p: [e * (w / 2 - 0.1), 1.45 + k * 0.9, f - 0.1], s: [k % 2 ? 0.9 : 0.62, 0.8, 0.42], sharp: true, tex: 'stone' });
    b.add(G.box, trim, { p: [0, 4.1, 0], s: [w + 0.35, 0.3, d + 0.35], sharp: true, tex: 'stone' }).add(G.box, trim, { p: [0, H - 0.1, 0], s: [w + 0.7, 0.42, d + 0.7], sharp: true, tex: 'stone' }).add(G.box, trim, { p: [0, H - 0.42, 0], s: [w + 0.4, 0.25, d + 0.4], sharp: true, tex: 'stone' });
    for (let k = 0; k * 0.8 < w; k++) b.add(G.box, trim, { p: [-w / 2 + 0.4 + k * 0.8, H - 0.72, f + 0.14], s: [0.24, 0.34, 0.3], sharp: true });
    // telhado de duas águas com empena, cumeeira e água-furtada
    const rise = d * 0.36, sl = Math.hypot(f + 0.7, rise), an = Math.atan2(rise, f + 0.7);
    for (const e of [-1, 1]) b.add(G.box, roof, { p: [0, H + rise / 2 + 0.12, e * (f + 0.7) / 2], r: aimed(e * an, 0, 0), s: [w + 1.1, 0.3, sl + 0.1], sharp: true, tex: 'tiles', shade: 0 });
    const gable = new THREE.BufferGeometry(); const gx = w / 2; gable.setAttribute('position', new THREE.Float32BufferAttribute([gx, H, f, gx, H, -f, gx, H + rise, 0, -gx, H, -f, -gx, H, f, -gx, H + rise, 0], 3)); gable.computeVertexNormals(); b.add(gable, wall, { shade: 0 });
    b.add(G.cyl, mix(roof, '#ffffff', 0.12), { p: [0, H + rise + 0.2, 0], r: [0, 0, Math.PI / 2], s: [0.2, w + 1.1, 0.2] });
    b.add(G.box, '#a86a50', { p: [w * 0.28, H + rise + 0.2, -d * 0.12], s: [1, 2.4, 1], sharp: true, tex: 'brick' }).add(G.box, trim, { p: [w * 0.28, H + rise + 1.45, -d * 0.12], s: [1.3, 0.25, 1.3], sharp: true }).add(G.cyl, '#b8694a', { p: [w * 0.28, H + rise + 1.85, -d * 0.12], s: [0.26, 0.7, 0.26] });
    const n = Math.max(2, Math.floor(w / 2.9));
    if (near) for (let k = 0; k < Math.floor(n / 2); k++) { const dx = (k - (Math.floor(n / 2) - 1) / 2) * 4.2, dy = H + rise * 0.4; b.add(G.box, wall, { p: [dx, dy + 0.3, f * 0.62], s: [1.7, 1.7, 2.2], sharp: true }); pane(dx, dy + 0.4, f * 0.62 + 1.1, 0.8, 0.95, { frame: trim }); for (const e of [-1, 1]) b.add(G.box, roof, { p: [dx + e * 0.52, dy + 1.45, f * 0.62 + 0.05], r: aimed(0, 0, e * -0.7), s: [1.5, 0.16, 2.6], sharp: true, tex: 'tiles' }); }
    for (let q = 1; q < floors; q++) for (let k = 0; k < n; k++) pane((k - (n - 1) / 2) * (w / n), 2.6 + q * 3.4, f, 1.05, 1.75, { frame: trim, shutter, flowers: near && (k + q) % 2 ? rng.pick(['#e8506a', '#ffd45e', '#f7a8d0']) : null });
    // térreo: vitrine, porta e toldo listrado
    const door = Math.floor(rng() * n);
    // letreiro luminoso em bandeira: xícara, estrela, peixe ou flor
    if (near) {
      const k = Math.floor(rng() * 4), col = ['#ff9a5c', '#ffe27a', '#6fe6ff', '#ff8fd0'][k], sx = w / 2 - 1.1, sy = 5.5;
      b.add(G.box, '#2a3350', { p: [sx, sy, f + 1.15], s: [0.16, 1.9, 1.7], tex: 'plain' }).add(G.box, '#38505a', { p: [sx, sy + 1.05, f + 0.6], s: [0.08, 0.08, 1.4], sharp: true });
      for (const e of [-1, 1]) { const ring = (R, n2, amp, p0 = 0) => Array.from({ length: n2 * 4 + 1 }, (_, i) => { const a = (i / (n2 * 4)) * TAU + p0, q = R * (1 + amp * Math.cos(a * n2)); return [Math.cos(a) * q, Math.sin(a) * q]; });
        const side = (pts) => b.add(limbGeometry(pts.map(([u, v]) => [sx + e * 0.12, sy + v, f + 1.15 + u]), [0.05, 0.05], { sides: 6, segs: pts.length * 3 }), col, { glow: true });
        if (k === 0) { side([[-0.42, 0.18], [-0.36, -0.36], [0.2, -0.36], [0.28, 0.18], [-0.42, 0.18]]); side([[0.27, 0.08], [0.52, 0.02], [0.24, -0.22]]); side([[-0.18, 0.34], [-0.08, 0.48], [-0.16, 0.62]]); } else if (k === 1) side(ring(0.46, 5, 0.34, Math.PI / 2)); else if (k === 2) { side([[-0.5, 0], [-0.1, 0.3], [0.34, 0], [-0.1, -0.3], [-0.5, 0]]); side([[0.34, 0], [0.62, 0.24], [0.62, -0.24], [0.34, 0]]); } else { side(ring(0.44, 6, 0.24)); side(ring(0.15, 1, 0)); }
      }
      const g = glowSprite(col, 3.4, 0.38), a = ry; g.position.set(x + Math.cos(a) * sx + Math.sin(a) * (f + 1.15), sy, z - Math.sin(a) * sx + Math.cos(a) * (f + 1.15)); group.add(g);
    }
    for (let k = 0; k < n; k++) {
      const wx = (k - (n - 1) / 2) * (w / n);
      if (k === door) {
        b.add(G.box, trim, { p: [wx, 1.65, f], s: [1.75, 3.1, 0.34], sharp: true, tex: 'stone' }).add(G.box, shutter || '#4d7a72', { p: [wx, 1.5, f + 0.14], s: [1.3, 2.7, 0.16], sharp: true, tex: 'wood' }).add(G.box, '#8fc0d8', { p: [wx, 2.15, f + 0.24], s: [0.8, 0.95, 0.05], sharp: true, tex: 'plain' }).add(G.ball, '#e8c25a', { p: [wx + 0.46, 1.45, f + 0.28], s: 0.08 });
        b.add(G.box, '#b5a893', { p: [wx, 0.2, f + 0.6], s: [2.2, 0.34, 1.1], tex: 'stone' });
      } else {
        pane(wx, 2, f, w / n - 1.1, 2, { frame: shutter || '#4d7a72', lit: true });
        for (let j = 0; near && j < 4; j++) b.add(rng.pick([G.ball, G.cyl, G.box]), rng.pick(['#e8a05a', '#d86a6a', '#f2d88a', '#7fb08a']), { p: [wx - 0.7 + j * 0.45, 1.3, f + 0.2], s: [0.15, 0.17, 0.08], sharp: true });
      }
    }
    if (awning) { const c = 14; for (let k = 0; k < c; k++) { const ax = (k - (c - 1) / 2) * ((w - 0.8) / c), col = k % 2 ? '#fdf8ee' : awning, aw = (w - 0.8) / c; b.add(G.box, col, { p: [ax, 3.52, f + 0.86], r: [0.42, 0, 0], s: [aw, 0.09, 1.9], sharp: true, tex: 'plain', shade: 0 }).add(G.cyl, col, { p: [ax, 3.02, f + 1.72], r: [Math.PI / 2, 0, 0], s: [aw / 2, 0.07, 0.24], shade: 0 }); } }
    b.at();
  };
  const walls = ['#f0c98a', '#e9a98c', '#f3e0b8', '#a9c9c4', '#e8b8a8', '#cfd8b0', '#f1d3a0', '#b9c4dc'], roofs = ['#c4644a', '#a85644', '#5f7f94', '#b8704c'], shut = ['#3f7f78', '#6b8f5a', '#4f6f9c', '#a8504a', '#7a5a8a'], awn = ['#e0604f', '#3f93a8', '#e6a93c', '#5f9a5a'];
  // frente da praça
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU + 0.17, [x, z] = polar(a, 47);
    if (i === 4 || i === 13 || Math.abs(x) < 7.5 || [2, 7, 11, 16].includes(i)) continue; // vãos: torre, estufa e ruas
    house(x, z, -a - Math.PI / 2, { w: rng.range(12.4, 14.4), d: rng.range(9, 11), floors: 2 + Math.floor(rng() * 3), wall: walls[i % 8], roof: roofs[i % 4], shutter: shut[i % 5], awning: i % 3 ? awn[i % 4] : null, brick: i % 5 === 2, near: true });
  }
  const streets = [2, 7, 11, 16].map((i) => (i / 18) * TAU + 0.17);
  for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU + 0.05, [x, z] = polar(a, 70 + (i % 3) * 7); if (streets.some((q) => Math.abs(Math.atan2(Math.sin(q - a), Math.cos(q - a))) < 0.3)) continue; house(x, z, -a - Math.PI / 2, { w: rng.range(13, 17), d: rng.range(10, 13), floors: 4 + Math.floor(rng() * 3), wall: walls[(i * 3) % 8], roof: roofs[(i + 1) % 4], shutter: null, awning: null, brick: i % 4 === 1 }); }
  const inStreet = (a, d) => streets.some((q) => Math.abs(Math.atan2(Math.sin(q - a), Math.cos(q - a))) < d);
  // ruas que saem da praça, com casas dos dois lados, calçadas e arco ao fundo
  streets.forEach((a, n) => {
    const c = Math.cos(a), sn = Math.sin(a), at = (d, u, y = 0) => [c * d - sn * u, y, sn * d + c * u], ry = -a - Math.PI / 2;
    b.add(G.box, '#7f868e', { p: at(75, 0, 0.1), r: [0, ry, 0], s: [7.6, 0.2, 78], sharp: true, tex: 'blocks', shade: 0 });
    for (const e of [-1, 1]) {
      b.add(G.box, '#c9baa2', { p: at(76, e * 5, 0.2), r: [0, ry, 0], s: [2.6, 0.36, 74], sharp: true, tex: 'stone', shade: 0 });
      for (let k = 0; k < 4; k++) { const [x, , z] = at(59 + k * 13.4, e * 11.4); house(x, z, ry + (e > 0 ? -Math.PI / 2 : Math.PI / 2), { w: 12.4, d: 9.6, floors: 2 + ((k + n) % 3), wall: walls[(k * 3 + n + (e > 0 ? 1 : 4)) % 8], roof: roofs[(k + n) % 4], shutter: shut[(k + n) % 5], awning: k < 2 ? awn[(k + n + (e > 0 ? 0 : 2)) % 4] : null, brick: (k + n) % 4 === 3, near: k < 2 }); }
      for (let k = 0; k < 4; k++) { const [x, y, z] = at(48 + k * 15, e * 4.3, 0.36); b.add(G.taper, '#38505a', { p: [x, y + 2.1, z], s: [0.11, 4.2, 0.11] }).add(G.ball, '#fff3cc', { p: [x, y + 4.4, z], s: [0.28, 0.34, 0.28], glow: true }).add(G.cone, '#38505a', { p: [x, y + 4.78, z], s: [0.32, 0.22, 0.32] }); }
    }
    for (let k = -3; k <= 3; k++) b.add(G.box, '#f4efe2', { p: at(39.4, k * 1.06, 0.21), r: [0, ry, 0], s: [0.62, 0.05, 2.6], sharp: true, shade: 0 });
    // varal entre as fachadas
    const w0 = at(66, -6.5, 8.6), w1 = at(66, 6.5, 8.6), wm = at(66, 0, 7.8); b.add(limbGeometry([w0, wm, w1], [0.025, 0.025], { sides: 5, segs: 10 }), '#ffffff');
    for (let k = -4; k <= 4; k++) b.add(G.box, rng.pick(['#e8604f', '#fdf8ee', '#7fb4c9', '#f2c65a']), { p: at(66, k * 1.25, 7.35 + Math.abs(k) * 0.09), r: [0, ry, 0], s: [0.8, k % 2 ? 1.1 : 0.75, 0.04], sharp: true, shade: 0.05 });
    // arco no fim da rua
    for (const e of [-1, 1]) b.add(G.box, '#d9c6a2', { p: at(113, e * 6, 5), r: [0, ry, 0], s: [4.4, 11, 4], sharp: true, tex: 'blocks' });
    for (let k = 0; k < 9; k++) { const q = ((k + 0.5) / 9) * Math.PI; b.add(G.box, k % 2 ? '#e6d4b0' : '#cdb890', { p: at(113, Math.cos(q) * 4.6, 8 + Math.sin(q) * 4.6), r: aimed(0, ry, q - Math.PI / 2), s: [1.75, 1.6, 4], sharp: true, tex: 'stone' }); }
    b.add(G.box, '#d9c6a2', { p: at(113, 0, 14.4), r: [0, ry, 0], s: [17, 2.4, 4.2], sharp: true, tex: 'blocks' }).add(G.box, '#c4644a', { p: at(113, 0, 15.9), r: [0, ry, 0], s: [18, 0.7, 5.2], sharp: true, tex: 'tiles' });
    for (const [d, u, arm] of [[52, 5.2, 'talk'], [52.9, 5, 'rest'], [70, -5, 'hold']]) { const [x, , z] = at(d, u); person(b, rng, x, 0.38, z, u > 0 ? Math.PI / 2 - a + (arm === 'rest' ? Math.PI : 0) : rng() * TAU, { arms: arm }); }
  });
  // carros estacionados nas ruas e ponto de táxi
  streets.forEach((a, n) => { for (const [d, u] of [[50, 2.7], [63, -2.7]]) { const v = car(group, d < 55 ? {} : { taxi: false, body: ['#4f8fa0', '#c4584a', '#7f9a6a', '#d9cdb8'][n], roof: '#fbf4e2' }); v.root.position.set(Math.cos(a) * d - Math.sin(a) * u, 0.2, Math.sin(a) * d + Math.cos(a) * u); v.root.rotation.y = -a - Math.PI / 2 + (u > 0 ? Math.PI : 0); } });

  // torre do relógio, atrás do rival
  b.at(0, 0, -56, 0);
  for (const [y, w, hh, c, t] of [[4, 11, 8, '#b98a6a', 'blocks'], [15, 7.6, 14, '#e6cfa8', 'blocks'], [25, 8.4, 6.4, '#f0dcb8', 'stone'], [31, 6.2, 5.6, '#e6cfa8', 'stone']]) b.add(G.box, c, { p: [0, y, 0], s: [w, hh, w], sharp: true, tex: t }).add(G.box, '#fbf1dc', { p: [0, y + hh / 2, 0], s: [w + 0.9, 0.6, w + 0.9], sharp: true, tex: 'stone' });
  for (let q = 0; q < 4; q++) {
    const c = Math.cos(q * Math.PI / 2), n = Math.sin(q * Math.PI / 2), at = (r, y, u = 0) => [n * r + c * u, y, c * r - n * u], ry = q * Math.PI / 2;
    b.add(G.cyl, '#5f7f94', { p: at(4.2, 25), r: aimed(Math.PI / 2, ry, 0), s: [2.7, 0.3, 2.7] }).add(G.cyl, '#fff0c4', { p: at(4.32, 25), r: aimed(Math.PI / 2, ry, 0), s: [2.35, 0.3, 2.35], glow: true });
    for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; b.add(G.box, '#4a4a58', { p: at(4.5, 25 + Math.cos(a) * 1.95, Math.sin(a) * 1.95), r: aimed(0, ry, -a), s: [0.13, k % 3 ? 0.28 : 0.5, 0.06], sharp: true }); }
    b.add(G.box, '#4a4a58', { p: at(4.54, 25.55, -0.36), r: aimed(0, ry, 0.6), s: [0.17, 1.4, 0.06], sharp: true }).add(G.box, '#4a4a58', { p: at(4.56, 25.75, 0.48), r: aimed(0, ry, -0.55), s: [0.11, 1.9, 0.06], sharp: true });
    for (const u of [-1.5, 0, 1.5]) b.add(G.box, '#6f5a50', { p: at(3.12, 31, u), r: [0, ry, 0], s: [0.85, 3.2, 0.1], sharp: true });
    for (let k = 0; k < 3; k++) b.add(G.box, '#ffcf86', { p: at(3.82, 11 + k * 3.8), r: [0, ry, 0], s: [1.1, 2.2, 0.1], glow: true });
    b.add(G.cone, '#5f7f94', { p: at(3.6, 34.8, 3.6), s: [0.7, 2, 0.7] });
  }
  b.add(G.cone, '#5f7f94', { p: [0, 38.6, 0], r: [0, Math.PI / 4, 0], s: [4.4, 9, 4.4], tex: 'tiles' }).add(G.ball, '#f0c95a', { p: [0, 43.4, 0], s: 0.55 });
  // estufa de vidro, atrás do jogador
  b.at(0, 0, 52, Math.PI);
  b.add(G.box, '#a89a86', { p: [0, 0.7, 0], s: [22, 1.4, 11], sharp: true, tex: 'blocks' });
  for (let i = -5; i <= 5; i++) { const x = i * 2.1, pts = []; for (let k = 0; k <= 8; k++) { const t = Math.PI * (k / 8); pts.push([x, 1.4 + Math.sin(t) * 6.4, Math.cos(t) * 5.2]); } b.add(limbGeometry(pts, [0.13, 0.13], { sides: 7, segs: 20 }), '#f4f7f2', { tex: 'plain' }); if (i < 5) for (let k = 0; k < 4; k++) b.leaves.rosette(rng, k % 2 ? 'fern' : 'palm', x + 1, 1.6 + (k === 1 ? 2 : 0), -3 + k * 2, 2.2, '#4fa25a', 7, 0.8); }
  b.at();
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.2, 21, 28, 1, true, 0, Math.PI), new THREE.MeshLambertMaterial({ color: 0xbfe6ee, emissive: 0x9fd8a0, emissiveIntensity: 0.55, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false }));
  glass.rotation.set(0, 0, Math.PI / 2); glass.scale.set(1.23, 1, 1); glass.position.set(0, 1.4, 52); group.add(glass);

  // mobiliário urbano
  const lamps = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + 0.1, [x, z] = polar(a, 28.6); if (nearAxis(x, z, 5.5)) continue;
    b.at(x, 0, z, -a);
    if (i % 2) {
      b.add(G.cyl, '#38505a', { p: [0, 0.25, 0], s: [0.34, 0.5, 0.34] }).add(G.taper, '#38505a', { p: [0, 2.5, 0], s: [0.13, 4.6, 0.13] }).add(G.ball, '#38505a', { p: [0, 1.3, 0], s: 0.19 });
      for (const e of [-1, 1]) b.add(limbGeometry([[0, 4.3, 0], [0, 4.9, e * 0.5], [0, 4.7, e * 0.95]], [0.06, 0.045], { sides: 7, segs: 8 }), '#38505a').add(G.ball, '#fff3cc', { p: [0, 4.36, e * 0.95], s: [0.27, 0.33, 0.27], glow: true }).add(G.cone, '#38505a', { p: [0, 4.75, e * 0.95], s: [0.3, 0.22, 0.3] });
      b.add(G.cone, '#38505a', { p: [0, 4.95, 0], s: [0.12, 0.5, 0.12] });
      lamps.push([x, 4.4, z]);
    } else {
      b.add(G.cyl, '#b9a88e', { p: [0, 0.4, 0], s: [1.35, 0.8, 1.35], tex: 'blocks' }).add(G.cyl, '#5d4838', { p: [0, 0.8, 0], s: [1.15, 0.1, 1.15], tex: 'dirt' });
      leafyTree(b, rng, 0, 0.8, 0, rng.range(6.2, 7.6), rng.pick(['#5da64a', '#79b04a', '#4c9a58']), '#7a5a44', 0.9);
      for (let k = 0; k < 9; k++) b.add(G.ball, rng.pick(['#f06a80', '#ffd45e', '#ffffff']), { p: [Math.cos(k * 0.7) * 0.98, 0.92, Math.sin(k * 0.7) * 0.98], s: 0.14 });
    }
    b.at();
    // banco
    const [bx, bz] = polar(a + 0.196, 28.2); if (nearAxis(bx, bz, 6)) continue;
    b.at(bx, 0, bz, -a - 0.196 - Math.PI / 2); // de frente para a quadra
    for (let k = 0; k < 4; k++) b.add(G.box, '#b07a4a', { p: [0, 0.55, -0.24 + k * 0.17], s: [2.2, 0.07, 0.13], sharp: true, tex: 'wood' });
    for (let k = 0; k < 3; k++) b.add(G.box, '#b07a4a', { p: [0, 0.82 + k * 0.2, -0.36 - k * 0.03], s: [2.2, 0.14, 0.06], sharp: true, tex: 'wood' });
    for (const e of [-0.9, 0.9]) b.add(G.box, '#38505a', { p: [e, 0.27, 0], s: [0.09, 0.54, 0.6], sharp: true }).add(G.box, '#38505a', { p: [e, 0.8, -0.32], s: [0.09, 0.8, 0.09], sharp: true });
    if (i % 4 !== 2) { person(b, rng, -0.5, 0, 0.02, 0.15, { pose: 'sit', arms: rng.pick(['read', 'rest', 'drink']) }); if (i % 3) person(b, rng, 0.5, 0, 0.02, -0.3, { pose: 'sit', arms: rng.pick(['talk', 'rest']) }); }
    b.at();
  }
  // varais de bandeirinhas e lâmpadas entre os postes
  const bulb = new THREE.SphereGeometry(1, 8, 6);
  for (let i = 0; i < lamps.length; i++) {
    const p = lamps[i], q = lamps[(i + 1) % lamps.length]; if (Math.hypot(p[0] - q[0], p[2] - q[2]) > 16) continue;
    const mid = [(p[0] + q[0]) / 2, 5.1, (p[2] + q[2]) / 2], c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(p[0], 6, p[2]), new THREE.Vector3(mid[0], 4.4, mid[2]), new THREE.Vector3(q[0], 6, q[2])), ry = Math.atan2(-(q[2] - p[2]), q[0] - p[0]);
    for (const e of [p, q]) b.add(G.cyl6, '#38505a', { p: [e[0], 5.5, e[2]], s: [0.04, 1.1, 0.04] });
    b.add(limbGeometry([0, 0.25, 0.5, 0.75, 1].map((t) => c.getPoint(t).toArray()), [0.02, 0.02], { sides: 4, segs: 12 }), '#ffffff');
    for (let k = 1; k < 15; k++) { const v = c.getPoint(k / 15); b.add(G.cone, ['#e8604f', '#ffd45e', '#3f93a8', '#fdf8ee'][k % 4], { p: [v.x, v.y - 0.27, v.z], r: aimed(Math.PI, ry, 0), s: [0.24, 0.5, 0.02], shade: 0 }); }
    for (let k = 0; k < 15; k++) { const v = c.getPoint((k + 0.5) / 15); b.add(bulb, ['#ffe6a8', '#ffd07a', '#fff3d0'][k % 3], { p: [v.x, v.y - 0.1, v.z], s: 0.09, glow: true }); }
  }
  // mesas de café
  for (let i = 0; i < 12; i++) {
    const [x, z] = polar((i / 12) * TAU + 0.36, 37.6); if (Math.abs(x) < 7 || inStreet((i / 12) * TAU + 0.36, 0.2)) continue;
    b.at(x, 0.16, z, i);
    b.add(G.cyl, '#f5efe0', { p: [0, 0.78, 0], s: [0.62, 0.06, 0.62] }).add(G.cyl6, '#38505a', { p: [0, 0.4, 0], s: [0.05, 0.76, 0.05] }).add(G.cyl6, '#8a6a4c', { p: [0, 1.6, 0], s: [0.04, 2.6, 0.04] }).add(G.cone, awn[i % 4], { p: [0, 2.85, 0], s: [1.5, 0.6, 1.5], tex: 'plain' }).add(G.cyl, '#ffffff', { p: [0.2, 0.86, 0.1], s: [0.07, 0.1, 0.07] });
    for (const e of [-1, 1]) { b.add(G.cyl, '#d9a866', { p: [e * 1.05, 0.46, 0], s: [0.26, 0.06, 0.26] }).add(G.box, '#d9a866', { p: [e * 1.3, 0.85, 0], s: [0.05, 0.55, 0.44], sharp: true }); for (const g of [-0.18, 0.18]) for (const u of [-0.18, 0.18]) b.add(G.cyl6, '#38505a', { p: [e * 1.05 + g, 0.23, u], s: [0.022, 0.46, 0.022] }); }
    if (i % 3) for (const e of [-1, 1]) if (rng() < 0.8) person(b, rng, e * 1.08, -0.06, 0, e * -Math.PI / 2, { pose: 'sit', arms: e > 0 ? 'drink' : 'talk' });
    b.at();
  }
  // gente parada na praça, carrinho de frutas e pombos
  for (const [a, r, q] of [[0.55, 36.6, 0], [2.3, 36.8, 1], [3.72, 36.6, 0], [5.25, 36.7, 1]]) {
    const [x, z] = polar(a, r); b.at(x, 0.16, z, -a - Math.PI / 2);
    if (q) { person(b, rng, -0.55, 0, 0, Math.PI / 2, { arms: 'talk' }); person(b, rng, 0.55, 0, 0, -Math.PI / 2, { arms: 'rest' }); person(b, rng, 0, 0, -0.75, 0, { arms: 'hold', k: 0.78 }); }
    else {
      b.add(G.box, '#b07a4a', { p: [0, 0.85, 0], s: [2.3, 0.5, 1.1], tex: 'wood' });
      for (const e of [-0.75, 0.75]) { b.add(new THREE.TorusGeometry(0.4, 0.05, 8, 26), '#5a4030', { p: [e, 0.42, 0.62] }).add(new THREE.TorusGeometry(0.4, 0.05, 8, 26), '#5a4030', { p: [e, 0.42, -0.62] }); for (const f of [-0.5, 0.5]) b.add(G.cyl6, '#fdf8ee', { p: [e * 1.4, 1.75, f], s: [0.035, 1.7, 0.035] }); }
      for (let k = 0; k < 9; k++) b.add(G.box, k % 2 ? '#fdf8ee' : '#e0604f', { p: [-1.2 + k * 0.3, 2.62, 0], r: [0, 0, 0], s: [0.3, 0.07, 1.6], sharp: true, shade: 0 }).add(G.cyl, k % 2 ? '#fdf8ee' : '#e0604f', { p: [-1.2 + k * 0.3, 2.58, 0.8], r: [Math.PI / 2, 0, 0], s: [0.15, 0.05, 0.15] });
      for (let k = 0; k < 44; k++) b.add(G.ball, ['#e8604f', '#f2a93c', '#8fbf4a', '#8a4f8f'][Math.floor((k % 11) / 2.8)], { p: [-0.95 + (k % 11) * 0.19, 1.17 + Math.floor(k / 11) * 0.02, -0.38 + Math.floor(k / 11) * 0.25], s: 0.105 });
      person(b, rng, 0.2, 0, -1.2, 0, { arms: 'wave' }); person(b, rng, -0.7, 0, 1.5, Math.PI, { arms: 'hold' });
    }
    b.at();
  }
  for (let i = 0; i < 26; i++) { const [x, z] = polar(rng.pick([0.95, 2.05, 4.1, 5.4]) + rng.range(-0.05, 0.05), 27.4 + rng.range(-0.8, 0.8)); pigeon(b, rng, x, 0, z); }
  for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU, [x, z] = polar(a, 35.4); if (nearAxis(x, z, 6) || inStreet(a, 0.15)) continue; bush(b, rng, x, 0.3, z, 0.62, '#4f9a4a', i % 3 ? null : '#f7a8c8'); b.add(G.box, '#c9baa2', { p: [x, 0.3, z], r: [0, -a, 0], s: [0.9, 0.5, 2.6], tex: 'stone' }); }
  // luz dos postes: halos, poças no chão e alguns pontos de luz reais
  const spill = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, vertexShader: 'varying vec2 vU; void main(){ vU=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vU; void main(){ float d=length(vU)*2.; float a=pow(max(0.,1.-d),2.); gl_FragColor=vec4(vec3(1.,.66,.3)*a*.5,1.); }' });
  const pool = (x, y, z, q) => { const m = new THREE.Mesh(new THREE.CircleGeometry(q, 28), spill); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); group.add(m); };
  lamps.forEach(([x, y, z], i) => { const g = glowSprite('#ffcf86', 5.4, 0.5); g.position.set(x, y, z); group.add(g); pool(x, 0.05, z, 6.5); if (i % 2 === 0) { const l = new THREE.PointLight(0xffb45e, 90, 24, 1.7); l.position.set(x * 0.93, 4.6, z * 0.93); group.add(l); } });
  for (const a of streets) for (let k = 0; k < 4; k++) for (const e of [-1, 1]) { const d = 48 + k * 15, x = Math.cos(a) * d - Math.sin(a) * e * 4.3, z = Math.sin(a) * d + Math.cos(a) * e * 4.3, g = glowSprite('#ffcf86', 4.4, 0.45); g.position.set(x, 4.8, z); group.add(g); pool(x, 0.42, z, 4.6); }
  for (const [x, y, z, c, q] of [[0, 25, -50.5, '#fff0c4', 15], [0, 5, 48, '#b8f0a8', 22]]) { const g = glowSprite(c, q, 0.34); g.position.set(x, y, z); group.add(g); }
  // luzes da cidade alta, ao longe
  for (let i = 0; i < 260; i++) { const [x, z] = polar(rng() * TAU, rng.range(118, 146)); b.add(bulb, rng.pick(['#ffcf86', '#ffe6b0', '#9fc4ff', '#ff9a6a']), { p: [x, rng.range(1, 15) * rng(), z], s: rng.range(0.16, 0.34), glow: true }); }
  b.build(group);

  const tram = new THREE.Group(), t = new Batch('plain');
  t.add(G.box, '#3f8f8a', { p: [0, 1.25, 0], s: [2.3, 1.5, 7.4] }).add(G.box, '#fbf1da', { p: [0, 2.6, 0], s: [2.25, 1.4, 7.2] }).add(G.box, '#3f8f8a', { p: [0, 3.45, 0], s: [2.5, 0.35, 7.8] }).add(G.box, '#f0c95a', { p: [0, 1.95, 0], s: [2.36, 0.12, 7.46], sharp: true }).add(G.box, '#4a5560', { p: [0, 0.4, 0], s: [1.9, 0.5, 6.6] });
  for (const e of [-1, 1]) { for (let k = 0; k < 5; k++) t.add(G.box, '#ffdc98', { p: [e * 1.12, 2.65, -2.8 + k * 1.4], s: [0.08, 0.95, 1.1], glow: true }); t.add(G.box, '#ffdc98', { p: [0, 2.65, e * 3.6], s: [1.8, 0.95, 0.08], glow: true }).add(G.ball, '#fff3cc', { p: [0, 1.4, e * 3.72], s: 0.24, glow: true }); for (const k of [-2.2, 2.2]) t.add(G.cyl, '#39424c', { p: [e * 0.95, 0.34, k], r: [0, 0, Math.PI / 2], s: [0.34, 0.16, 0.34] }); }
  t.build(tram); group.add(tram);
  // trânsito: táxis e ciclistas dividem o anel do bonde; pedestres na calçada
  const traffic = [[1.55, car(group), 33.4], [3.75, car(group), 33.4], [0.85, cyclist(group, rng), 34], [2.6, cyclist(group, rng), 32.9], [4.7, cyclist(group, rng), 33.8]];
  const folks = Array.from({ length: 13 }, (_, i) => ({ w: walker(group, rng), a: (i / 13) * TAU + rng() * 0.3, d: i % 2 ? 1 : -1, r: i % 2 ? 39.9 : 39.1, v: rng.range(0.85, 1.15) }));
  // faróis: feixe e mancha de luz à frente de bonde e táxis
  const cone = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying float vZ; void main(){ vZ=uv.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float vZ; void main(){ gl_FragColor=vec4(vec3(1.,.9,.66)*.2*vZ*vZ,1.); }' });
  for (const [root, y, z] of [[tram, 1.4, 3.8], [traffic[0][1].root, 0.85, 2.3], [traffic[1][1].root, 0.85, 2.3]]) { const m = new THREE.Mesh(new THREE.ConeGeometry(1.7, 7.5, 18, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 3.75), cone); m.position.set(0, y, z); root.add(m); const g = glowSprite('#fff0c0', 2.6, 0.5); g.position.set(0, y, z + 0.1); root.add(g); const q = new THREE.Mesh(new THREE.CircleGeometry(3, 24), spill); q.rotation.x = -Math.PI / 2; q.scale.set(0.8, 1.6, 1); q.position.set(0, 0.06, z + 5); root.add(q); }
  const petals = motes(group, rng, { count: 130, colors: ['#ffd98a', '#ffe9b8', '#ffb87a'], size: 3.4, top: 15, speed: 0.35, sway: 1.6 });
  const sparks = fireworks(group, ['#ffd45e', '#ff8fa0', '#7fe6ff', '#c79bff']);
  s.tick.push((time, dt) => { sparks.update(dt); const a = time * 0.13; tram.position.set(Math.cos(a) * 33.4, 0, Math.sin(a) * 33.4); tram.rotation.y = -a; petals.update(time);
    for (const [o, v, r] of traffic) { const q = a + o; v.root.position.set(Math.cos(q) * r, 0, Math.sin(q) * r); v.root.rotation.y = -q; v.update(time); }
    for (const f of folks) { const q = f.a + f.d * time * 0.032 * f.v; f.w.root.position.set(Math.cos(q) * f.r, 0.16, Math.sin(q) * f.r); f.w.root.rotation.y = -q + (f.d > 0 ? 0 : Math.PI); f.w.update(time, f.v); } });
  return finish(s, { fog: 0x2a2f62, density: 0.0036, exposure: 1.12, barrier: 0x8fdcff, stone: '#b9a88e' }, { react(kind) { if (kind === 'ko') sparks.launch(16); else if (kind === 'special') sparks.launch(2); } });
}

// ================================================================= DESERTO
// Templo soterrado: colunata caída, guardiões de pedra e mesas ao fundo.
function buildDeserto(renderer) {
  const s = scene('deserto', 41, 'stone'), { group, rng, b } = s;
  addSky(group, { top: '#3a5a9c', mid: '#f0a56a', horizon: '#ffe0a0', bottom: '#d18a55', sun: '#fff0c0', sunDir: [0.6, 0.2, -0.78], sunPower: 1.2 });
  addLights(group, {
    hemi: [0xffe6c0, 0x9c5e3c, 1.35], sunColor: 0xffc98a, sunInt: 3.3, sunPos: [36, 30, -32],
    rimColor: 0xff9a6a, rimInt: 0.9, rimPos: [-26, 12, 22], fillColor: 0x93b4ff, fillInt: 0.4, fillPos: [-10, 9, 26],
  });
  battleFloor(group, renderer, rng, {
    base: '#d9ab6d', tex: 'stone', line: 'rgba(120,58,38,.72)', soft: 'rgba(120,58,38,.16)',
    paint(ctx, S, m, r) {
      // calçada circular do templo
      ctx.translate(S / 2, S / 2); ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(110,64,36,.5)';
      for (let k = 0; k < 9; k++) {
        const n = 10 + k * 6, r0 = k * 2.9 * m, r1 = (k + 1) * 2.9 * m;
        for (let i = 0; i < n; i++) { const a0 = (i / n) * TAU + k * 0.2, a1 = a0 + TAU / n; ctx.fillStyle = r.pick(['#d7a869', '#cf9c5d', '#e2b67a', '#c99355']); ctx.beginPath(); ctx.arc(0, 0, r1, a0, a1); ctx.arc(0, 0, r0, a1, a0, true); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      cracks(ctx, S, r, 'rgba(90,48,28,.5)', 70, 4);
      blotches(ctx, S, r, ['rgba(240,205,145,.6)', 'rgba(232,190,126,.5)'], 60, 25, 130);
    },
  });
  const h = (x, z, r) => ramp(r, 38, 75) * (3 + wave(x, z, 1.1) * 5.5) * (1 - ramp(-z, 40, 56) * ramp(Math.abs(x), 44, 30)) + Math.sin(x * 0.5 + z * 0.22) * 0.07;
  terrain(group, { outer: 240, tex: 'sand', cliff: 'rock', cliffColor: '#b9794c', height: h, color: (x, z, y) => mix('#d2965a', '#f3cd8d', 0.45 + wave(x, z, 2) * 0.4 + y * 0.03) });
  // colunata
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU + 0.17, [x, z] = polar(a, 38);
    if (nearAxis(x, z, 5)) continue;
    const broken = i % 3 === 1;
    column(b, rng, x, h(x, z, 38) - 0.3, z, broken ? rng.range(1.8, 4.2) : 7.4, 0.95, { broken });
    if (broken) for (let k = 0; k < 2; k++) { const q = a + 0.1 + k * 0.07, [u, v] = polar(q, 40.5 + k * 1.5); b.add(G.cyl, '#d9a86c', { p: [u, h(u, v, 41) + 0.55, v], r: [Math.PI / 2, 0, q + k], s: [0.86, 1.7, 0.86], tex: 'stone' }); }
    // arquitrave ligando colunas inteiras vizinhas
    if (i % 3 === 2) { const [u, v] = polar(a + TAU / 36, 38); if (!nearAxis(u, v, 6)) b.add(G.box, '#c98f58', { p: [u, h(u, v, 38) + 10.75, v], r: [0, -a - TAU / 36 + Math.PI / 2, 0], s: [14.6, 1.2, 2], sharp: true, tex: 'blocks' }); }
  }
  // monumentos
  // quatro colossos, um em cada diagonal
  [[51, -28, (x, y, z, q) => tortoise(b, x, y, z, q, 1.12)], [-50, -28, (x, y, z, q) => guardian(b, rng, x, y, z, q, 1.12)], [52, 29, (x, y, z, q) => sunScarab(b, x, y, z, q, 1.1)], [-52, 29, (x, y, z, q) => collarLizard(b, x, y, z, q, 1.2)]].forEach(([x, z, build]) => build(x, h(x, z, Math.hypot(x, z)) - 0.6, z, Math.atan2(-x, -z)));
  temple(b, rng, 0, -1.2, -74, 0);
  arcade(b, rng, 0, h(0, 64, 64) - 2.6, 64, 0, 9);
  for (const [x, z] of [[17, -50], [-17, -50], [64, 0], [-64, 0]]) obelisk(b, rng, x, h(x, z, Math.hypot(x, z)) - 0.6, z, 13);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + 0.2, [x, z] = polar(a, rng.range(125, 185)), w = rng.range(12, 26), H = rng.range(18, 42);
    for (let k = 0; k < 3; k++) b.add(roughGeometry(new THREE.CylinderGeometry(0.93, 1.05, 1, 48, 5), 0.13), ['#a7583f', '#c4744c', '#dc9560'][k], { tex: 'rock', p: [x, H * (k + 0.5) / 3, z], r: [0, i + k * 0.3, 0], s: [w * (1 - k * 0.14), H / 3 + 0.2, w * (0.8 - k * 0.1)] });
  }
  for (let i = 0; i < 34; i++) {
    const r = rng.range(29, 72), [x, z] = polar(rng() * TAU, r); if (nearAxis(x, z, 4)) continue;
    const y = h(x, z, r);
    if (r > 41 && (Math.abs(x) < 12 || r > 60)) continue;
    if (i % 3 === 0) boulder(b, rng, x, y, z, rng.range(0.4, 1.5), '#b9794c');
  }
  // jardim de cactos: seis espécies, longe dos monumentos
  let planted = 0;
  for (let i = 0; i < 400 && planted < 62; i++) {
    const r = i < 160 ? rng.range(28.5, 36) : rng.range(41, 92), [x, z] = polar(rng() * TAU, r);
    if (nearAxis(x, z, 7) || (z < -40 && Math.abs(x) < 34) || (Math.abs(z - 64) < 6 && Math.abs(x) < 42) || [[51, -28], [-50, -28], [52, 29], [-52, 29], [64, 0], [-64, 0]].some(([u, v]) => Math.hypot(u - x, v - z) < 13)) continue;
    const kind = planted % 6, y = h(x, z, r), k = r < 37 ? rng.range(0.6, 0.85) : rng.range(0.9, 1.7);
    cactus(b, rng, kind, x, y, z, k); planted++;
    if (planted % 3 === 0) boulder(b, rng, x + 1.4 * k, y, z + 0.9 * k, rng.range(0.3, 0.8), '#b9794c');
  }
  b.build(group);
  const sand = motes(group, rng, { count: 300, colors: ['#ffe2ab', '#f0bd7a'], size: 3.6, top: 9, speed: 0.35, sway: 4, additive: false, opacity: 0.55 });
  s.tick.push((t) => sand.update(t));
  return finish(s, { fog: 0xf2bb80, density: 0.0042, exposure: 1.04, barrier: 0xffd08a, stone: '#b8824f' });
}

// ==================================================================== NEVE
// Lago congelado em um vale, com vila de luzes quentes e aurora.
function buildNeve(renderer) {
  const s = scene('neve', 53, 'wood'), { group, rng, b } = s;
  const sky = addNightSky(group, { stars: 620, aurora: true });
  // afasta o céu para trás da cordilheira
  sky.sky.scale.setScalar(3); sky.auroraMesh.scale.setScalar(3); sky.starField.scale.setScalar(3); sky.starField.material.size *= 3;
  addLights(group, {
    hemi: [0xcfe4ff, 0x4d6496, 1.75], sunColor: 0xd8e6ff, sunInt: 2.4, sunPos: [-30, 42, -24],
    rimColor: 0x6effc4, rimInt: 1.1, rimPos: [24, 16, -24], fillColor: 0xffb98a, fillInt: 0.5, fillPos: [16, 7, 28],
  });
  battleFloor(group, renderer, rng, {
    base: '#9ccbe6', tex: 'ice', line: 'rgba(38,84,140,.7)', soft: 'rgba(255,255,255,.34)',
    paint(ctx, S, m, r) {
      blotches(ctx, S, r, ['rgba(120,182,220,.5)', 'rgba(190,226,244,.5)', 'rgba(98,160,206,.35)'], 130, 50, 220);
      cracks(ctx, S, r, 'rgba(255,255,255,.85)', 130, 5); cracks(ctx, S, r, 'rgba(52,110,165,.4)', 60, 5);
      blotches(ctx, S, r, ['rgba(255,255,255,.7)'], 42, 20, 90);
    },
  });
  // vale entre encostas suaves e uma cordilheira contínua ao fundo
  const h = (x, z, r) => ramp(r, 27, 34) * 1.1 + ramp(r, 40, 80) * (4 + wave(x, z) * 4) + ramp(r, 84, 128) * 9 + ramp(r, 104, 178) * (10 + ridge(x * 0.013, z * 0.013) * 74) * (0.62 + 0.38 * Math.sin(Math.atan2(z, x) * 3 + 0.6)) - ramp(r, 205, 262) * 60;
  terrain(group, { tex: 'snow', cliff: 'rock', cliffColor: '#7288b0', outer: 262, rings: 170, segs: 440, height: (x, z, r) => (nearAxis(x, z, 5) && r < 34 ? 0.1 : h(x, z, r)), color: (x, z, y) => mix('#c3d5f2', '#fbfdff', 0.6 + wave(x, z, 2) * 0.3) });
  // agulhas de gelo
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * TAU + 0.1, r = rng.range(33, 38), [x, z] = polar(a, r); if (nearAxis(x, z, 5.5)) continue;
    const q = rng.range(1, 3.4);
    for (let k = 0; k < 3; k++) b.add(G.crystal, mix('#8fd0f2', '#e6f8ff', rng()), { p: [x + rng.range(-1, 1), 0.2, z + rng.range(-1, 1)], r: [rng.range(-0.35, 0.35), rng() * 3, rng.range(-0.35, 0.35)], s: [0.5, q * rng.range(0.5, 1), 0.5], shade: 0.3 });
  }
  for (let i = 0; i < 118; i++) { const r = rng.range(42, 104), a = rng() * TAU, [x, z] = polar(a, r); if (nearAxis(x, z, 8) || [[0.32, 48], [0.72, 53], [2.42, 48], [2.84, 54], [3.62, 49], [4.02, 55], [5.52, 50], [5.98, 54], [0.98, 66], [2.12, 67], [5.2, 68]].some(([q, w]) => { const [u, v] = polar(q, w); return Math.hypot(u - x, v - z) < 9 || (Math.abs(Math.atan2(Math.sin(q - a), Math.cos(q - a))) < 0.11 && r < w); })) continue; pine(b, rng, x, h(x, z, r) - 0.4, z, rng.range(6, 13), '#2f6a6a', '#4d3a3a', '#f3f8ff'); }
  // vila: chalés em volta do lago, com cercas, trilhas de lampiões e capela
  const smokes = [], homes = [[0.32, 48], [0.72, 53], [2.42, 48], [2.84, 54], [3.62, 49], [4.02, 55], [5.52, 50], [5.98, 54], [0.98, 66], [2.12, 67], [5.2, 68]];
  homes.forEach(([a, r], i) => {
    const [x, z] = polar(a, r), y = h(x, z, r) - 0.15, ry = -a - Math.PI / 2;
    chalet(b, rng, x, y, z, ry, { two: i % 3 !== 1, w: rng.range(7, 8.4), d: rng.range(6.8, 8), log: rng.pick(['#94603f', '#8a5238', '#a5714a', '#7d4f3c']), shutter: rng.pick(['#3f7f78', '#a8504a', '#4f6f9c', '#6b8f5a']) });
    const c = Math.cos(a), n = Math.sin(a), g = glowSprite('#ffb45c', 8, 0.24); g.position.set(x - c * 5, y + 2.4, z - n * 5); group.add(g);
    // fumaça da chaminé
    const sm = new THREE.Group(); sm.position.set(x + n * 2 + c * 1.5, y + (i % 3 !== 1 ? 12 : 9.6), z - c * 2 + n * 1.5); group.add(sm);
    smokes.push(motes(sm, rng, { count: 16, colors: ['#dfe7f4', '#c4d0e4'], size: 34, area: 0.35, top: 6, speed: 0.75, sway: 0.6, additive: false, opacity: 0.26 }));
    // cerca da frente
    for (let k = -5; k <= 5; k++) { if (Math.abs(k) < 2) continue; const u = k * 1.05, fx = x - c * 7.6 - n * u, fz = z - n * 7.6 + c * u, fy = h(fx, fz, Math.hypot(fx, fz)); b.add(G.box, '#7a5440', { p: [fx, fy + 0.45, fz], r: [0, ry, 0], s: [0.17, 1.3, 0.17], sharp: true }).add(G.ball, '#f7fbff', { p: [fx, fy + 1.13, fz], s: [0.17, 0.1, 0.17], tex: 'snow' }); if (k !== -2 && k !== 5) for (const q of [0.45, 0.85]) b.add(G.box, '#8d6249', { p: [fx - n * 0.52, fy + q, fz + c * 0.52], r: [0, ry, 0], s: [1.1, 0.13, 0.08], sharp: true }); }
    for (const e of [-1, 1]) { const lx = x - c * 9.4 - n * e * 1.9, lz = z - n * 9.4 + c * e * 1.9, ly = h(lx, lz, Math.hypot(lx, lz)); b.add(G.cyl6, '#4a3a34', { p: [lx, ly + 1.1, lz], s: [0.09, 2.4, 0.09] }).add(G.box, '#ffdf9a', { p: [lx, ly + 2.45, lz], s: [0.3, 0.42, 0.3], glow: true }).add(G.cone, '#4a3a34', { p: [lx, ly + 2.8, lz], s: [0.34, 0.28, 0.34] }).add(G.ball, '#f7fbff', { p: [lx, ly + 2.92, lz], s: [0.24, 0.1, 0.24], tex: 'snow' }); }
  });
  // capela com campanário, atrás do rival
  { const y = h(0, -56, 56) - 0.2; chalet(b, rng, 0, y, -60, 0, { w: 9, d: 12, log: '#a9b2c4', trim: '#f3ead6', shutter: '#4f6f9c' });
    b.at(0, y, -52.6, 0); b.add(G.box, '#a4acbc', { p: [0, 6.4, -2.4], s: [3.8, 15, 3.8], sharp: true, tex: 'blocks' }).add(G.box, '#f3ead6', { p: [0, 14, -2.4], s: [4.4, 0.4, 4.4], sharp: true });
    for (const e of [-1, 1]) for (const g of [-1, 1]) b.add(G.box, '#7a5440', { p: [e * 1.5, 15.4, -2.4 + g * 1.5], s: [0.34, 2.6, 0.34], sharp: true });
    b.add(new THREE.LatheGeometry([[0.02, 0.95], [0.3, 0.9], [0.42, 0.5], [0.52, 0.2], [0.72, 0]].map(([q, w]) => new THREE.Vector2(q, w)), 24), '#d9a94a', { p: [0, 15, -2.4] }).add(G.cone, '#6f7f9c', { p: [0, 19.4, -2.4], r: [0, Math.PI / 4, 0], s: [3.3, 5.6, 3.3], tex: 'tiles', cap: { color: '#f7fbff', from: 0.3 } }).add(G.ball, '#e8c25a', { p: [0, 22.4, -2.4], s: 0.3 }); b.at(); }
  b.build(group);
  const snow = motes(group, rng, { count: 620, colors: ['#ffffff', '#dcecff'], size: 5, top: 24, speed: -2.1, sway: 1.1, additive: false });
  s.tick.push((t) => { sky.update(t); snow.update(t); for (const m of smokes) m.update(t); });
  return finish(s, { fog: 0x54709f, density: 0.0038, exposure: 1.12, barrier: 0xa8f0ff, stone: '#7f9cc4' });
}

// ================================================================= CAVERNA
// Interior de um geodo: paredões em terraços, cristais acesos, cascatas,
// lago subterrâneo e ponte de trilhos.
function buildCaverna(renderer) {
  const s = scene('caverna', 67, 'rock'), { group, rng, b } = s;
  addLights(group, {
    hemi: [0xb4b8e4, 0x5a4a66, 2.5], sunColor: 0xffe6c4, sunInt: 2.5, sunPos: [-18, 40, -10],
    rimColor: 0x3fe0cc, rimInt: 1.5, rimPos: [30, 8, -18], fillColor: 0xd07ad0, fillInt: 0.8, fillPos: [-26, 6, 22],
  });
  battleFloor(group, renderer, rng, {
    base: '#8a7a78', line: 'rgba(150,250,230,.6)', soft: 'rgba(130,255,226,.12)', tex: 'dirt',
    paint(ctx, S, m, r) {
      blotches(ctx, S, r, ['rgba(166,144,122,.5)', 'rgba(74,62,86,.5)', 'rgba(120,104,112,.5)'], 140, 70, 260);
      cracks(ctx, S, r, 'rgba(36,26,44,.5)', 80, 5);
      blotches(ctx, S, r, ['rgba(70,200,190,.2)'], 26, 50, 130);
    },
  });
  // abóbada: esfera deformada em várias escalas
  const shell = new THREE.SphereGeometry(1, 150, 80), p = shell.attributes.position, v = new THREE.Vector3(), col = [], tp = [];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const q = Math.sin(v.x * 7 + v.y * 5) * Math.cos(v.z * 6 - v.y * 4) * 0.05 + Math.abs(Math.sin(v.x * 17 + v.z * 13) * Math.cos(v.y * 19)) * 0.035 + Math.sin(v.x * 41 + v.y * 37) * Math.cos(v.z * 39) * 0.009, k = 1 - q;
    p.setXYZ(i, v.x * 92 * k, v.y * 46 * k, v.z * 92 * k); tp.push(v.x * 92 * k, v.y * 46 * k, v.z * 92 * k);
    const c = new THREE.Color(mix('#5b5068', '#83748a', 0.5 + q * 5)).multiplyScalar(0.75 + 0.6 * Math.max(0, 1 - Math.max(0, v.y) * 1.1)); col.push(c.r, c.g, c.b);
  }
  shell.computeVertexNormals();
  shell.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); shell.setAttribute('tpos', new THREE.Float32BufferAttribute(tp, 3)); shell.setAttribute('tnor', shell.attributes.normal.clone());
  const dome = new THREE.Mesh(shell, paintMaterial('rock', { side: THREE.BackSide, rim: 0 })); dome.position.y = 2; group.add(dome);

  // lago de um lado; terraços de rocha do outro
  const lakeAt = (x, z) => ramp(x + wave(x, z, 1.4) * 5, 20, 27);
  const h0 = (x, z, r) => {
    const l = lakeAt(x, z) * ramp(r, 30, 36), up = (ramp(r, 33, 34.6) * 2.6 + ramp(r, 43, 44.8) * 3.4 + ramp(r, 55, 57) * 4.2 + ramp(r, 68, 86) * 16) * (0.9 + wave(x, z, 1.7) * 0.22);
    return (nearAxis(x, z, 6) && r < 41 ? 0 : up * (1 - l)) - l * 3.4 + ramp(r, 78, 90) * l * 20 + wave(x, z, 4) * 0.14;
  };
  // galerias: { x, y, z, ry, w, H, depth, rails }; ry aponta a boca para fora
  const edge = (dir) => { let x = 40; while (x < 68 && h0(dir * x, -50, Math.hypot(x, 50)) < 12.5) x += 0.5; return x; };
  const L = edge(-1), R = edge(1), galleries = [
    { x: -L, y: 10.1, z: -50, ry: Math.PI / 2, w: 6, H: 6, depth: 11 }, { x: R, y: 10.1, z: -50, ry: -Math.PI / 2, w: 6, H: 6, depth: 11 },
    ...[-1, 1].map((e) => ({ x: 0, y: h0(0, e * 42.5, 42.5), z: e * 46, ry: e > 0 ? Math.PI : 0, w: 6.4, H: 7, depth: 10, rails: true })),
    ...[[2.35, 56.6, 4.2, 4.8], [3.05, 44.6, 3.8, 4.2], [3.75, 56.6, 4.6, 5], [1.95, 44.6, 3.6, 4]].map(([a, r, w, H]) => { const [x, z] = polar(a, r), [u, v] = polar(a, r - 2.6); return { x, y: h0(u, v, r - 2.6), z, ry: -a - Math.PI / 2, w, H, depth: 7 }; }),
  ];
  // o relevo é escavado dentro de cada galeria
  const h = (x, z, r) => {
    let y = h0(x, z, r);
    for (const q of galleries) { const dx = x - q.x, dz = z - q.z, c = Math.cos(q.ry), n = Math.sin(q.ry), u = dx * c - dz * n, v = dx * n + dz * c; if (Math.abs(u) < q.w * 0.95 && v > -q.depth - 1.5 && v < 3) y = Math.min(y, q.y - 0.35); }
    return y;
  };
  terrain(group, { outer: 94, height: h, tex: 'dirt', cliff: 'rock', cliffColor: '#8a7c86', color: (x, z, y) => mix(mix('#6f6266', '#a08e80', 0.5 + wave(x, z, 3) * 0.45), '#3f6f78', ramp(y, -0.5, -2.4) * 0.8) });
  const lake = water(group, { deep: '#12566e', shallow: '#2fa8a8', foam: '#c8fff2', horizon: '#263a52', y: -1.15, radius: 88, fade: 120 });

  // rochedos sobre as bordas dos terraços
  for (let i = 0; i < 150; i++) {
    const ring = [33.6, 43.8, 56, 66][i % 4], [x, z] = polar(rng() * TAU, ring + rng.range(-1.2, 2)), r = Math.hypot(x, z);
    if (nearAxis(x, z, 6.5) || galleries.some((q) => Math.hypot(q.x + Math.sin(q.ry) * 3 - x, q.z + Math.cos(q.ry) * 3 - z) < q.w + 3)) continue;
    const big = i % 5 === 0 && ring > 34, q = big ? rng.range(2.4, 4.2) : rng.range(0.6, 1.7);
    boulder(b, rng, x, h(x, z, r) - q * 0.2, z, q, rng.pick(['#8d8088', '#7a6f7e', '#9a8b86']), big ? rng.range(1.3, 1.9) : 1);
    if (big) boulder(b, rng, x + q * 0.9, h(x + q * 0.9, z, Math.hypot(x + q * 0.9, z)) - 0.3, z + q * 0.5, q * 0.5, '#8d8088', 1.4);
  }
  // colunas que ligam chão e teto, e estalactites
  for (let i = 0; i < 10; i++) {
    const [x, z] = polar(i * 0.63 + 0.25, rng.range(60, 72)), y = h(x, z, Math.hypot(x, z)), q = rng.range(2.4, 4);
    b.add(limbGeometry([[x, y - 2, z], [x + 0.6, y + 9, z], [x - 0.5, y + 19, z + 0.6], [x, 42, z]], [q * 1.7, q * 0.9, q * 0.8, q * 2], { sides: 30, segs: 34 }), '#857887', { tex: 'rock', shade: 0.4 });
  }
  for (let i = 0; i < 120; i++) { const r = rng.range(12, 80), [x, z] = polar(rng() * TAU, r), H = rng.range(3, 13), y = 1 + 45 * Math.sqrt(Math.max(0, 1 - (r / 92) ** 2)), q = H * 0.11; b.add(limbGeometry([[x, y + 2, z], [x, y - H * 0.4, z], [x + 0.1, y - H, z]], [q * 1.8, q * 0.75, 0.05], { sides: 11, segs: 12 }), mix('#5f546e', '#85788a', rng()), { shade: 0 }); }
  // drusas de cristal
  const hues = ['#4fe6d4', '#e87ad0', '#8f86f2', '#f2c46a'];
  for (let i = 0; i < 26; i++) {
    const near = i % 3 === 0, a = (i / 26) * TAU + 0.1, r = near ? rng.range(30, 32) : rng.range(45, 66), [x, z] = polar(a, r); if (nearAxis(x, z, 6)) continue;
    const y = Math.max(-1.6, h(x, z, r)), H = near ? rng.range(0.9, 1.7) : rng.range(3.5, 8), hue = hues[i % 4];
    boulder(b, rng, x, y - H * 0.1, z, H * 0.32, '#7a6f7e');
    for (let k = 0; k < 9; k++) { const q = k * 2.4, t = k ? rng.range(0.25, 0.75) : 0.05, d = k ? H * 0.12 : 0; b.add(G.crystal, mix(hue, '#ffffff', rng.range(0, 0.4)), { p: [x + Math.cos(q) * d, y, z + Math.sin(q) * d], r: [Math.sin(q) * t, q, -Math.cos(q) * t], s: [H * rng.range(0.06, 0.1), H * (k ? rng.range(0.2, 0.42) : 0.55), H * rng.range(0.06, 0.1)], shade: 0.55 }); }
    const g = glowSprite(hue, H * 2.8, 0.3); g.position.set(x, y + H * 0.5, z); group.add(g);
    if (i % 6 === 0) { const l = new THREE.PointLight(hue, 90, 26, 1.8); l.position.set(x * 0.94, y + 3, z * 0.94); group.add(l); }
  }
  // cogumelos luminosos e samambaias pálidas
  for (let i = 0; i < 60; i++) {
    const r = rng.range(28, 60), [x, z] = polar(rng() * TAU, r), y = h(x, z, r); if (nearAxis(x, z, 5) || y < -0.6) continue;
    if (i % 2) b.leaves.rosette(rng, 'fern', x, y, z, rng.range(0.8, 1.6), '#4f9a8c', 9, 0.95);
    else { const q = rng.range(0.3, 0.9); b.add(limbGeometry([[x, y - 0.1, z], [x + 0.1, y + q, z], [x + 0.05, y + q * 1.9, z]], [q * 0.2, q * 0.13, q * 0.16], { sides: 10, segs: 7 }), '#d9d2e4', { tex: 'plain' }).add(new THREE.SphereGeometry(1, 20, 10, 0, TAU, 0, 1.7), '#8ff2e0', { p: [x + 0.05, y + q * 1.8, z], s: [q * 0.8, q * 0.6, q * 0.8], glow: true }); const g = glowSprite('#6ff0dc', q * 4, 0.28); g.position.set(x, y + q * 1.8, z); group.add(g); }
  }
  // ponte de trilhos
  const ties = ['#8d6a50', '#7a5a44', '#9a765a'];
  const n0 = -Math.ceil((L + 7) / 2.1), n1 = Math.ceil((R + 7) / 2.1), mid = (R - L) / 2, span = R + L + 15;
  const lamp = (x, y, z) => { const g = glowSprite('#ffc06a', 3.4, 0.42); g.position.set(x, y, z); group.add(g); };
  for (let i = n0; i <= n1; i++) {
    b.add(G.box, ties[(i - n0) % 3], { p: [i * 2.1, 10, -50], r: [0, rng.range(-0.03, 0.03), 0], s: [1.5, 0.3, 4.2], tex: 'wood' });
    const x = i * 2.1, y = Math.min(9, Math.max(-3, h(x, -50, Math.hypot(x, 50)))) - 1, H = 10 - y;
    if (i % 5 === 0 && H > 1.8) { for (const e of [-1, 1]) b.add(G.cyl6, '#6e5140', { p: [x, y + H / 2, -50 + e * 1.8], r: [e * -0.04, 0, 0], s: [0.3, H, 0.3], tex: 'bark' }); if (H > 4) for (const e of [-1, 1]) b.add(G.box, '#7a5a44', { p: [x, y + H * 0.6, -50], r: [e * 0.62, 0, 0], s: [0.3, 0.3, 5.2], tex: 'wood' }); }
  }
  for (const e of [-1, 1]) b.add(G.box, '#a8a4b4', { p: [mid, 10.3, -50 + e * 1.1], s: [span, 0.24, 0.2], sharp: true, tex: 'plain' }).add(G.box, '#7a5a44', { p: [mid, 9.6, -50 + e * 1.5], s: [span, 0.5, 0.4], sharp: true, tex: 'wood' });
  for (const q of galleries) tunnel(b, rng, q.x, q.y - 0.05, q.z, q.ry, { ...q, lamp });
  // maciço que recebe o túnel do lado do lago
  for (let i = 0; i < 13; i++) { const a = -0.35 + (i / 12) * (Math.PI + 0.7); boulder(b, rng, R + 5.5 + (i % 3), 11.5 + Math.sin(a) * 10.5, -50 + Math.cos(a) * 11.5, 4.4, rng.pick(['#8d8088', '#7a6f7e', '#9a8b86']), 1.1); }
  for (let i = 0; i < 12; i++) boulder(b, rng, R + 4 + (i % 2) * 3, -3 + (i % 3) * 3.2, -50 + (i - 5.5) * 2, 3.6, rng.pick(['#8d8088', '#7a6f7e']), 1);
  // cascatas: cada uma nasce em uma gruta no alto da parede
  const mouths = [[0.42, 5.6], [-0.46, 4.4], [-0.02, 7]].map(([a, w]) => ({ w, ...fallCliff(b, rng, a, w, { r: 79, top: 20 }) }));
  b.build(group);
  const falls = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: { value: 0 } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 vU; uniform float uTime; float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*4375.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
    void main(){ float a=n(vec2(vU.x*16.,vU.y*5.+uTime*2.6))*.6+n(vec2(vU.x*40.,vU.y*9.+uTime*4.))*.4; float e=smoothstep(0.,.16,vU.x)*smoothstep(1.,.84,vU.x); vec3 c=mix(vec3(.12,.5,.58),vec3(.82,1.,.97),smoothstep(.35,.8,a)+smoothstep(.12,0.,vU.y)*.5); gl_FragColor=vec4(c,e*(.5+a*.5));
    #include <colorspace_fragment>
    }` });
  const pool = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: falls.uniforms.uTime }, vertexShader: 'varying vec2 vU; void main(){ vU=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 vU; uniform float uTime; void main(){ float r=length(vU)*2., a=atan(vU.y,vU.x); float w=sin(r*26.-uTime*5.+sin(a*5.+uTime)*.8); float f=smoothstep(.5,.95,w)*smoothstep(1.,.35,r)+smoothstep(.42+.06*sin(a*9.+uTime*3.),.12,r); gl_FragColor=vec4(vec3(.86,1.,.98),clamp(f,0.,1.)*.8);
    #include <colorspace_fragment>
    }` });
  const mists = [];
  for (const { w, geometry, splash, pools } of mouths) {
    for (const [px, py, pz, q] of pools) { const m = new THREE.Mesh(new THREE.CircleGeometry(q, 40), new THREE.MeshLambertMaterial({ color: 0x4fd0cc, emissive: 0x1f7f80, transparent: true, opacity: 0.86 })); m.rotation.x = -Math.PI / 2; m.position.set(px, py, pz); group.add(m); }
    group.add(new THREE.Mesh(geometry, falls));
    const ring = new THREE.Mesh(new THREE.CircleGeometry(w * 0.76, 40), pool); ring.rotation.x = -Math.PI / 2; ring.position.set(splash[0], splash[1] + 0.12, splash[2]); group.add(ring);
    const spray = new THREE.Group(); spray.position.set(splash[0], -1.2, splash[2]); group.add(spray);
    mists.push(motes(spray, rng, { count: 90, colors: ['#ffffff', '#c8fff6'], size: 11, area: w * 0.62, top: 4.2, speed: 2.4, sway: 0.5, additive: false, opacity: 0.3 }));
    const g = glowSprite('#a8f0ec', w * 2.6, 0.3); g.position.set(splash[0] * 0.98, 1, splash[2] * 0.98); group.add(g);
  }
  const cart = new THREE.Group(), cb = new Batch('wood');
  for (let i = 0; i < 3; i++) { const x = i * 3.6; cb.add(G.box, '#7f6a5c', { p: [x, 11.5, -50], s: [2.8, 1.5, 2.2] }).add(G.box, '#b9b4c0', { p: [x, 12.2, -50], s: [3, 0.18, 2.4], sharp: true, tex: 'plain' }); for (const e of [-0.9, 0.9]) for (const f of [-1.1, 1.1]) cb.add(G.cyl, '#4a4454', { p: [x + e, 10.7, -50 + f], r: [Math.PI / 2, 0, 0], s: [0.36, 0.18, 0.36], tex: 'plain' }); for (let k = 0; k < 6; k++) cb.add(G.crystal, hues[(i + k) % 4], { p: [x - 0.9 + k * 0.36, 12, -50 + (k % 2 - 0.5) * 0.9], r: [k, k, 0.4], s: [0.2, 0.42, 0.2] }); }
  cb.build(cart); group.add(cart);
  const spores = motes(group, rng, { count: 260, colors: hues, size: 4.4, top: 20, speed: 0.4, sway: 1.3 });
  s.tick.push((t) => { lake.update(t); spores.update(t); for (const m of mists) m.update(t); falls.uniforms.uTime.value = t; cart.position.x = -L - 12 + ((t * 7) % (L + R + 20)); });
  return finish(s, { fog: 0x4a4a70, density: 0.0072, exposure: 1.2, barrier: 0x7dffe4, stone: '#8d8088' });
}

// =================================================================== PRAIA
// Arquipélago: ilha-arena, vilas de bangalôs, farol, arcos marinhos e veleiros.
function buildPraia(renderer) {
  const s = scene('praia', 79, 'stone'), { group, rng, b } = s;
  cloudSky(group, { top: '#2f86d8', mid: '#7fcdf0', horizon: '#e9f8ec', cover: 0.48 });
  addLights(group, {
    hemi: [0xf2fbff, 0x9a8a62, 1.55], sunColor: 0xfff2cc, sunInt: 3.1, sunPos: [-28, 44, -28],
    rimColor: 0x8fe8ff, rimInt: 0.8, rimPos: [28, 14, 24], fillColor: 0xffd7a8, fillInt: 0.35, fillPos: [0, 8, 30],
  });
  battleFloor(group, renderer, rng, {
    base: '#ecd29a', tex: 'sand', line: 'rgba(24,122,150,.75)', soft: 'rgba(255,255,255,.35)',
    paint(ctx, S, m, r) {
      blotches(ctx, S, r, ['rgba(250,232,186,.5)', 'rgba(214,178,118,.32)', 'rgba(244,214,154,.5)'], 180, 30, 170);
      ctx.strokeStyle = 'rgba(196,154,96,.3)'; ctx.lineWidth = 5;
      for (let y = 0; y < S; y += 34) { ctx.beginPath(); for (let x = 0; x <= S; x += 32) ctx.lineTo(x, y + Math.sin(x * 0.012 + y * 0.03) * 13); ctx.stroke(); }
    },
  });
  const h = (x, z, r) => (r < 36 ? wave(x, z, 2.2) * 0.35 + 0.1 : 0) - ramp(r, 33, 46) * 3.4;
  terrain(group, { outer: 62, rings: 60, tex: 'sand', height: h, color: (x, z, y) => (y < -0.45 ? '#cdb585' : mix('#e3c384', '#f8e6b4', 0.5 + wave(x, z, 3) * 0.4)) });
  // arquipélago: [x, z, raio, altura, tipo]
  const ISLES = [[-74, -58, 19, 9, 'vila'], [-108, -88, 24, 24, 'pico'], [78, -56, 15, 6, 'farol'], [112, -92, 26, 17, 'mata'], [10, -112, 22, 11, 'mata'], [-96, 20, 17, 7, 'vila'], [98, 24, 20, 13, 'mata'], [62, 88, 16, 6, 'vila'], [-58, 96, 21, 15, 'mata'], [0, 128, 24, 20, 'pico'], [-168, -20, 34, 40, 'pico'], [178, -40, 38, 48, 'pico'], [60, -190, 40, 44, 'pico'], [-90, -190, 34, 30, 'mata']];
  const sea = water(group, { deep: '#1674b0', shallow: '#4fd6cf', horizon: '#c9eef0', y: -0.75, isles: ISLES.slice(0, 10).map(([x, z, q]) => [x, z, q]) });

  const palm = (x, y, z, H) => {
    const lean = rng.range(0.12, 0.3), dir = rng() * TAU, pts = [[x, y - 0.3, z]]; let px = x, pz = z;
    for (let i = 0; i < 8; i++) { px += Math.cos(dir) * lean * (i / 7) * H * 0.12; pz += Math.sin(dir) * lean * (i / 7) * H * 0.12; pts.push([px, y + (i + 1) * H / 8, pz]); }
    b.add(limbGeometry(pts, [H * 0.046, H * 0.032, H * 0.027, H * 0.025, H * 0.027], { sides: 11, segs: 18, flare: 0.35 }), '#a87f56', { tex: 'bark', shade: 0.25 });
    b.leaves.rosette(rng, 'palm', px, y + H * 0.99, pz, H * 0.52, '#4fa548', 13, 1.15); b.leaves.rosette(rng, 'palm', px, y + H, pz, H * 0.42, '#7cc04e', 7, 0.55);
    for (let i = 0; i < 3; i++) b.add(G.ball, '#7a4f32', { p: [px + Math.cos(i * 2) * 0.4, y + H * 0.98, pz + Math.sin(i * 2) * 0.4], s: 0.33 });
  };
  for (let i = 0; i < 17; i++) { const r = rng.range(30, 34), [x, z] = polar((i / 17) * TAU + 0.1, r); if (!nearAxis(x, z, 5)) palm(x, -0.1, z, rng.range(7, 12)); }
  ISLES.forEach(([x, z, R, H, kind], i) => {
    const far = Math.hypot(x, z) > 150, at = island(b, rng, x, z, R, H, { rocky: H > 7 ? 1 : 0, seed: i + 1 }), inward = Math.atan2(-z, -x);
    // vegetação: palmeiras na orla, mata no alto
    const n = kind === 'farol' ? 5 : far ? 8 : kind === 'mata' ? 15 : 9;
    for (let k = 0; k < n; k++) { const [u, v] = polar((k / n) * TAU + i, R * rng.range(0.66, 0.8)); if (kind === 'vila' && Math.cos((k / n) * TAU + i - inward) > 0.55) continue; if (kind === 'farol' && Math.cos((k / n) * TAU + i - inward) > 0) continue; palm(x + u, at(x + u, z + v) - 0.2, z + v, rng.range(6, 10) * (far ? 1.3 : 1)); }
    for (let k = 0; k < (kind === 'mata' ? 13 : kind === 'pico' ? 8 : kind === 'farol' ? 0 : 4); k++) { const [u, v] = polar(rng() * TAU, R * rng.range(0.12, 0.55)); leafyTree(b, rng, x + u, at(x + u, z + v) - 0.4, z + v, rng.range(6, 9.5) * (far ? 1.6 : 1), rng.pick(['#4fa04c', '#6fb54e', '#3f9058']), '#7a5a44', far ? 0.4 : 0.6); }
    if (!far) for (let k = 0; k < 9; k++) { const [u, v] = polar(rng() * TAU, R * rng.range(0.45, 0.95)); if (k % 2) bush(b, rng, x + u, at(x + u, z + v), z + v, rng.range(0.7, 1.4), '#58a850', k % 4 === 1 ? rng.pick(['#ff7aa0', '#ffd45e']) : null); else boulder(b, rng, x + u, at(x + u, z + v) - 0.2, z + v, rng.range(0.7, 2), '#c4a07c'); }
    if (kind === 'vila') {
      // bangalôs voltados para a arena, ligados por passarela a um píer
      const shore = polar(inward, R * 0.86), pier = polar(inward, R + 11);
      boardwalk(b, rng, [x + shore[0], z + shore[1]], [x + pier[0], z + pier[1]]);
      const cap = polar(inward, R + 12.4); boardwalk(b, rng, [x + cap[0] - Math.sin(inward) * 4, z + cap[1] + Math.cos(inward) * 4], [x + cap[0] + Math.sin(inward) * 4, z + cap[1] - Math.cos(inward) * 4], 0.75, 3);
      person(b, rng, x + cap[0], 0.82, z + cap[1], inward + 1.9, { arms: 'wave' });
      [-0.62, 0, 0.62].forEach((o, k) => { const [u, v] = polar(inward + o, k === 1 ? R * 0.42 : R * 0.98), g = at(x + u, z + v), floor = Math.max(1.6, g + 1.7); bungalow(b, rng, x + u, floor, z + v, Math.PI / 2 - inward - o * 0.4, { legs: floor - g + 0.6, wall: ['#ecd6a6', '#e3c48e', '#f0dfba'][k], door: ['#3f8f9c', '#d9604f', '#e6a93c'][k] }); });
      for (let k = 0; k < 4; k++) { const [u, v] = polar(inward - 0.32 + k * 0.21, R * 0.74), g = at(x + u, z + v); b.add(G.cyl6, '#8f6b4b', { p: [x + u, g + 1.2, z + v], s: [0.08, 2.6, 0.08], tex: 'bark' }).add(G.ball, '#ffdf9a', { p: [x + u, g + 2.6, z + v], s: [0.2, 0.28, 0.2], glow: true }); }
    }
    if (kind === 'farol') lighthouse(b, rng, x, at(x, z) - 0.4, z);
  });
  seaArch(b, rng, -30, -92, 0.5, 0.95); seaArch(b, rng, 104, -14, 1.9, 0.62);
  // píer da ilha principal, com bangalôs sobre a água
  for (const [a, o] of [[0.62, 1], [2.52, -1]]) { const p = polar(a, 32.5), q = polar(a, 47), k = polar(a + o * 0.2, 50); boardwalk(b, rng, p, q); boardwalk(b, rng, q, k); bungalow(b, rng, ...((c) => [c[0], 1.5, c[1]])(polar(a - o * 0.13, 50.5)), -a - Math.PI / 2, { legs: 5, wall: '#ecd6a6', door: o > 0 ? '#d9604f' : '#3f8f9c' }); }
  for (let i = 0; i < 18; i++) { const r = rng.range(28, 33), [x, z] = polar(rng() * TAU, r); if (!nearAxis(x, z, 4)) boulder(b, rng, x, -0.1, z, rng.range(0.3, 0.9), rng.pick(['#d9b48e', '#f2a7a0', '#c9d6d0'])); }
  b.build(group);
  // veleiros navegam entre a ilha principal e o arquipélago
  const boats = [['#ff8a5c', '#3f8f9c', 0.4, 59], ['#ffd45e', '#d9604f', 2.1, 60.5], ['#ff6f91', '#4f6f9c', 3.7, 58], ['#7fd0c8', '#e6a93c', 5.2, 61]].map(([color, trim, a, r]) => ({ boat: sailboat(group, rng, { color, trim, crew: (q) => { person(q, rng, 0.5, 0.36, -2.9, 0, { pose: 'sit', arms: 'hold' }); person(q, rng, -0.55, 0.36, 1.6, Math.PI, { pose: 'sit', arms: 'talk' }); } }), a, r }));
  const spray = motes(group, rng, { count: 90, colors: ['#ffffff', '#fff3c4'], size: 3.5, top: 10, speed: 0.4, opacity: 0.6 });
  s.tick.push((t) => {
    sea.update(t); spray.update(t); sea.mesh.position.y = -0.75 + Math.sin(t * 0.8) * 0.08;
    for (const { boat, a, r } of boats) { const q = a + t * 0.012; boat.position.set(Math.cos(q) * r, -0.3 + Math.sin(t * 1.1 + a) * 0.25, Math.sin(q) * r); boat.rotation.set(Math.sin(t * 1.2 + a) * 0.025, -q, Math.sin(t * 0.9 + a) * 0.06); }
  });
  return finish(s, { fog: 0xc9eef0, density: 0.0022, exposure: 1.02, barrier: 0x7ff0ff, stone: '#d0a878' });
}

export const ARENA_BUILDERS = {
  estadio: buildEstadio, nave: buildNave, floresta: buildFloresta, cidade: buildCidade,
  deserto: buildDeserto, neve: buildNeve, caverna: buildCaverna, praia: buildPraia,
};
