// Estádio: coliseu com torcida. Desenho próprio, gerado por código. Também reúne
// efeitos e superfícies usados por outras arenas (fogos, chamas, faixas).
import * as THREE from 'three';
import { TRAINERS } from './trainers.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { addLights, addStars, glowSprite } from './world-kit.js';
import { G, TAU, WIND, battleFloor, cloudSky, finish, limbGeometry, mix, motes, polar, scene, seeded } from './arena-kit.js';
import { aimed, lathe } from './arena-builds.js';
import { person } from './arena-life.js';

// superfície de revolução livre: fn(t, a) → [x, y, z]
export function skin(n, m, fn, a0 = 0, a1 = TAU) {
  const pos = [], idx = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { pos.push(...fn(i / n, a0 + ((a1 - a0) * j) / m)); if (i < n && j < m) { const q = i * (m + 1) + j, w = q + m + 1; idx.push(q, q + 1, w, q + 1, w + 1, w); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// faixa entre dois círculos; a face visível fica para dentro (paredes) e para cima (pisos)
export const band = (r0, y0, r1, y1, a0 = 0, a1 = TAU, m = 128) => skin(1, m, (t, a) => { const r = r0 + (r1 - r0) * t; return [Math.cos(a) * r, y0 + (y1 - y0) * t, Math.sin(a) * r]; }, a0, a1);

// ---------------------------------------------------------------- efeitos
export function fireworks(group, colors) {
  const N = 130, r = seeded(77), dir = new Float32Array(N * 3), v = new THREE.Vector3(), pool = [];
  for (let i = 0; i < N; i++) { v.set(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).normalize().multiplyScalar(i % 4 ? r.range(0.88, 1) : r.range(0.4, 0.6)); dir.set([v.x, v.y, v.z], i * 3); }
  for (let k = 0; k < 7; k++) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(dir, 3));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 9 }, uR: { value: 12 }, uC: { value: new THREE.Color() } },
      vertexShader: 'uniform float uT,uR; varying float vA; void main(){ float k=1.-exp(-uT*2.6); vec3 p=position*uR*k; p.y-=uT*uT*2.1; vA=smoothstep(2.3,.7,uT)*step(uT,2.4)*(.65+.35*sin(uT*30.+position.x*40.)); vec4 mv=modelViewMatrix*vec4(p,1.); gl_PointSize=clamp(230./-mv.z,2.,13.); gl_Position=projectionMatrix*mv; }',
      fragmentShader: 'uniform vec3 uC; varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.0,d)*vA; if(a<.01)discard; gl_FragColor=vec4(mix(uC,vec3(1.),smoothstep(.5,0.,d)*.7)*1.5,a); }' });
    const p = new THREE.Points(g, m); p.frustumCulled = false; p.visible = false; group.add(p); pool.push(p);
  }
  let queue = 0, wait = 0, next = 0;
  return {
    launch(n) { queue = Math.max(queue, n); },
    update(dt) {
      wait -= dt;
      if (queue > 0 && wait <= 0) { queue--; wait = 0.16 + Math.random() * 0.4; const p = pool[next++ % pool.length], a = Math.random() * TAU, d = 48 + Math.random() * 50; p.position.set(Math.cos(a) * d, 42 + Math.random() * 24, Math.sin(a) * d); p.material.uniforms.uC.value.set(colors[Math.floor(Math.random() * colors.length)]); p.material.uniforms.uR.value = 9 + Math.random() * 9; p.material.uniforms.uT.value = 0; p.visible = true; }
      for (const p of pool) if (p.visible) { p.material.uniforms.uT.value += dt; if (p.material.uniforms.uT.value > 2.5) p.visible = false; }
    },
  };
}

let flameMat = null;
export function flame(group, x, y, z, s) {
  flameMat ||= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: WIND }, vertexShader: 'varying vec2 vU; varying float vS; void main(){ vU=uv; vec4 o=modelMatrix*vec4(0.,0.,0.,1.); vS=o.x+o.z; vec4 mv=viewMatrix*o; float k=length(modelMatrix[0].xyz); mv.xy+=position.xy*k; gl_Position=projectionMatrix*mv; }', fragmentShader: `varying vec2 vU; varying float vS; uniform float uTime; float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
    void main(){ vec2 p=vec2(vU.x*2.-1.,vU.y); float w=n(vec2(p.x*2.4+vS,p.y*2.6-uTime*2.4))*.65+n(vec2(p.x*5.,p.y*6.-uTime*4.))*.35; float f=1.-abs(p.x+(w-.5)*.55*p.y)/(.62*(1.-p.y*.85)); f=smoothstep(0.,.65,f-p.y*.35+w*.35)*smoothstep(0.,.08,p.y)*smoothstep(1.,.75,p.y); vec3 c=mix(vec3(.95,.22,.05),vec3(1.,.8,.28),smoothstep(.3,.9,f)); gl_FragColor=vec4(c*1.4,f); }` });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2).translate(0, 0.9, 0), flameMat); m.position.set(x, y, z); m.scale.setScalar(s); m.frustumCulled = false; group.add(m);
  const g = glowSprite('#ff9a4a', s * 5, 0.4); g.position.set(x, y + s * 0.7, z); group.add(g);
}

// ================================================================= ESTÁDIO
// Coliseu noturno: dois anéis de arquibancada, camarotes, cobertura treliçada,
// telão central, faixas de LED, tochas, equipe de campo e torcida que reage.
export function buildEstadio(renderer) {
  const s = scene('estadio', 97, 'plain'), { group, rng, b } = s, TEAL = '#40d6c4', RED = '#e85460';
  cloudSky(group, { top: '#070d2e', mid: '#1f2f78', horizon: '#6a58ae', sun: '#dfe8ff', sunDir: [0.35, 0.75, -0.5], cover: 0.4, cloud: '#6f7cc0', shade: '#222c66' });
  addStars(group, 420, 0xffffff, 1.4, 0.8);
  addLights(group, { hemi: [0xdfe8ff, 0x4a5088, 2], sunColor: 0xfffaf0, sunInt: 3.2, sunPos: [-20, 50, -20], rimColor: 0x7fb4ff, rimInt: 1.1, rimPos: [30, 24, 26], fillColor: 0xffc890, fillInt: 0.6, fillPos: [24, 20, -26] });
  battleFloor(group, renderer, rng, {
    base: '#2f6f8c', tex: 'plain', line: 'rgba(255,255,255,.95)', soft: 'rgba(255,255,255,.2)',
    paint(ctx, S, m, r) {
      // piso emborrachado: metades nas cores dos lados e trama hexagonal
      const g = ctx.createLinearGradient(0, 0, 0, S); g.addColorStop(0, '#7a3a52'); g.addColorStop(0.42, '#3d4f7c'); g.addColorStop(0.58, '#35607f'); g.addColorStop(1, '#23807c'); ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
      const q = 0.78 * m; for (let y = -1; y * q * 1.5 < S + q; y++) for (let x = -1; x * q * 1.732 < S + q; x++) { const cx = (x + (y % 2 ? 0.5 : 0)) * q * 1.732, cy = y * q * 1.5; ctx.beginPath(); for (let k = 0; k < 6; k++) ctx.lineTo(cx + Math.sin(k * 1.0472) * q * 0.95, cy + Math.cos(k * 1.0472) * q * 0.95); ctx.closePath(); ctx.fillStyle = `rgba(255,255,255,${r.range(0, 0.075).toFixed(3)})`; ctx.fill(); ctx.strokeStyle = 'rgba(10,18,48,.22)'; ctx.lineWidth = 3; ctx.stroke(); }
      ctx.fillStyle = 'rgba(12,20,52,.5)'; ctx.beginPath(); ctx.arc(S / 2, S / 2, S / 2, 0, TAU); ctx.arc(S / 2, S / 2, 24.3 * m, 0, TAU, true); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 0.1 * m; for (const k of [11, 17.5]) { ctx.beginPath(); ctx.arc(S / 2, S / 2, k * m, 0, TAU); ctx.stroke(); }
    },
  });

  const GAP = 0.125, arcs = (r) => { const g = (GAP * 41.5) / r; return [[-Math.PI / 2 + g, Math.PI / 2 - g], [Math.PI / 2 + g, Math.PI * 1.5 - g]]; };
  // pista em volta da quadra
  b.add(band(25.8, -0.03, 41, -0.03), '#39457c', { tex: 'plain', shade: 0 }); for (const [r0, r1, c] of [[27, 27.35, '#9fd0ff'], [38.6, 38.85, '#ffd98a']]) b.add(band(r0, 0.012, r1, 0.012), c, { glow: true });
  for (let i = 0; i < 48; i++) { const a = (i / 48) * TAU, [x, z] = polar(a, 33); b.add(G.box, '#465392', { p: [x, 0, z], r: [0, -a, 0], s: [11, 0.03, 0.09], sharp: true, shade: 0 }); }

  // arquibancada em degraus contínuos, cadeiras e escadas
  const rows = 17, rowAt = (k) => ({ r: 41.5 + k * 1.7 + (k > 8 ? 3 : 0), y: 2.6 + k * 1.15 + (k > 8 ? 4 : 0) }), people = [], seats = [], AISLE = 16;
  for (let k = 0; k < rows; k++) {
    const { r, y } = rowAt(k), base = k === 0 || k === 9 ? y - 2.6 : y - 1.15, col = k > 8 ? '#6d78b4' : '#626da8', list = k < 4 ? arcs(r) : [[0, TAU]];
    for (const [a0, a1] of list) { const m = Math.round(((a1 - a0) / TAU) * 128); b.add(band(r - 0.85, base, r - 0.85, y, a0, a1, m), mix(col, '#1a2050', 0.3), { shade: 0 }).add(band(r - 0.85, y, r + 0.88, y, a0, a1, m), col, { shade: 0 }); }
    const n = Math.floor((TAU * r) / 1.08);
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * TAU, tun = Math.min(Math.abs(a - Math.PI / 2), Math.abs(a - Math.PI * 1.5)); if (k < 4 && tun < (GAP * 41.5) / r + 0.02) continue;
      const f = ((a / TAU) * AISLE) % 1; if (Math.min(f, 1 - f) * (TAU / AISLE) * r < 0.95) continue;
      const [x, z] = polar(a, r + 0.12); seats.push([x, y, z, a]); if (rng() < 0.93) people.push([x, y, z, a]);
    }
    for (let i = 0; i < AISLE; i++) { const a = (i / AISLE) * TAU, [x, z] = polar(a, r - 1.15); if (k < 4 && Math.abs(Math.cos(a)) < 0.2) continue; b.add(G.box, '#c6cdf0', { p: [x, y - 0.86, z], r: [0, -a, 0], s: [0.62, 0.56, 1.7], sharp: true }); if (k % 2 === 0) { const [u, v] = polar(a + 1.05 / r, r); b.add(G.cyl6, '#dfe5ff', { p: [u, y + 0.55, v], s: [0.045, 1.1, 0.045] }); } }
  }
  // boca dos túneis: laterais, laje iluminada e brasão
  for (const e of [1, -1]) {
    const c = e > 0 ? TEAL : RED; for (const d of [-1, 1]) b.add(G.box, '#3a457e', { p: [d * 5.4, 3.4, e * 44.4], s: [1, 7.4, 8.4], sharp: true }).add(G.box, c, { p: [d * 4.75, 3.3, e * 40.35], s: [0.28, 6.6, 0.22], glow: true });
    b.add(G.box, '#4a559a', { p: [0, 7.4, e * 44], s: [12.4, 1, 9], sharp: true }).add(G.box, c, { p: [0, 6.75, e * 40.3], s: [9.8, 0.28, 0.22], glow: true }).add(G.box, '#0e1330', { p: [0, 3.2, e * 48.4], s: [10, 7, 0.4], sharp: true });
    for (let i = 0; i < 4; i++) b.add(G.box, mix(c, '#ffffff', 0.4), { p: [0, 6.82, e * (41.6 + i * 1.8)], s: [7.6, 0.08, 0.3], glow: true });
    for (let i = 0; i < 9; i++) b.add(G.cyl6, '#dfe5ff', { p: [-5.6 + i * 1.4, 8.45, e * 40], s: [0.05, 1.1, 0.05] }); b.add(G.box, '#dfe5ff', { p: [0, 9, e * 40], s: [11.8, 0.1, 0.1], sharp: true });
    crest(b, 0, 11.2, e * 40.6, e > 0 ? Math.PI : 0, e > 0, 1.5);
    b.add(G.box, mix(c, '#101636', 0.45), { p: [0, 0.02, e * 36], s: [6.4, 0.05, 9], sharp: true });
  }
  // guarda-corpo dos dois anéis
  for (const [r, y, l] of [[40.55, 3.6, arcs(40.5)], [57.7, 17.9, [[0, TAU]]]]) for (const [a0, a1] of l) { const pts = []; const M = 60; for (let i = 0; i <= M; i++) { const a = a0 + ((a1 - a0) * i) / M; pts.push([Math.cos(a) * r, y, Math.sin(a) * r]); } b.add(limbGeometry(pts, [0.07, 0.07], { sides: 6, segs: 150 }), '#dfe5ff'); for (let i = 0; i <= M; i++) b.add(G.cyl6, '#aeb8ea', { p: [pts[i][0], y - 0.5, pts[i][2]], s: [0.045, 1, 0.045] }); }

  // camarotes envidraçados entre os anéis
  b.add(band(56.4, 11.9, 57, 11.9), '#39457c', { shade: 0 }).add(band(57, 11.9, 57, 16.9), '#ffdca0', { glow: true });
  for (let i = 0; i < 96; i++) { const a = (i / 96) * TAU, [x, z] = polar(a, 56.85), [u, v] = polar(a + 0.033, 56.9); b.add(G.box, '#2c3568', { p: [x, 14, z], r: [0, -a, 0], s: [0.3, 4.6, 0.2], sharp: true }); if (i % 3) { const c = rng.pick(['#5a3f4e', '#3f4a72', '#6b4a3a']); b.add(G.ball, c, { p: [u, 12.9, v], s: [0.18, 0.55, 0.3] }).add(G.ball, c, { p: [u, 13.65, v], s: 0.2 }); } else b.add(G.box, '#c98f58', { p: [u, 12.5, v], r: [0, -a, 0], s: [0.1, 0.9, 2.2], sharp: true }); }
  for (const y of [12.1, 14.9]) b.add(band(56.8, y - 0.12, 56.8, y + 0.12), '#2c3568', { shade: 0 });
  b.add(band(56.6, 16.9, 56.6, 15.3).scale(1, 1, 1), '#1a2150', { shade: 0 });

  // paredão, colunas e cobertura treliçada com membrana
  const Y1 = rowAt(16).y, R1 = rowAt(16).r; b.add(band(R1 + 0.9, Y1, R1 + 0.9, Y1 + 3), '#4a559a', { shade: 0 });
  b.add(band(86, 41.6, 61, 36.6), '#8f9ad6', { shade: 0 }).add(band(61, 37.3, 86, 42.4), '#5a66a8', { shade: 0 });
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * TAU, at = (r, y, u = 0) => [Math.cos(a) * r - Math.sin(a) * u, y, Math.sin(a) * r + Math.cos(a) * u], tube = (p, q, r = 0.17, c = '#cbd4f8') => b.add(limbGeometry([p, q], [r, r], { sides: 7, segs: 2 }), c);
    tube(at(61, 36.4), at(76, 39.2), 0.26); tube(at(61.5, 34.6), at(76, 36), 0.2); for (let k = 0; k < 7; k++) { const r0 = 61.6 + k * 2; tube(at(r0, 34.7 + k * 0.19), at(r0 + 1, 36.6 + k * 0.2), 0.09); tube(at(r0 + 1, 36.6 + k * 0.2), at(r0 + 2, 34.9 + k * 0.19), 0.09); }
    b.add(limbGeometry([at(76.5, Y1), at(77.4, 32), at(76, 39)], [0.85, 0.62, 0.45], { sides: 12, segs: 10 }), '#aab4e6'); tube(at(77, 31), at(83, 41), 0.24);
    if (i % 2 === 0) { b.add(G.box, '#f4f8ff', { p: at(64, 34.4), r: [0, -a, 0], s: [0.5, 0.24, 6], glow: true }); const g = glowSprite('#cfe0ff', 9, 0.32); g.position.set(...at(63.6, 34)); group.add(g); }
    if (i % 4 === 1) { const c = Math.sin(a) > 0 ? TEAL : RED; for (let k = 0; k < 6; k++) b.add(G.box, '#262e5c', { p: at(61.4, 33.4 - k * 0.62, 0), r: aimed(0, -a, 0.12 + k * 0.06), s: [0.7, 0.56, 2.3], sharp: true }); b.add(G.box, c, { p: at(60.95, 30.6), r: [0, -a, 0], s: [0.1, 0.12, 2.3], glow: true }); }
    // flâmulas do anel superior
    const c = Math.sin(a) > 0 ? TEAL : RED; if (i % 2) { const [x, , z] = at(R1 + 0.7, 0); b.add(G.box, i % 4 === 1 ? c : '#f0ecff', { p: [x, Y1 + 1.6, z], r: [0, -a, 0], s: [0.1, 2.4, 5], sharp: true, shade: 0.15 }); crest(b, x - Math.cos(a) * 0.12, Y1 + 1.6, z - Math.sin(a) * 0.12, -a - Math.PI / 2, Math.sin(a) > 0, 0.72); }
  }
  for (const [r, y, q] of [[61, 36.5, 0.42], [61.4, 34.6, 0.3], [76, 39.1, 0.36]]) b.add(new THREE.TorusGeometry(r, q, 9, 128), '#dfe5ff', { p: [0, y, 0], r: [Math.PI / 2, 0, 0] });
  b.add(band(61.4, 35, 61.4, 35.5), '#9fd0ff', { glow: true });

  // telão central em prisma, pendurado por cabos
  const CY = 29; for (let i = 0; i < 8; i++) { const [x, z] = polar((i / 8) * TAU + 0.39, 61), [u, v] = polar((i / 8) * TAU + 0.39, 6.6); b.add(limbGeometry([[x, 36.4, z], [(x + u) / 2, 34.2, (z + v) / 2], [u, CY + 4.2, v]], [0.07, 0.07], { sides: 5, segs: 10 }), '#aab4e6'); }
  b.add(G.cyl, '#2c3568', { p: [0, CY + 4, 0], s: [7.4, 0.8, 7.4] }).add(G.cyl, '#2c3568', { p: [0, CY - 3.7, 0], s: [6.2, 0.7, 6.2] }).add(G.box, '#1a2150', { p: [0, CY, 0], s: [9.6, 7, 9.6], sharp: true }); b.add(new THREE.TorusGeometry(6.3, 0.13, 8, 60), '#ffd98a', { p: [0, CY - 3.75, 0], r: [Math.PI / 2, 0, 0], glow: true }).add(new THREE.TorusGeometry(7.45, 0.13, 8, 60), '#9fd0ff', { p: [0, CY + 4, 0], r: [Math.PI / 2, 0, 0], glow: true });
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const ctx = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const show = (title, sub, color) => {
    const g = ctx.createLinearGradient(0, 0, 1024, 512); g.addColorStop(0, '#10163c'); g.addColorStop(1, color); ctx.fillStyle = g; ctx.fillRect(0, 0, 1024, 512);
    ctx.fillStyle = 'rgba(255,255,255,.07)'; for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.moveTo(i * 150 - 100, 512); ctx.lineTo(i * 150 + 20, 0); ctx.lineTo(i * 150 + 80, 0); ctx.lineTo(i * 150 - 40, 512); ctx.fill(); }
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = '400 118px Bungee, Impact, sans-serif'; ctx.fillText(title, 512, 270, 950); ctx.font = '700 54px "Outfit Variable", sans-serif'; ctx.fillStyle = '#ffe08a'; ctx.fillText(sub, 512, 375, 900);
    ctx.fillStyle = 'rgba(0,0,0,.16)'; for (let y = 0; y < 512; y += 6) ctx.fillRect(0, y, 1024, 2); tex.needsUpdate = true;
  };
  const showFinal = () => show('GRANDE FINAL', `${TRAINERS.player.name}  ×  ${TRAINERS.rival.name}`, '#6a3f9c');
  showFinal();
  const smat = new THREE.MeshBasicMaterial({ map: tex, fog: false }), screen = (w, x, y, z, ry, rx = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 2), smat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0, 'YXZ'); group.add(m); };
  for (let q = 0; q < 4; q++) { const a = (q * Math.PI) / 2; screen(9.2, Math.sin(a) * 4.88, CY + 0.6, Math.cos(a) * 4.88, a); }
  for (const e of [1, -1]) { b.add(G.box, '#262e5c', { p: [0, 30.4, e * 66], s: [24.6, 12.8, 1.2], sharp: true }); for (const d of [-1, 1]) { b.add(G.box, e > 0 ? TEAL : RED, { p: [d * 12.5, 30.4, e * 65.3], s: [0.3, 12.8, 0.3], glow: true }).add(limbGeometry([[d * 9, 36.6, e * 66], [d * 9, 38, e * 67]], [0.25, 0.25], { sides: 7, segs: 2 }), '#cbd4f8'); } screen(23.4, 0, 30.4, e * 65.3, e > 0 ? Math.PI : 0); }

  // tochas monumentais nas diagonais da pista
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2, [x, z] = polar(a, 37), c = z > 0 ? TEAL : RED; b.add(lathe([[1.5, 0], [1.4, 0.5], [0.62, 0.9], [0.5, 3.6], [0.8, 4.2], [1.55, 5], [1.7, 5.5], [1.3, 5.45], [0.02, 5]]), '#d9c27a', { p: [x, 0, z] }).add(new THREE.TorusGeometry(1.05, 0.11, 8, 32), c, { p: [x, 0.75, z], r: [Math.PI / 2, 0, 0], glow: true }); for (let k = 0; k < 6; k++) { const [u, v] = polar((k / 6) * TAU, 1); b.add(limbGeometry([[x + u * 0.55, 1, z + v * 0.55], [x + u * 0.95, 2.6, z + v * 0.95], [x + u * 1.45, 4.9, z + v * 1.45]], [0.09, 0.12, 0.06], { sides: 7, segs: 10 }), '#f0dca0'); } flame(group, x, 5.1, z, 2.5); }
  // equipe de campo: bancos, fotógrafos, mesa de jurados e percussão
  for (const e of [1, -1]) for (const d of [-1, 1]) {
    const c = e > 0 ? TEAL : RED; b.at(d * 14, 0, e * 35.4, e > 0 ? Math.PI : 0);
    b.add(G.box, '#dfe5ff', { p: [0, 0.52, 0], s: [6.6, 0.14, 0.7], sharp: true }).add(skin(10, 20, (t, a) => { const u = (a / TAU - 0.5) * 7.6, q = t * 1.75; return [u, 0.1 + Math.sin(q) * 2.35, -0.95 + (1 - Math.cos(q)) * 1.35]; }), mix(c, '#ffffff', 0.25), { shade: 0 }); for (const u of [-2.9, 0, 2.9]) b.add(G.box, '#8f9ad6', { p: [u, 0.26, 0], s: [0.12, 0.5, 0.55], sharp: true });
    for (let k = 0; k < 5; k++) person(b, rng, -2.6 + k * 1.3, 0, 0, rng.range(-0.3, 0.3), { pose: 'sit', arms: rng.pick(['rest', 'talk', 'drink']), o: { skin: rng.pick(['#f0c5a0', '#a56b48', '#5b3727']), hair: rng.pick(['#2b2230', '#b5763c', '#8a8790']), top: k % 2 ? c : '#f4f1ff', leg: '#2f3866', long: k % 2 === 0, hat: k === 2 ? c : null } });
    b.at();
  }
  for (let i = 0; i < 14; i++) { const a = [0.25, 0.42, 0.62, 2.55, 2.75, 2.92, 3.4, 3.6, 3.78, 5.6, 5.78, 5.95, 0, Math.PI][i], [x, z] = polar(a, 29.6); b.at(x, 0, z, -a - Math.PI / 2); person(b, rng, 0, 0, 0, 0, { arms: 'read', o: { skin: '#d99e74', hair: '#2b2230', top: '#f2a93c', leg: '#39415f', long: i % 2 === 0, hat: null } }); b.add(G.box, '#262b45', { p: [0, 1.5, 0.52], s: [0.32, 0.24, 0.26], sharp: true }).add(G.cyl, '#262b45', { p: [0, 1.5, 0.78], r: [Math.PI / 2, 0, 0], s: [0.1, 0.34, 0.1] }); for (let k = 0; k < 3; k++) b.add(limbGeometry([[0, 1.36, 0.52], [Math.cos(k * 2.1) * 0.45, 0, 0.52 + Math.sin(k * 2.1) * 0.45]], [0.025, 0.025], { sides: 5, segs: 2 }), '#6a7192'); b.at(); }
  for (const e of [-1, 1]) { b.at(e * 34.6, 0, 0, e * -Math.PI / 2); b.add(G.box, '#4a559a', { p: [0, 0.6, 0.8], s: [7.6, 1.1, 0.9] }).add(G.box, '#ffd98a', { p: [0, 0.75, 1.27], s: [7, 0.14, 0.05], glow: true }); for (let k = -1; k <= 1; k++) { person(b, rng, k * 2.2, 0.15, 0, 0, { pose: 'sit', arms: 'hold' }); b.add(G.box, '#262b45', { p: [k * 2.2, 1.34, 0.72], r: [-0.3, 0, 0], s: [0.7, 0.42, 0.04], sharp: true }); } b.at();
    for (let k = 0; k < 4; k++) { const [x, z] = polar((e > 0 ? 0 : Math.PI) + (k < 2 ? -1 : 1) * (0.2 + (k % 2) * 0.09), 36.6); b.at(x, 0, z, Math.atan2(-x, -z)); b.add(G.cyl, ['#c4584a', '#3f9a94'][k % 2], { p: [0, 0.95, 0.62], s: [0.55, 0.8, 0.55] }).add(G.cyl, '#fbf4e2', { p: [0, 1.37, 0.62], s: [0.56, 0.06, 0.56] }).add(new THREE.TorusGeometry(0.56, 0.05, 6, 28), '#f0c95a', { p: [0, 1.32, 0.62], r: [Math.PI / 2, 0, 0] }); person(b, rng, 0, 0, 0, 0, { arms: 'hold' }); b.at(); } }
  b.build(group);

  // faixas de LED: texto corrido na mureta e desenho animado no anel superior
  const lc = document.createElement('canvas'); lc.width = 2048; lc.height = 64; const lx = lc.getContext('2d');
  const drawLed = () => { lx.fillStyle = '#0d1236'; lx.fillRect(0, 0, 2048, 64); lx.font = '400 44px Bungee, Impact, sans-serif'; lx.textBaseline = 'middle'; [['GRANDE FINAL', '#ffd98a'], [TRAINERS.player.name.toUpperCase(), TEAL], ['LUTE COM O CORAÇÃO', '#f4f1ff'], [TRAINERS.rival.name.toUpperCase(), RED]].reduce((x, [t, c]) => { lx.fillStyle = c; lx.fillText(t, x, 35); const w = lx.measureText(t).width; lx.fillStyle = '#8f8cff'; lx.save(); lx.translate(x + w + 52, 32); lx.rotate(Math.PI / 4); lx.fillRect(-9, -9, 18, 18); lx.restore(); return x + w + 104; }, 40); if (led) led.needsUpdate = true; };
  let led = null; drawLed(); led = new THREE.CanvasTexture(lc); led.colorSpace = THREE.SRGBColorSpace; led.wrapS = THREE.RepeatWrapping; led.repeat.x = 3; const ledMat = new THREE.MeshBasicMaterial({ map: led });
  for (const [a0, a1] of arcs(40.4)) { const M = 90, g = band(40.4, 0.35, 40.4, 2.3, a0, a1, M), uv = []; for (let i = 0; i < 2; i++) for (let j = 0; j <= M; j++) uv.push(j / M, i); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); group.add(new THREE.Mesh(g, ledMat)); }
  const uL = { uPh: { value: 0 }, uHype: { value: 0.1 } }, ribbon = new THREE.Mesh(band(56.55, 15.35, 56.55, 16.85, 0, TAU, 160), new THREE.ShaderMaterial({ uniforms: uL, vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 vP; uniform float uPh,uHype; void main(){ float a=atan(vP.z,vP.x)*24., y=(vP.y-15.35)/1.5; float c=fract(a*.5+abs(y-.5)*1.4-uPh); vec3 k=vP.z>0.?vec3(.12,.72,.64):vec3(.84,.16,.22); float on=smoothstep(.42,.5,c)*smoothstep(1.,.92,c); vec2 d=fract(vec2(a*9.,y*9.))-.5; float px=smoothstep(.55,.25,length(d)); vec3 o=mix(vec3(.03,.04,.13),k*(.85+uHype*.35),on)*(.55+.6*px); gl_FragColor=vec4(o,1.);
    #include <colorspace_fragment>
    }` })); group.add(ribbon);

  // cadeiras instanciadas
  const flat = (g) => g.deleteAttribute('uv') && g, chair = mergeGeometries([flat(new THREE.BoxGeometry(0.44, 0.1, 0.78).translate(-0.02, 0.42, 0)), flat(new THREE.BoxGeometry(0.1, 0.62, 0.78).translate(0.24, 0.76, 0)), flat(new THREE.BoxGeometry(0.12, 0.4, 0.3).translate(0.05, 0.2, 0))]), inst = (geo, mat, list, tint) => {
    // dividida em fatias do anel: só é desenhada a parte que a câmera vê
    const SLICES = 12, r = seeded(5), o = new THREE.Object3D(), c = new THREE.Color(), parts = Array.from({ length: SLICES }, () => []);
    list.forEach(([x, y, z, a], i) => parts[Math.floor((((a / TAU) % 1 + 1) % 1) * SLICES)].push([x, y, z, a, i, tint(r, z, i)]));
    for (const part of parts) {
      if (!part.length) continue;
      const m = new THREE.InstancedMesh(geo, mat, part.length);
      part.forEach(([x, y, z, a, i, color], k) => { o.position.set(x, y, z); o.rotation.y = -a; o.scale.setScalar(geo === chair ? 1 : 0.9 + ((i * 7) % 10) * 0.025); o.updateMatrix(); m.setMatrixAt(k, o.matrix); m.setColorAt(k, c.set(color)); });
      m.computeBoundingSphere(); m.boundingSphere.radius += 2; // folga para braços, bandeiras e pulos
      group.add(m);
    }
  };
  inst(chair, new THREE.MeshLambertMaterial(), seats, (r, z) => (z > 0 ? '#2c9a90' : '#b8424f'));
  // torcida: tronco, braços, cabeça, cabelo e adereços, animados no shader
  const u = { uTime: WIND, uHype: { value: 0.08 }, uWave: { value: -9 } }, crowd = (geo, part, list, tint, side = THREE.FrontSide, far = null) => {
    const mat = new THREE.MeshLambertMaterial({ side });
    mat.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, u); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime,uHype,uWave;').replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 seat=instanceMatrix[3].xyz; float ph=fract(sin(dot(seat.xz,vec2(12.98,78.23)))*4375.5);
        float ang=atan(seat.z,seat.x); float w=smoothstep(.5,0.,abs(ang-uWave)); float hype=clamp(uHype*(.6+ph*.8)+w,0.,1.3);
        ${part === 'arm' ? 'float th=mix(2.6,.35+sin(uTime*4.5+ph*6.3)*.22,clamp(hype*1.5,0.,1.)); float sd=position.z>0.?1.:-1.; vec2 q=vec2(position.y,position.z-sd*.33); transformed.yz=vec2(q.x*cos(th)-q.y*sin(th)*sd+.98, sd*.3+q.x*sin(th)*sd+q.y*cos(th)); transformed.x-=.12*(1.-clamp(hype,0.,1.));' : ''}
        ${part === 'flag' ? 'float fw=position.z*2.2; transformed.x+=sin(uTime*3.2+ph*6.+fw*2.)*.12*max(position.z,0.); float sw=sin(uTime*1.5+ph*6.3)*(.14+hype*.16); float yy=transformed.y-1.2; transformed.z+=yy*sw;' : 'transformed.z+=sin(uTime*1.7+ph*6.3)*.05*position.y;'}
        transformed.y+=abs(sin(uTime*(3.2+ph*1.4)+ph*6.3))*hype*.24;`); };
    mat.customProgramCacheKey = () => `crowd2-${part}`; if (!far) return inst(geo, mat, list, tint);
    // anel de cima: gente pequena na tela, com metade dos polígonos
    const up = (p) => Math.hypot(p[0], p[2]) > 56;
    inst(geo, mat, list.filter((p) => !up(p)), tint); return inst(far, mat, list.filter(up), tint);
  };
  const shirt = (r, z) => (r() < 0.62 ? r.pick(z > 0 ? [TEAL, '#2aa79a', '#8cf0e2'] : [RED, '#b93a50', '#ff8f8f']) : r.pick(['#f4f1ff', '#ffd45e', '#8f8cff', '#3f4a86', '#ff9f5c']));
  const torso = new THREE.LatheGeometry([[0.02, 0], [0.24, 0.02], [0.27, 0.3], [0.24, 0.62], [0.31, 0.92], [0.22, 1.08], [0.02, 1.12]].map(([x, y]) => new THREE.Vector2(x, y)), 7).scale(0.72, 1, 1), arm = new THREE.CapsuleGeometry(0.075, 0.58, 1, 5).translate(0, 0.32, 0);
  const torsoFar = new THREE.LatheGeometry([[0.24, 0], [0.25, 0.6], [0.31, 0.92], [0.02, 1.12]].map(([x, y]) => new THREE.Vector2(x, y)), 5).scale(0.72, 1, 1), armFar = new THREE.CylinderGeometry(0.075, 0.075, 0.7, 3, 1, true).translate(0, 0.32, 0);
  const pair = (g) => mergeGeometries([g.clone().translate(0, 0, 0.33), g.clone().translate(0, 0, -0.33)]), F = THREE.FrontSide;
  crowd(torso, 'body', people, shirt, F, torsoFar); crowd(pair(arm), 'arm', people, shirt, F, pair(armFar));
  crowd(new THREE.SphereGeometry(0.2, 8, 6).scale(0.95, 1.12, 0.95).translate(-0.02, 1.32, 0), 'head', people, (r) => r.pick(['#f0c5a0', '#d99e74', '#a56b48', '#7a4a32', '#5b3727']), F, new THREE.SphereGeometry(0.205, 6, 4).scale(0.95, 1.12, 0.95).translate(-0.02, 1.32, 0));
  crowd(new THREE.SphereGeometry(0.22, 8, 4, 0, TAU, 0, 1.75).rotateZ(-0.45).translate(0.03, 1.36, 0), 'hair', people, (r, z) => (r() < 0.2 ? (z > 0 ? TEAL : RED) : r.pick(['#2b2230', '#5a3a28', '#b5763c', '#d9b46a', '#8a8790', '#1c1a26'])), F, new THREE.SphereGeometry(0.225, 6, 3, 0, TAU, 0, 1.75).rotateZ(-0.45).translate(0.03, 1.36, 0));
  const fans = people.filter((_, i) => i % 23 === 0), cloth = new THREE.PlaneGeometry(1.5, 0.95, 8, 3).rotateY(Math.PI / 2).translate(0, 2.7, 0.78), pole = new THREE.CylinderGeometry(0.03, 0.03, 2.1, 5).translate(0, 2.15, 0);
  crowd(cloth, 'flag', fans, (r, z) => r.pick(z > 0 ? [TEAL, '#f4f1ff', '#ffd45e'] : [RED, '#f4f1ff', '#ffd45e']), THREE.DoubleSide); crowd(pole, 'flag', fans, () => '#e6e0f0');

  // canhões de luz móveis
  const beams = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU + 0.3, [x, z] = polar(a, 60), g = new THREE.Group(), m = new THREE.Mesh(new THREE.ConeGeometry(4.6, 62, 20, 1, true).translate(0, -31, 0), new THREE.MeshBasicMaterial({ color: Math.sin(a) > 0 ? 0x8ff0e6 : 0xffa0a8, transparent: true, opacity: 0.045, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false })); g.position.set(x, 34, z); g.add(m); group.add(g); return { g, m, a }; });
  const flags = [TEAL, RED, '#ffd45e', '#8f8cff'], confetti = motes(group, rng, { count: 520, colors: [...flags, '#ffffff'], size: 7, area: 36, top: 28, speed: -3.4, sway: 1.6, additive: false, opacity: 0 }), show2 = fireworks(group, [...flags, '#ffffff']), haze = motes(group, rng, { count: 120, colors: ['#cfe0ff', '#ffe6c0'], size: 3.2, area: 40, top: 26, speed: 0.3, opacity: 0.45 });
  // want: empolgação pedida pelos golpes; hype chega lá aos poucos
  let hype = 0.08, want = 0.08, party = 0, idle = 0, waveAt = -9; const down = new THREE.Vector3(0, -1, 0), aim = new THREE.Vector3();
  s.tick.push((t, dt) => {
    want += ((party > 0 ? 1 : 0.08) - want) * (1 - Math.exp(-0.6 * dt)); hype += (want - hype) * (1 - Math.exp(-2.2 * dt)); idle += dt; party = Math.max(0, party - dt);
    if (idle > 14) { idle = 0; waveAt = -4; }           // ola quando a luta esfria
    if (waveAt > -5) { waveAt += dt * 1.9; if (waveAt > 4) waveAt = -9; }
    const H = hype; u.uHype.value = H; u.uWave.value = waveAt; uL.uHype.value = H; uL.uPh.value += dt * (0.22 + H * 0.12); led.offset.x = t * 0.02; confetti.uniforms.uOpacity.value = Math.min(1, party); confetti.update(t); haze.update(t); show2.update(dt); if (party > 1.5) show2.launch(2);
    for (const { g, m, a } of beams) { aim.set(Math.cos(t * 0.2 + a * 3) * 15, 0, Math.sin(t * 0.25 + a * 2) * 15).sub(g.position).normalize(); g.quaternion.setFromUnitVectors(down, aim); m.material.opacity = 0.035 + H * 0.025; }
  });
  return finish(s, { fog: 0x2f3878, density: 0.0021, exposure: 1.04, barrier: 0x9fd0ff, stone: '#6d78b4' }, {
    crowd: true,
    react(kind, i) {
      if (kind === 'names') { showFinal(); drawLed(); return; }
      want = Math.max(want, { basic: 0.08, move: 0.14, heavy: 0.24, special: 0.45, ko: 1 }[kind] || 0.1); idle = 0;
      if (kind === 'ko') { party = 9; show('K.O.!', `Vitória de ${i?.trainer || ''}`, i?.color || '#6a3f9c'); } else if (i?.label) show(i.label.toUpperCase(), i.trainer || '', i.color || '#6a3f9c'); else if (kind === 'start') { showFinal(); drawLed(); }
    },
  });
}

// brasões das torcidas: onda dupla (P1) e estrela em brasa (P2)
function crest(b, x, y, z, ry, tide, k) {
  b.at(x, y, z, ry); const put = (g, c, p, sz, r = [0, 0, 0], o = {}) => b.add(g, c, { p: p.map((v) => v * k), s: sz.map((v) => v * k), r, shade: 0, ...o });
  put(G.cyl, '#f0c95a', [0, 0, 0.05], [1.28, 0.1, 1.28], [Math.PI / 2, 0, 0]); put(G.cyl, tide ? '#1b6f72' : '#8a2438', [0, 0, 0.1], [1.14, 0.1, 1.14], [Math.PI / 2, 0, 0]);
  if (tide) for (const [yy, c] of [[0.24, '#f4f1ff'], [-0.3, '#8cf0e2']]) { const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push([(-0.8 + t * 1.6) * k, (yy + Math.sin(t * TAU) * 0.2) * k, 0.17 * k]); } b.add(limbGeometry(pts, [0.03 * k, 0.13 * k, 0.13 * k, 0.03 * k], { sides: 7, segs: 26 }), c, { shade: 0 }); }
  else for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, l = i % 2 ? 0.55 : 0.95; put(G.cone, i % 2 ? '#ffd45e' : '#ff9f5c', [Math.cos(a) * l * 0.52, Math.sin(a) * l * 0.52, 0.17], [0.17, l, 0.08], [0, 0, a - Math.PI / 2]); }
  b.at();
}
