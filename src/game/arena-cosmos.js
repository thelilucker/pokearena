// Nave: convés panorâmico de uma nave estelar. O interior é um grande anel de
// janelas; lá fora há galáxias, nebulosa, planetas, um buraco negro e tráfego.
// Desenho próprio, gerado por código.
import * as THREE from 'three';
import { addLights, glowSprite } from './world-kit.js';
import { Batch, G, TAU, WIND, battleFloor, bush, finish, limbGeometry, mix, motes, polar, ramp, scene } from './arena-kit.js';
import { aimed, lathe } from './arena-builds.js';
import { person, walker } from './arena-life.js';
import { band, skin } from './arena-grand.js';

const NOISE = `float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
  float fb(vec3 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n3(p);p=p*2.03+vec3(7.1,3.7,1.9);a*=.5;}return s;}`;
const OUT = '\n#include <colorspace_fragment>\n}';
const C = (c) => ({ value: new THREE.Color(c) });
const STAR = new THREE.Vector3(-0.25, 0.42, 0.87).normalize(); // direção da estrela que ilumina os planetas

// ------------------------------------------------------------------ espaço
function deepSpace(group, rng) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(720, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide,
    vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 vD; ${NOISE}
      void main(){ vec3 d=normalize(vD); vec3 p=d*2.1; float w=fb(p*1.3+4.); vec3 q=p+vec3(w,w*.6,-w)*1.5;
        float a=fb(q*1.15), b=fb(q*2.4+11.), belt=exp(-pow(dot(d,normalize(vec3(.34,.86,.3)))*2.5,2.));
        float gas=smoothstep(.42,.78,a+belt*.17), veil=smoothstep(.4,.8,b+belt*.12);
        vec3 c=mix(vec3(.006,.008,.03),vec3(.016,.02,.07),belt);
        c+=gas*mix(vec3(.10,.05,.36),vec3(.62,.10,.42),smoothstep(.35,.7,b))*.75;
        c+=veil*gas*vec3(.95,.42,.26)*.42; c+=veil*(1.-gas)*vec3(.03,.24,.36)*.6;
        c*=.62-.4*smoothstep(.5,.72,fb(q*3.1-6.))*belt; c+=pow(gas*veil,3.)*vec3(1.,.72,.6)*.6;
        gl_FragColor=vec4(c,1.);${OUT}` }));
  group.add(sky);
  // estrelas: tamanhos, cores e densidade maior na faixa da galáxia
  const N = 5200, pos = [], tint = [], size = [], v = new THREE.Vector3(), ax = new THREE.Vector3(0.34, 0.86, 0.3).normalize(), c = new THREE.Color();
  while (size.length < N) { v.set(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)); const l = v.length(); if (l > 1 || l < 0.1) continue; v.divideScalar(l); if (rng() > 0.3 + Math.exp(-((v.dot(ax) * 3) ** 2)) * 0.7) continue; pos.push(v.x * 700, v.y * 700, v.z * 700); c.set(rng.pick(['#ffffff', '#cfe0ff', '#9fc2ff', '#ffe6c0', '#ffc19a'])); tint.push(c.r, c.g, c.b); size.push(rng() < 0.03 ? rng.range(6, 11) : rng.range(1.3, 3.4)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3)); g.setAttribute('size', new THREE.Float32BufferAttribute(size, 1));
  const pts = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: WIND }, vertexShader: 'attribute vec3 tint; attribute float size; varying vec3 vC; varying float vS; uniform float uTime; void main(){ vS=size; vC=tint*(.8+.2*sin(uTime*(1.+fract(size*7.)*2.)+position.x)); gl_PointSize=size; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 vC; varying float vS; void main(){ vec2 p=abs(gl_PointCoord-.5)*2.; float d=length(p); float a=vS>5.?smoothstep(.35,0.,d)+.5*smoothstep(.12,0.,min(p.x,p.y))*smoothstep(1.,0.,d):smoothstep(1.,.2,d); gl_FragColor=vec4(vC*a,1.); }' }));
  pts.frustumCulled = false; group.add(pts);
}

// galáxia espiral: disco sombreado (braços, poeira, berçários) e nuvem de estrelas
function galaxy(group, rng, { pos, R, tilt, arms = 2, twist = 3.4, core = '#ffe0b0', arm = '#7fa8ff', knot = '#ff6fae', stars = 0, spin = 0.012, gain = 1 }) {
  const root = new THREE.Group(), disc = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uCore: C(core), uArm: C(arm), uKnot: C(knot), uN: { value: arms }, uT: { value: twist }, uG: { value: gain } }, vertexShader: 'varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vP; uniform vec3 uCore,uArm,uKnot; uniform float uN,uT,uG; ${NOISE}
      void main(){ float r=length(vP); if(r>1.)discard; float a=atan(vP.y,vP.x), tw=uT*log(r+.045); vec2 q=mat2(cos(tw),-sin(tw),sin(tw),cos(tw))*vP;
        float n=fb(vec3(q*5.5,2.)), f=fb(vec3(q*15.,7.)), ph=uN*(a-tw)+(n-.5)*2.4;
        float s=pow(.5+.5*cos(ph),1.7), dust=pow(.5+.5*cos(ph+1.15),5.)*smoothstep(.34,.62,f+.1);
        float fall=exp(-r*3.1)*smoothstep(1.,.62,r), bulge=exp(-r*r*160.)*.9+exp(-r*13.)*.42;
        float d=fall*(.16+s*(.55+n*1.5)*1.5)*smoothstep(-.04,.3,r);
        vec3 c=mix(uCore,uArm,smoothstep(.06,.42,r))*d*2.1; c*=1.-dust*.82*smoothstep(.04,.14,r);
        c+=uKnot*smoothstep(.6,.74,f)*s*fall*3.2; c+=vec3(.8,.9,1.)*pow(h3(vec3(floor(vP*210.),3.)),38.)*(s+.2)*fall*7.;
        c+=uCore*bulge; c*=uG; c=1.-exp(-c*1.15); gl_FragColor=vec4(c,1.);${OUT}` }));
  disc.scale.setScalar(R); root.add(disc);
  if (stars) {
    const p = [], t = [], c = new THREE.Color(), ca = new THREE.Color(arm), cc = new THREE.Color(core), ck = new THREE.Color(knot);
    for (let i = 0; i < stars; i++) { const r = 0.05 + rng() ** 1.5 * 0.92, a = twist * Math.log(r + 0.045) + (Math.floor(rng() * arms) / arms) * TAU + (rng() + rng() + rng() - 1.5) * 0.62, th = (rng() - 0.5) * (0.03 + 0.16 * Math.exp(-r * 9)); p.push(Math.cos(a) * r * R, Math.sin(a) * r * R, th * R); if (r < 0.16 && rng() < 0.75) { p.length -= 3; continue; } c.copy(cc).lerp(ca, ramp(r, 0.05, 0.4)); if (rng() < 0.1) c.copy(ck); c.multiplyScalar(rng.range(0.25, 1)); t.push(c.r, c.g, c.b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(t, 3));
    const m = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.62, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); root.add(m);
  }
  const hold = new THREE.Group(); hold.add(root); hold.position.set(...pos); hold.lookAt(0, 0, 0); hold.rotateX(tilt[0]); hold.rotateY(tilt[1]); group.add(hold);
  const glow = glowSprite(core, R * 0.6, 0.12); glow.position.set(...pos); group.add(glow);
  return (dt) => { root.rotation.z -= dt * spin; };
}

const LIT = 'varying vec3 vN,vW,vL; void main(){ vL=normalize(position); vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }';
function planet(group, { pos, R, air, body, tilt = 0, ring = null }) {
  const root = new THREE.Group(); root.position.set(...pos); root.rotation.z = tilt; group.add(root);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(R, 72, 48), new THREE.ShaderMaterial({ uniforms: { uS: { value: STAR }, uA: C(air), uTime: WIND }, vertexShader: LIT, fragmentShader: `varying vec3 vN,vW,vL; uniform vec3 uS,uA; uniform float uTime; ${NOISE}
    void main(){ vec3 N=normalize(vN),V=normalize(cameraPosition-vW),c; float bump=0.; ${body} float d=dot(N,uS)+bump; float l=smoothstep(-.12,.75,d); float rim=pow(1.-max(dot(N,V),0.),3.); c=c*(l*1.15+.012)+uA*rim*(.15+l*1.3); gl_FragColor=vec4(c,1.);${OUT}` })); root.add(ball);
  root.add(new THREE.Mesh(new THREE.SphereGeometry(R * 1.13, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uS: { value: STAR }, uA: C(air) }, vertexShader: LIT, fragmentShader: `varying vec3 vN,vW,vL; uniform vec3 uS,uA; void main(){ vec3 N=normalize(vN),V=normalize(cameraPosition-vW); float k=pow(clamp(-dot(N,V)*2.05,0.,1.),2.6); gl_FragColor=vec4(uA*k*smoothstep(-.35,.6,dot(N,uS))*.9,1.);${OUT}` })));
  if (ring) root.add(new THREE.Mesh(new THREE.RingGeometry(R * 1.35, R * 2.35, 160, 1).rotateX(-Math.PI / 2 + 0.2), new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { uS: { value: STAR }, uA: C(ring), uR: { value: R }, uO: { value: new THREE.Vector3(...pos) } }, vertexShader: 'varying vec3 vP,vW; void main(){ vP=position; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: `varying vec3 vP,vW; uniform vec3 uS,uA,uO; uniform float uR; ${NOISE}
    void main(){ float r=length(vP)/uR, n=n3(vec3(r*46.,1.,1.))*.6+n3(vec3(r*150.,5.,1.))*.4, a=smoothstep(1.35,1.42,r)*smoothstep(2.35,2.25,r)*(.25+n*.85); a*=1.-.93*smoothstep(.03,.0,abs(r-1.93)-.012);
      vec3 q=vW-uO; float t=dot(q,uS); float sh=t<0.?smoothstep(uR*.96,uR*1.04,length(q-uS*t)):1.; gl_FragColor=vec4(uA*(.45+n*.8)*(.06+sh*.95),a);${OUT}` })));
  return ball;
}

function blackHole(group, pos, R) {
  const root = new THREE.Group(); root.position.set(...pos); root.lookAt(0, 6, 0); group.add(root);
  root.add(new THREE.Mesh(new THREE.SphereGeometry(R, 48, 32), new THREE.MeshBasicMaterial({ color: 0x000000, fog: false })));
  const FR = `varying vec2 vP; uniform float uTime,uHalo; ${NOISE} void main(){ float r=length(vP),a=atan(vP.y,vP.x)+uTime*(.5/(r*r+.4)); vec2 q=vec2(cos(a),sin(a)); float n=fb(vec3(q*2.2,r*7.)); float in0=smoothstep(1.02,1.16,r); float k=uHalo>.5?in0*exp(-(r-1.08)*8.):in0*smoothstep(3.3,1.5,r)*(.3+n*1.4); float dop=uHalo>.5?1.:.62+.5*q.x; vec3 c=mix(vec3(1.,.36,.08),vec3(1.,.86,.62),smoothstep(2.4,1.1,r)*n*1.5); gl_FragColor=vec4(c*k*dop*1.6,1.);${OUT}`;
  const mk = (halo) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: WIND, uHalo: { value: halo } }, vertexShader: `varying vec2 vP; void main(){ vP=position.xy/${R.toFixed(1)}; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`, fragmentShader: FR });
  const disc = new THREE.Mesh(new THREE.RingGeometry(R, R * 3.3, 128, 1), mk(0)); disc.rotation.x = -1.36; disc.rotation.y = 0.16; root.add(disc);
  root.add(new THREE.Mesh(new THREE.RingGeometry(R, R * 1.8, 96, 1), mk(1))); // luz curvada em volta da sombra
  const g = glowSprite('#ff9a4a', R * 7, 0.22); g.position.set(...pos); group.add(g);
}

// riscos de luz do salto: a nave viaja para z-
function warpLines(group, rng) {
  const N = 900, g = new THREE.InstancedBufferGeometry(), o = [], c = [], col = new THREE.Color();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  for (let i = 0; i < N; i++) { const [x, y] = polar(rng() * TAU, 62 + rng() ** 1.4 * 190); o.push(x, y + 8, rng.range(-450, 450)); col.set(rng.pick(['#ffffff', '#9fc8ff', '#c7a6ff', '#8ff0ff'])); c.push(col.r, col.g, col.b); }
  g.setAttribute('off', new THREE.InstancedBufferAttribute(new Float32Array(o), 3)); g.setAttribute('tint', new THREE.InstancedBufferAttribute(new Float32Array(c), 3)); g.instanceCount = N;
  const u = { uShift: { value: 0 }, uWarp: { value: 0 } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: 'attribute vec3 off,tint; uniform float uShift,uWarp; varying vec3 vC; varying vec2 vU; void main(){ vec3 c=off; c.z=mod(off.z+450.+uShift,900.)-450.; c.z+=position.y*(1.+uWarp*85.); vec3 s=normalize(cross(vec3(0.,0.,1.),cameraPosition-c)); c+=s*position.x*(.12+uWarp*.3); vU=vec2(position.x,position.y); vC=tint; gl_Position=projectionMatrix*viewMatrix*vec4(c,1.); }', fragmentShader: 'varying vec3 vC; varying vec2 vU; uniform float uWarp; void main(){ gl_FragColor=vec4(vC*(1.-vU.x*vU.x)*smoothstep(0.,.2,vU.y)*smoothstep(1.,.6,vU.y)*uWarp*1.3,1.); }' }));
  m.frustumCulled = false; group.add(m); return u;
}

// ---------------------------------------------------------------- estrutura
// perfil do casco: t de 0 (parapeito) a 1 (anel da cúpula)
const PROF = new THREE.CatmullRomCurve3([[40.4, 2.9], [42.8, 7], [42.7, 12.4], [39, 18.2], [31.5, 22.6], [22, 25.4], [13, 26.2]].map(([r, y]) => new THREE.Vector3(r, y, 0)));
const prof = (t) => PROF.getPointAt(Math.min(1, Math.max(0, t)));
const T_GLASS = 0.62;

// viga curva que acompanha o casco no ângulo a, saliente para dentro
function rib(a, w, depth, t0 = 0, t1 = 1, n = 22, sink = 0) {
  const pos = [], ca = Math.cos(a), sa = Math.sin(a), at = (r, y, u) => new THREE.Vector3(ca * r - sa * u, y, sa * r + ca * u), sec = [];
  for (let i = 0; i <= n; i++) { const t = t0 + ((t1 - t0) * i) / n, p = prof(t), q = prof(t + 0.004), o = prof(t - 0.004), dx = q.x - o.x, dy = q.y - o.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l; sec.push([[0, 1], [depth * 0.75, 1], [depth, 0.62], [depth, -0.62], [depth * 0.75, -1], [0, -1]].map(([d, k]) => at(p.x + nx * (d + sink), p.y + ny * (d + sink), k * w * 0.5))); }
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), mid = new THREE.Vector3(), nn = new THREE.Vector3();
  for (let i = 0; i < n; i++) { const c = new THREE.Vector3(); for (const v of sec[i]) c.add(v); for (const v of sec[i + 1]) c.add(v); c.divideScalar(12); for (let k = 0; k < 6; k++) { const A = sec[i][k], B = sec[i][(k + 1) % 6], D = sec[i + 1][k], E = sec[i + 1][(k + 1) % 6]; e1.subVectors(B, A); e2.subVectors(D, A); nn.crossVectors(e1, e2); mid.copy(A).add(E).multiplyScalar(0.5).sub(c); for (const v of nn.dot(mid) > 0 ? [A, B, D, B, E, D] : [A, D, B, B, D, E]) pos.push(v.x, v.y, v.z); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
// trecho do casco entre dois valores de t, visto por dentro
const shell = (t0, t1, a0 = 0, a1 = TAU, n = 12, m = 160, inset = 0) => skin(n, m, (t, a) => { const p = prof(t0 + (t1 - t0) * t); return [Math.cos(a) * (p.x - inset), p.y, Math.sin(a) * (p.x - inset)]; }, a0, a1);

// chapa recortada: contorno em (u, v), espessura e
const plate = (pts, e) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: e, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 }).translate(0, 0, -e / 2);
const FIN = plate([[1.1, 0], [-0.55, 0], [0.75, 1.35], [1.35, 1.35]], 0.08), WING = [-1, 1].map((e) => plate([[e * 0.8, -1.1], [e * 0.8, 1], [e * 2.7, 2.1], [e * 2.7, 0.7]], 0.12)), TRIM = [-1, 1].map((e) => plate([[e * 1, -0.86], [e * 1, -0.55], [e * 2.55, 1.05], [e * 2.55, 0.8]], 0.2));

// nave de transporte, nariz em +z
function shuttle(b, color, k = 1, dark = '#2a3358') {
  const M = (g, c, p, r, s, o = {}) => b.add(g, c, { p: p.map((v) => v * k), r, s: (Array.isArray(s) ? s : [s, s, s]).map((v) => v * k), tex: 'metal', shade: 0.15, ...o });
  M(lathe([[0.02, -3], [0.78, -2.9], [1.12, -2], [1.2, -0.4], [1.05, 1.1], [0.6, 2.5], [0.02, 3.3]], 36), '#e6eaf6', [0, 1.75, 0], [Math.PI / 2, 0, 0], [1, 1, 0.78]);
  M(lathe([[0.02, -1.5], [0.6, -1.2], [0.76, -0.1], [0.55, 1], [0.02, 1.6]], 28), '#1c3a66', [0, 2.3, 0.95], [Math.PI / 2 + 0.12, 0, 0], [1, 1, 0.72], { tex: 'plain', shade: 0 });
  for (const q of [-0.5, 0.5, 1.4]) M(new THREE.TorusGeometry(0.72, 0.045, 6, 30, Math.PI), '#cfd6ec', [0, 2.28 - q * 0.08, 0.9 + q * 0.75], [0, 0, 0], [1 - Math.abs(q) * 0.24, 0.8 - Math.abs(q) * 0.14, 1]);
  M(new THREE.TorusGeometry(1.17, 0.06, 8, 44), color, [0, 1.75, -0.9], [0, 0, 0], [1, 0.8, 1.6]);
  for (const e of [-1, 1]) {
M(WING[(e + 1) / 2], color, [0, 1.5, 0], [-Math.PI / 2 + Math.PI, 0, 0], [1, -1, 1]); M(TRIM[(e + 1) / 2], '#e6eaf6', [0, 1.5, 0], [-Math.PI / 2 + Math.PI, 0, 0], [1, -1, 1]);
    M(lathe([[0.02, -1.5], [0.36, -1.45], [0.46, -0.6], [0.44, 0.7], [0.3, 1.25], [0.02, 1.35]], 24), dark, [e * 2.6, 1.42, -1.6], [Math.PI / 2, 0, 0], 1); M(G.cyl, '#8fe6ff', [e * 2.6, 1.42, -3.08], [Math.PI / 2, 0, 0], [0.27, 0.06, 0.27], { glow: true }); M(new THREE.TorusGeometry(0.46, 0.05, 8, 26), color, [e * 2.6, 1.42, -1.2], [0, 0, 0], 1);
    M(FIN, color, [e * 0.45, 2.3, -1.7], aimed(0, Math.PI / 2, e * -0.3), 1); M(G.ball, e > 0 ? '#7fffc0' : '#ff7a8a', [e * 3.02, 1.42, -1.6], [0, 0, 0], 0.09, { glow: true });
  }
  M(G.cyl, '#8fe6ff', [0, 1.75, -3], [Math.PI / 2, 0, 0], [0.5, 0.06, 0.4], { glow: true });
  return M;
}

export function buildNave(renderer) {
  const s = scene('nave', 11, 'metal'), { group, rng, b } = s, hull = new Batch('hull'), AMBER = '#ffc46b', CYAN = '#5fe0ff', LILAC = '#a78bff';
  addLights(group, { hemi: [0xc3ccff, 0x4a3f7a, 1.75], sunColor: 0xf4f2ff, sunInt: 2.5, sunPos: [-18, 46, -16], rimColor: 0xff7ac0, rimInt: 0.9, rimPos: [10, 12, -40], fillColor: 0x6fc8ff, fillInt: 0.7, fillPos: [26, 10, 26] });

  // ---- lá fora
  deepSpace(group, rng);
  const spins = [
    galaxy(group, rng, { pos: [-60, 112, -400], R: 215, tilt: [0.95, 0.35], arms: 2, twist: 3.1, stars: 11000, gain: 1.25 }),
    galaxy(group, rng, { pos: [70, 150, 400], R: 190, tilt: [-0.7, 0.5], arms: 3, twist: 2.6, core: '#fff0d0', arm: '#59d6e6', knot: '#ffb05c', stars: 8000, spin: 0.016 }),
    galaxy(group, rng, { pos: [-440, 130, 120], R: 120, tilt: [1.15, -0.5], arms: 4, twist: 2.2, core: '#ffd0e6', arm: '#c78bff', knot: '#ff8f5c', spin: 0.02 }),
    galaxy(group, rng, { pos: [330, 175, -330], R: 90, tilt: [0.5, 0.9], arms: 2, twist: 4, core: '#ffe9b8', arm: '#8fb6ff', knot: '#7fffe0', spin: 0.02 }),
    galaxy(group, rng, { pos: [-300, 70, 380], R: 80, tilt: [1.3, 0.2], arms: 2, twist: 2.8, core: '#ffcf9a', arm: '#ff9ad0', knot: '#fff0a0' }),
    galaxy(group, rng, { pos: [120, 420, -60], R: 170, tilt: [0.4, 0.3], arms: 3, twist: 3, core: '#fff2dc', arm: '#8f9cff', knot: '#ff7ab8', spin: 0.014 }),
  ];
  const giant = planet(group, { pos: [345, 62, -100], R: 84, air: '#ffb27a', tilt: 0.36, ring: '#f0cfa0', body: `float w=fb(vec3(vL.x*3.,vL.y*9.,vL.z*3.)+uTime*.01); float y=vL.y*7.+w*1.5; float k=.5+.5*sin(y*2.6), m=fb(vec3(vL.x*5.,vL.y*26.,vL.z*5.));
    c=mix(vec3(.72,.36,.2),vec3(.98,.84,.62),k); c=mix(c,vec3(.52,.2,.2),smoothstep(.52,.72,m)*.7); vec3 o=normalize(vec3(-.86,-.3,.35)); float t=length((vL-o)*vec3(1.,2.1,1.)); c=mix(c,vec3(.9,.32,.16),smoothstep(.3,.16,t)); c=mix(c,vec3(1.,.8,.62),smoothstep(.05,.0,abs(t-.24)));` });
  const world = planet(group, { pos: [-335, 34, -150], R: 74, air: '#7fc4ff', tilt: -0.3, body: `float n=fb(vL*2.6+3.), m=fb(vL*7.); float land=smoothstep(.49,.53,n+m*.08-.02); c=mix(vec3(.02,.12,.34),vec3(.05,.34,.55),smoothstep(.36,.5,n)); c=mix(c,mix(vec3(.16,.34,.24),vec3(.62,.46,.34),smoothstep(.4,.62,m)),land); c=mix(c,vec3(.95,.97,1.),smoothstep(.74,.86,abs(vL.y)+m*.12)); float cl=smoothstep(.5,.7,fb(vL*4.+vec3(uTime*.012,fb(vL*5.)*1.6,0.))); c=mix(c,vec3(1.),cl*.85); float night=smoothstep(.05,-.25,dot(N,uS)); c+=0.;
    c+=vec3(40.,26.,9.)*night*land*(1.-cl)*pow(h3(floor(vL*95.)),16.);` });
  planet(group, { pos: [-222, 100, -66], R: 13, air: '#9a94b0', body: 'float n=fb(vL*5.); vec3 g=floor(vL*6.), e=fract(vL*6.)-.5; float k=h3(g), r=length(e); c=vec3(.5,.48,.54)*(.55+n*.8); bump=(smoothstep(.34,.28,r)-smoothstep(.28,.1,r)*1.4)*step(.45,k)*.35;' });
  blackHole(group, [300, 96, 270], 26);
  const sol = glowSprite('#fff2d8', 120, 0.9); sol.position.copy(STAR).multiplyScalar(620); group.add(sol); const halo = glowSprite('#ff9ac0', 330, 0.24); halo.position.copy(sol.position); group.add(halo);
  const warp = warpLines(group, rng);
  // cinturão de asteroides
  const belt = new THREE.Group(), ab = new Batch('rock'); for (let i = 0; i < 58; i++) { const a = (i / 58) * TAU, [x, z] = polar(a + rng.range(-0.05, 0.05), rng.range(120, 230)), q = rng.range(0.6, 2.6) * (i % 11 ? 1 : 2.2); ab.add([G.rock, G.rockB, G.rockC][i % 3], rng.pick(['#8f86a8', '#a08c8c', '#74708f']), { p: [x, rng.range(-6, 40) + Math.sin(a * 2) * 12, z], r: [rng() * 6, rng() * 6, 0], s: [q, q * rng.range(0.6, 0.9), q * rng.range(0.8, 1.2)] }); } ab.build(belt, { shadow: false }); group.add(belt);
  // naves em patrulha
  const patrol = [['#ff8a5c', 86, 13, 0.1, 0], ['#5fd0e6', 104, 25, -0.075, 2], ['#c79bff', 94, 32, 0.085, 4.2], ['#ffd45e', 126, 9, -0.06, 5.4]].map(([c, r, y, v, o]) => { const root = new THREE.Group(), q = new Batch('metal'); shuttle(q, c, 1.5); q.build(root, { shadow: false }); for (const e of [-1, 1]) { const g = glowSprite('#8fe6ff', 5, 0.7); g.position.set(e * 3.9, 2.1, -5); root.add(g); } group.add(root); return { root, r, y, v, o }; });

  // ---- quadra
  battleFloor(group, renderer, rng, {
    base: '#414b72', tex: 'plain', line: 'rgba(190,240,255,.95)', soft: 'rgba(120,190,255,.2)',
    paint(ctx, S, m, r) {
      ctx.translate(S / 2, S / 2);
      const poly = (r0, r1, a0, a1, fill) => { ctx.beginPath(); ctx.arc(0, 0, r1, a0, a1); ctx.arc(0, 0, r0, a1, a0, true); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); };
      // chapas em anéis, com chanfro claro, rebites, grelhas e tampas
      const rings = [0, 5.7, 8.2, 11.4, 13.2, 16.6, 19.6, 21.4, 24.4, 27];
      for (let k = 1; k < rings.length; k++) {
        const r0 = rings[k - 1] * m, r1 = rings[k] * m, n = [8, 16, 16, 32, 32, 32, 64, 48, 64][k - 1], grate = k === 4 || k === 7;
        for (let i = 0; i < n; i++) {
          const a0 = (i / n) * TAU + (k % 2 ? 0 : Math.PI / n), a1 = a0 + TAU / n, am = (a0 + a1) / 2, g = 5 / r1;
          poly(r0, r1, a0, a1, '#161b34'); poly(r0 + 5, r1 - 5, a0 + g, a1 - g, '#6d78a8'); poly(r0 + 9, r1 - 5, a0 + g * 1.8, a1 - g, grate ? '#252c4c' : r.pick(['#4a5580', '#434d77', '#505c8a', '#3e4870']));
          ctx.save(); ctx.rotate(am);
          if (grate) { ctx.fillStyle = '#0f1328'; const h = ((r1 - r0) - 34) / 7; for (let q = 0; q < 7; q++) ctx.fillRect(r0 + 20 + q * h, -((a1 - a0) * r0) * 0.36, h * 0.55, (a1 - a0) * r0 * 0.72); }
          else { const w = (a1 - a0) * r0 * 0.5 - 20, W = (a1 - a0) * r1 * 0.5 - 22; for (const [x, y] of [[r0 + 22, w], [r0 + 22, -w], [r1 - 18, W], [r1 - 18, -W]]) if (w > 14) { ctx.fillStyle = '#222845'; ctx.beginPath(); ctx.arc(x, y, 6, 0, TAU); ctx.fill(); ctx.fillStyle = '#8f9cce'; ctx.beginPath(); ctx.arc(x - 1.5, y - 1.5, 3.4, 0, TAU); ctx.fill(); }
            const cx = (r0 + r1) / 2, sz = Math.min(r1 - r0, w * 2); if (r() < 0.3 && k > 1) { ctx.strokeStyle = 'rgba(16,20,42,.75)'; ctx.lineWidth = 4; ctx.strokeRect(cx - sz * 0.24, -sz * 0.24, sz * 0.48, sz * 0.48); ctx.strokeStyle = 'rgba(150,170,220,.35)'; ctx.lineWidth = 2; ctx.strokeRect(cx - sz * 0.24 + 3, -sz * 0.24 + 3, sz * 0.48, sz * 0.48); } else if (r() < 0.22) { ctx.fillStyle = 'rgba(255,196,107,.8)'; for (let q = 0; q < 3; q++) ctx.fillRect(cx - 20 + q * 15, -sz * 0.2, 7, sz * 0.4); } }
          ctx.restore();
        }
      }
      // canaletas de luz e faixa de segurança
      for (const [q, w, c] of [[8.2, 0.12, CYAN], [16.6, 0.12, LILAC], [21.4, 0.1, CYAN]]) { for (const [f, o] of [[7, 0.1], [3.4, 0.22], [1, 1]]) { ctx.globalAlpha = o; ctx.strokeStyle = c; ctx.lineWidth = w * m * f; ctx.beginPath(); ctx.arc(0, 0, q * m, 0, TAU); ctx.stroke(); } } ctx.globalAlpha = 1;
      for (let i = 0; i < 180; i++) { const a = (i / 180) * TAU; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 24.75 * m, Math.sin(a) * 24.75 * m); ctx.lineTo(Math.cos(a + 0.018) * 24.75 * m, Math.sin(a + 0.018) * 24.75 * m); ctx.lineTo(Math.cos(a + 0.034) * 25.5 * m, Math.sin(a + 0.034) * 25.5 * m); ctx.lineTo(Math.cos(a + 0.016) * 25.5 * m, Math.sin(a + 0.016) * 25.5 * m); ctx.closePath(); ctx.fillStyle = '#f2b54a'; ctx.fill(); }
      for (let i = 0; i < 420; i++) { const a = r() * TAU, q = Math.sqrt(r()) * 25 * m, l = r.range(20, 130), e = r() * TAU; ctx.strokeStyle = r() < 0.5 ? 'rgba(180,196,240,.13)' : 'rgba(10,12,30,.2)'; ctx.lineWidth = r.range(1, 3); ctx.beginPath(); ctx.moveTo(Math.cos(a) * q, Math.sin(a) * q); ctx.lineTo(Math.cos(a) * q + Math.cos(e) * l, Math.sin(a) * q + Math.sin(e) * l); ctx.stroke(); }
    },
  });

  // ---- convés: anel baixo, degrau iluminado e mezanino
  const D = 1.1, RISE = 32.4, stairs = [[Math.PI / 4, 4.4], [Math.PI * 0.75, 4.4], [-Math.PI / 4, 4.4], [-Math.PI * 0.75, 4.4], [0, 5], [Math.PI, 5], [-Math.PI / 2 - 0.2, 3.4], [-Math.PI / 2 + 0.2, 3.4], [Math.PI / 2 - 0.2, 3.4], [Math.PI / 2 + 0.2, 3.4]];
  hull.add(band(25.7, -0.02, RISE, -0.02), '#5a6592', { shade: 0 }).add(band(RISE, -0.02, RISE, D), '#38416c', { shade: 0 }).add(band(RISE, D, 40.6, D), '#69749f', { shade: 0 });
  hull.add(band(RISE - 0.08, D - 0.1, RISE + 0.3, D + 0.02), '#cfd6ee', { shade: 0 }).add(band(RISE - 0.08, D - 0.32, RISE - 0.08, D - 0.1), '#cfd6ee', { shade: 0 });
  for (const [r, c, w] of [[27.2, CYAN, 0.09], [31.4, AMBER, 0.07]]) hull.add(band(r, 0.01, r + w, 0.01), c, { glow: true });
  for (const [a, w] of stairs) { b.at(Math.cos(a) * RISE, 0, Math.sin(a) * RISE, -a); for (let k = 0; k < 3; k++) { b.add(G.box, '#8a95c2', { p: [-0.25 - k * 0.5, (D * (3 - k)) / 8, 0], s: [0.52, (D * (3 - k)) / 4, w], sharp: true }).add(G.box, CYAN, { p: [-0.52 - k * 0.5, (D * (3 - k)) / 4 - 0.05, 0], s: [0.03, 0.05, w - 0.2], glow: true }); } for (const e of [-1, 1]) { b.add(limbGeometry([[-1.7, 0.95, e * w / 2], [-0.1, 2.1, e * w / 2], [0.5, 2.15, e * w / 2]], [0.05, 0.05], { sides: 8, segs: 12 }), '#dfe5fa'); for (const [x, y0, y1] of [[-1.6, 0, 1], [-0.1, 0, 2.1]]) b.add(G.cyl6, '#aab4da', { p: [x, (y0 + y1) / 2, e * w / 2], s: [0.045, y1 - y0, 0.045] }); } b.at(); }
  // guarda-corpo com painéis de vidro, aberto nas escadas
  const openAt = (a) => stairs.some(([q, w]) => Math.abs(Math.atan2(Math.sin(a - q), Math.cos(a - q))) * RISE < w / 2 + 0.15), glassRail = [];
  for (let i = 0, n = 120; i < n; i++) { const a0 = (i / n) * TAU, a1 = ((i + 1) / n) * TAU, am = (a0 + a1) / 2; if (openAt(a0) || openAt(a1) || openAt(am)) continue; const p = (a, y) => [Math.cos(a) * (RISE + 0.2), y, Math.sin(a) * (RISE + 0.2)]; b.add(G.cyl6, '#aab4da', { p: p(a0, D + 0.5), s: [0.045, 1, 0.045] }).add(G.cyl6, '#aab4da', { p: p(a1, D + 0.5), s: [0.045, 1, 0.045] }).add(limbGeometry([p(a0, D + 1.02), p(am, D + 1.02), p(a1, D + 1.02)], [0.06, 0.06], { sides: 7, segs: 2 }), '#e6eaf8'); glassRail.push(band(RISE + 0.2, D + 0.12, RISE + 0.2, D + 0.92, a0 + 0.006, a1 - 0.006, 1)); }
  const clear = new THREE.MeshBasicMaterial({ color: 0x8fdcff, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }); for (const g of glassRail) group.add(new THREE.Mesh(g, clear));

  // ---- casco
  hull.add(band(40.6, D, 40.6, 2.5), '#59648f', { shade: 0 }).add(band(40, 2.5, 40.6, 2.5).scale(1, 1, 1), '#aab4da', { shade: 0 }).add(band(39.7, 2.5, 39.7, 2.9), '#cfd6ee', { shade: 0 }).add(band(39.7, 2.9, 40.6, 2.9), '#dfe5fa', { shade: 0 }).add(band(39.95, 2.34, 39.95, 2.42), AMBER, { glow: true });
  hull.add(shell(T_GLASS, 1, 0, TAU, 14), '#4d5887', { shade: 0 });
  // frisos horizontais
  for (const [t, q, c] of [[0.24, 0.22, '#b9c2e4'], [0.46, 0.18, '#a3add6'], [T_GLASS, 0.5, '#cfd6ee'], [0.8, 0.26, '#8f9ac8'], [1, 0.62, '#cfd6ee']]) { const p = prof(t); hull.add(new THREE.TorusGeometry(p.x - 0.1, q, 10, 160), c, { p: [0, p.y, 0], r: [Math.PI / 2, 0, 0], tex: 'alloy', shade: 0 }); }
  for (const [t, c, d] of [[T_GLASS, CYAN, 0.62], [1, AMBER, 0.75]]) { const p = prof(t); hull.add(new THREE.TorusGeometry(p.x - d, 0.07, 6, 160), c, { p: [0, p.y - 0.12, 0], r: [Math.PI / 2, 0, 0], glow: true }); }
  // nervuras: oito principais e montantes finos (o janelão da proa fica livre)
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU + TAU / 48, main = i % 3 === 1, bow = Math.abs(Math.atan2(Math.sin(a + Math.PI / 2), Math.cos(a + Math.PI / 2))) < 0.2; if (bow) continue;
    hull.add(rib(a, main ? 1.7 : 0.5, main ? 1.5 : 0.5, 0, main ? 1 : T_GLASS + 0.02, main ? 30 : 18), main ? '#dfe4f6' : '#aab4da', { tex: main ? 'metal' : 'alloy', shade: 0 });
    if (!main) hull.add(G.box, '#c3cbe8', { p: [Math.cos(a) * 40.35, 3.15, Math.sin(a) * 40.35], r: [0, -a, 0], s: [1, 0.9, 0.9], tex: 'alloy' });
    if (main) {
      for (const e of [-1, 1]) hull.add(rib(a + (e * 0.55) / 40, 0.09, 0.05, 0.02, 0.97, 30, 1.48), i % 2 ? CYAN : LILAC, { glow: true });
      const at = (r, y, u = 0) => [Math.cos(a) * r - Math.sin(a) * u, y, Math.sin(a) * r + Math.cos(a) * u];
      b.add(G.box, '#c3cbe8', { p: at(39.6, D + 1.6), r: [0, -a, 0], s: [2.4, 3.2, 2.7] }).add(G.box, '#59648f', { p: at(38.36, D + 1.2), r: [0, -a, 0], s: [0.12, 1.5, 1.9], sharp: true }).add(G.box, AMBER, { p: at(38.28, D + 1.75), r: [0, -a, 0], s: [0.05, 0.1, 1.5], glow: true });
      for (let k = 0; k < 4; k++) b.add(G.box, '#262d4e', { p: at(38.28, D + 0.75 + k * 0.2), r: [0, -a, 0], s: [0.05, 0.09, 1.5], sharp: true });
      // dutos subindo ao lado da nervura
      for (const e of [-1, 1]) for (const k of [0, 1]) { const pts = [0, 0.15, 0.32, 0.5, 0.7, 0.96].map((t) => { const p = prof(t); return at(p.x - 0.85, p.y - 0.1, e * (1.15 + k * 0.36)); }); hull.add(limbGeometry(pts, [0.13, 0.13], { sides: 8, segs: 34 }), k ? '#d98a68' : '#7f8bbd', { tex: 'alloy', shade: 0 }); }
    }
  }
  // forro: luminárias, ventilação e painéis entre as nervuras
  for (let i = 0; i < 40; i++) { const a = ((i + 0.5) / 40) * TAU; for (const [t, w, l, c] of [[0.7, 0.3, 2.6, i % 2 ? '#e6ecff' : null], [0.88, 0.24, 1.6, i % 2 ? null : '#ffdca8']]) { const p = prof(t), q = prof(t + 0.01), sl = Math.atan2(q.y - p.y, p.x - q.x), o = { p: [Math.cos(a) * (p.x - 0.12), p.y - 0.16, Math.sin(a) * (p.x - 0.12)], r: aimed(0, -a, -sl) }; hull.add(G.box, '#262d4e', { ...o, s: [w * 4 + 0.3, 0.16, l + 0.3], sharp: true, tex: 'metal' }); if (c) hull.add(G.box, c, { ...o, s: [w * 4, 0.24, l], glow: true }); else for (let k = -2; k <= 2; k++) hull.add(G.box, '#7f8bbd', { p: [Math.cos(a) * (p.x - 0.12 + k * 0.24 * Math.cos(sl)), p.y - 0.16 - k * 0.24 * Math.sin(sl), Math.sin(a) * (p.x - 0.12 + k * 0.24 * Math.cos(sl))], r: aimed(0, -a, -sl), s: [0.1, 0.24, l], sharp: true, tex: 'metal' }); } }
  // cúpula de vidro e anel de luz suspenso
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + TAU / 16; hull.add(limbGeometry([0, 0.35, 0.7, 1].map((t) => { const q = 12.8 * Math.cos((t * Math.PI) / 2); return [Math.cos(a) * q, 26.2 + Math.sin((t * Math.PI) / 2) * 4.6, Math.sin(a) * q]; }), [0.24, 0.2], { sides: 8, segs: 16 }), '#cfd6ee', { tex: 'alloy', shade: 0 }); hull.add(limbGeometry([[Math.cos(a) * 12.6, 26, Math.sin(a) * 12.6], [Math.cos(a) * 10.6, 22.4, Math.sin(a) * 10.6]], [0.11, 0.11], { sides: 7, segs: 3 }), '#aab4da', { tex: 'metal' }); }
  hull.add(new THREE.TorusGeometry(10.4, 0.5, 14, 120), '#e6eaf8', { p: [0, 22.2, 0], r: [Math.PI / 2, 0, 0], tex: 'alloy', shade: 0 }).add(new THREE.TorusGeometry(10.4, 0.2, 8, 120), '#fff4dc', { p: [0, 21.72, 0], r: [Math.PI / 2, 0, 0], glow: true }).add(new THREE.TorusGeometry(9.78, 0.08, 6, 120), CYAN, { p: [0, 22.2, 0], r: [Math.PI / 2, 0, 0], glow: true });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; hull.add(G.box, '#4d5887', { p: [Math.cos(a) * 10.5, 22.3, Math.sin(a) * 10.5], r: [0, -a, 0], s: [1.5, 0.8, 0.9], tex: 'metal' }); }
  const glass = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 vW,vN; void main(){ vW=position; vN=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 vW,vN; void main(){ vec3 V=normalize(cameraPosition-vW); float f=pow(1.-abs(dot(normalize(vN),V)),3.); float a=atan(vW.z,vW.x)*24./6.2832; float s=fract(a+vW.y*.035); float k=smoothstep(.12,.2,s)*smoothstep(.34,.28,s)+.6*smoothstep(.4,.42,s)*smoothstep(.47,.45,s); gl_FragColor=vec4(vec3(.35,.55,.95)*(f*.35+k*.028+.012),1.); }' });
  group.add(new THREE.Mesh(shell(0, T_GLASS, 0, TAU, 16), glass)); group.add(new THREE.Mesh(skin(8, 64, (t, a) => { const q = 12.8 * Math.cos((t * Math.PI) / 2); return [Math.cos(a) * q, 26.2 + Math.sin((t * Math.PI) / 2) * 4.6, Math.sin(a) * q]; }), glass));

  // ---- popa (atrás do jogador): antepara com comporta e colunas do reator
  { const h = 0.36, a0 = Math.PI / 2 - h, a1 = Math.PI / 2 + h, bz = (x) => Math.sqrt(39 * 39 - x * x);
    hull.add(band(39, D, 39, 11.4, a0, a1, 40), '#6d78a8', { shade: 0 }).add(band(39, 11.4, 42.4, 11.4, a0, a1, 40), '#aab4da', { shade: 0 }).add(band(38.9, 11, 38.9, 11.14, a0, a1, 40), CYAN, { glow: true });
    for (const e of [-1, 1]) b.add(G.box, '#cfd6ee', { p: [e * 13.9, 6.3, bz(13.9) + 0.6], r: [0, e * 0.36, 0], s: [1.3, 10.6, 3.4] });
    b.at(0, D, 38.2);
    for (const e of [-1, 1]) { b.add(G.box, '#dfe4f6', { p: [e * 4.9, 3.6, 0], s: [1.4, 7.2, 2.2] }).add(G.box, AMBER, { p: [e * 4.12, 3.4, -1.02], s: [0.1, 6.4, 0.1], glow: true }).add(G.box, '#59648f', { p: [e * 2.02, 3.2, 0.3], s: [3.98, 6.4, 0.7], sharp: true });
      for (let k = 0; k < 3; k++) b.add(G.box, '#7f8bbd', { p: [e * 2.05, 1.15 + k * 2.05, -0.14], s: [3.3, 1.6, 0.26] }).add(G.box, '#38416c', { p: [e * 2.05, 1.15 + k * 2.05, -0.28], s: [2.2, 0.9, 0.12], sharp: true });
      for (let k = 0; k < 9; k++) b.add(G.box, k % 2 ? '#262d4e' : '#f2b54a', { p: [e * 0.3, 0.4 + k * 0.7, -0.08], r: [0, 0, 0], s: [0.42, 0.7, 0.12], sharp: true });
      b.add(G.box, '#262d4e', { p: [e * 5, 2.2, -1.16], s: [0.7, 1, 0.14], sharp: true }).add(G.box, '#7fffc0', { p: [e * 5, 2.35, -1.25], s: [0.46, 0.4, 0.05], glow: true });
    }
    b.add(G.box, '#dfe4f6', { p: [0, 7.3, 0], s: [11.2, 1.5, 2.3] }).add(G.box, CYAN, { p: [0, 7.3, -1.18], s: [6, 0.16, 0.06], glow: true }).add(G.box, '#262d4e', { p: [0, 7.75, -1.18], s: [6.6, 0.28, 0.06], sharp: true }); for (let k = 0; k < 5; k++) b.add(G.cone, AMBER, { p: [-2 + k, 6.86, -1.2], r: [Math.PI, 0, 0], s: [0.2, 0.3, 0.04], glow: true });
    b.at();
    for (const e of [-1, 1]) { const x = e * 9.5, z = bz(9.5) - 1.7;
      b.add(lathe([[2.1, 0], [2.1, 0.5], [1.5, 0.9], [1.6, 1.6], [1.15, 1.8]]), '#c3cbe8', { p: [x, D, z] }).add(lathe([[1.15, 0], [1.6, 0.2], [1.5, 0.9], [2, 1.2], [1.6, 2.1]]), '#c3cbe8', { p: [x, 8.6, z] }); for (const y of [4.2, 5.9, 7.4]) b.add(new THREE.TorusGeometry(1.22, 0.13, 8, 40), '#dfe4f6', { p: [x, y, z], r: [Math.PI / 2, 0, 0] }); for (let k = 0; k < 4; k++) b.add(G.cyl6, '#7f8bbd', { p: [x + Math.cos(k * 1.571 + 0.78) * 1.32, 5.8, z + Math.sin(k * 1.571 + 0.78) * 1.32], s: [0.08, 6, 0.08] });
      for (let k = 0; k < 3; k++) b.add(limbGeometry([[x + e * 0.9, 9.7 - k * 0.42, z], [x + e * (1.7 + k * 0.3), 9.6 - k * 0.42, z + 0.25], ...[8.6 - k * 0.5, 5, 1.1].map((y) => [x + e * (2.1 + k * 0.42), y, bz(9.5 + 2.1 + k * 0.42) - 0.3])], [0.16, 0.16], { sides: 9, segs: 26 }), ['#d98a68', '#7f8bbd', '#5fb8d6'][k], { tex: 'alloy' });
      const m = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 6.2, 36, 1, true), new THREE.ShaderMaterial({ uniforms: { uTime: WIND, uP: reactor }, vertexShader: 'varying vec3 vP,vN,vW; void main(){ vP=position; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: `varying vec3 vP,vN,vW; uniform float uTime,uP; ${NOISE} void main(){ float a=atan(vP.z,vP.x); vec3 q=vec3(cos(a)*1.6,vP.y*.8-uTime*1.1,sin(a)*1.6); float n=fb(q+fb(q*1.7+uTime*.3)); float f=abs(dot(normalize(vN),normalize(cameraPosition-vW))); vec3 c=mix(vec3(.10,.12,.5),vec3(.35,.85,1.),smoothstep(.35,.65,n)); c+=vec3(.9,.95,1.)*pow(f,5.)*(.3+n*.55+uP*.5); c*=.55+.75*f; gl_FragColor=vec4(c*(1.+uP*.4),1.);${OUT}` })); m.position.set(x, 5.8, z); group.add(m); const g = glowSprite('#6fd4ff', 9, 0.22); g.position.set(x, 5.8, z - 1); group.add(g); } }

  // ---- mobiliário
  const crew = () => { const c = rng.pick([['#3f7fd0', '#26335c'], ['#e0803f', '#26335c'], ['#eef0fa', '#4a557f'], ['#7a5cc4', '#26335c']]); return { skin: rng.pick(['#f0c5a0', '#d99e74', '#a56b48', '#7a4a32', '#5b3727']), hair: rng.pick(['#2b2230', '#5a3a28', '#b5763c', '#8a8790', '#d9b46a', '#6f8fd0']), top: c[0], leg: c[1], long: rng() < 0.5, hat: null }; };
  const holo = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), hb = [];
  const panel = (x, y, z, ry, w, h, c, rx = 0) => { // tela holográfica com gráficos próprios
    const q = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')), new THREE.Vector3(1, 1, 1)); if (b.parent) q.premultiply(b.parent);
    const put = (px, py, sw, sh, k) => { const g = new THREE.PlaneGeometry(sw, sh).translate(px, py, 0.01); const col = new THREE.Color(c).multiplyScalar(k), arr = []; for (let i = 0; i < 4; i++) arr.push(col.r, col.g, col.b); g.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3)); g.applyMatrix4(q); hb.push(g); };
    put(0, 0, w, h, 0.22); for (const e of [-1, 1]) { put(0, (e * h) / 2, w, 0.03, 1); put((e * w) / 2, 0, 0.03, h, 1); }
    const n = Math.floor(w / 0.22) - 2; for (let i = 0; i < n; i++) { const v = h * (0.12 + 0.42 * Math.abs(Math.sin(i * 0.9 + x)) * rng.range(0.6, 1)); put(-w / 2 + 0.3 + i * 0.22, -h / 2 + 0.12 + v / 2, 0.12, v, 0.8); } for (let i = 0; i < 3; i++) put(-w / 2 + w * 0.3, h / 2 - 0.16 - i * 0.12, w * rng.range(0.2, 0.42), 0.045, 1);
  };
  const seat = (x, z, ry, c = '#4a5fa8') => { const co = Math.cos(ry), si = Math.sin(ry), at = (u, y, v) => [x + co * u + si * v, y, z - si * u + co * v]; b.add(G.cyl, '#8f9ac8', { p: at(0, 0.06, 0), s: [0.4, 0.1, 0.4] }).add(G.cyl6, '#8f9ac8', { p: at(0, 0.28, 0), s: [0.09, 0.4, 0.09] }).add(G.box, c, { p: at(0, 0.52, 0.08), r: [0, ry, 0], s: [0.82, 0.2, 0.86], tex: 'plain' }).add(G.box, c, { p: at(0, 1.12, -0.36), r: aimed(-0.12, ry, 0), s: [0.8, 1.2, 0.2], tex: 'plain' }); for (const e of [-1, 1]) b.add(G.box, '#cfd6ee', { p: at(e * 0.46, 0.8, 0.05), r: [0, ry, 0], s: [0.12, 0.1, 0.7], sharp: true }); };
  // ponte de comando, na proa: três postos, tela larga e cadeira do capitão
  b.at(0, D, -36.6, Math.PI);
  b.add(G.box, '#7f8bbd', { p: [0, 0.14, 0], s: [15, 0.28, 5] }).add(G.box, CYAN, { p: [0, 0.16, -2.52], s: [14.4, 0.06, 0.05], glow: true }).add(G.box, CYAN, { p: [0, 0.16, 2.52], s: [14.4, 0.06, 0.05], glow: true });
  for (let k = -1; k <= 1; k++) { const x = k * 4.6; b.add(G.box, '#dfe4f6', { p: [x, 0.78, 1.7], s: [3.7, 1, 0.8] }).add(G.box, '#262d4e', { p: [x, 1.36, 1.5], r: [-0.42, 0, 0], s: [3.4, 0.1, 0.95], sharp: true }); for (let j = 0; j < 14; j++) b.add(G.box, rng.pick([CYAN, AMBER, '#7fffc0', '#ff8fb0', LILAC]), { p: [x - 1.4 + (j % 7) * 0.46, 1.36 + (j > 6 ? 0.12 : -0.07), j > 6 ? 1.72 : 1.3], r: [-0.42, 0, 0], s: [0.28, 0.06, 0.16], glow: true }); panel(x, 2.35, 2.1, Math.PI, 3, 1.1, [CYAN, AMBER, LILAC][k + 1]); for (const e of [-1, 1]) { seat(x + e * 0.85, 0.5, 0); person(b, rng, x + e * 0.85, 0.02, 0.46, e * -0.12, { pose: 'sit', arms: 'hold', o: crew() }); } }
  b.at();
  // salas de estar viradas para o espaço, com mapa estelar holográfico
  for (const a of [0, Math.PI]) {
    const [x, z] = polar(a, 35.6); b.at(x, D, z, -a + Math.PI / 2);
    for (const e of [-1, 1]) { const arc = (r0, y0, r1, y1) => skin(1, 26, (t, q) => { const r = r0 + (r1 - r0) * t; return [e * 4.6 + Math.cos(q) * r, y0 + (y1 - y0) * t, 1.4 - Math.sin(q) * r]; }, 0.35, Math.PI - 0.35), c = e > 0 ? '#c4587a' : '#4a5fb8', put = (g) => { const v = g.attributes.position.array; b.add(g, c, { tex: 'plain', shade: 0.1 }); const w = new THREE.BufferGeometry(); w.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); const id = Array.from(g.index.array).reverse(); w.setIndex(id); w.computeVertexNormals(); b.add(w, c, { tex: 'plain', shade: 0.1 }); }; for (const q of [[1.7, 0.1, 1.7, 0.6], [1.7, 0.6, 2.4, 0.64], [2.4, 0.6, 2.62, 1.3], [2.62, 1.3, 2.85, 1.3], [2.85, 1.3, 2.85, 0]]) put(arc(...q)); for (let k = 0; k < 3; k++) if ((k + e) % 3) { const q = Math.PI * (0.28 + k * 0.22), ry = Math.atan2(-Math.cos(q), Math.sin(q)); person(b, rng, e * 4.6 + Math.cos(q) * 2.15, 0.04, 1.4 - Math.sin(q) * 2.15, ry, { pose: 'sit', arms: rng.pick(['talk', 'drink', 'rest']), o: crew() }); } b.add(lathe([[0.5, 0], [0.12, 0.12], [0.12, 0.4], [0.75, 0.5], [0.02, 0.56]]), '#dfe4f6', { p: [e * 4.6, 0, 1.3] }).add(G.cyl, '#ffffff', { p: [e * 4.6 + 0.3, 0.62, 1.2], s: [0.07, 0.14, 0.07], tex: 'plain' }); }
    b.add(lathe([[1.15, 0], [1.05, 0.15], [0.5, 0.35], [0.62, 0.8], [1.2, 0.98], [1.1, 1.05], [0.02, 1]]), '#c3cbe8', { p: [0, 0, 0.6] }).add(new THREE.TorusGeometry(1.1, 0.05, 8, 48), CYAN, { p: [0, 1.04, 0.6], r: [Math.PI / 2, 0, 0], glow: true }); person(b, rng, -1.5, 0, 0.3, 1.5, { arms: 'talk', o: crew() }); person(b, rng, 1.5, 0, 0.9, -1.6, { arms: 'read', o: crew() }); b.at();
  }
  const maps = [0, Math.PI].map((a) => { const [x, z] = polar(a, 36.2), h = new THREE.Group(), upd = galaxy(h, rng, { pos: [0, 0, 0.001], R: 1.5, tilt: [0, 0], arms: 2, twist: 3, core: '#d8ffff', arm: '#4fd0ff', knot: '#ffffff', spin: 0.5, gain: 1.2 }); h.position.set(x, D + 2, z); h.lookAt(0, D + 38, 0); group.add(h); return upd; });
  // jardins hidropônicos em cápsulas de vidro
  const tube = new THREE.MeshLambertMaterial({ color: 0xbfefff, emissive: 0x3f7f98, transparent: true, opacity: 0.27, depthWrite: false, side: THREE.DoubleSide });
  for (const c of [Math.PI / 4 - 0.26, Math.PI / 4 + 0.26, Math.PI * 0.75 - 0.26, Math.PI * 0.75 + 0.26]) for (const e of [-1, 0, 1]) { const a = c + e * 0.082, [x, z] = polar(a, 35.6), H = 2.7; b.add(lathe([[1.05, 0], [1.05, 0.35], [0.86, 0.55], [0.9, 0.75], [0.02, 0.72]]), '#c3cbe8', { p: [x, D, z] }).add(lathe([[0.9, 0], [0.95, 0.15], [0.7, 0.4], [0.02, 0.45]]), '#c3cbe8', { p: [x, D + 0.7 + H, z] }).add(G.cyl, '#ffb8e6', { p: [x, D + 0.68 + H, z], s: [0.72, 0.05, 0.72], glow: true }).add(G.cyl, '#5d4838', { p: [x, D + 0.76, z], s: [0.8, 0.1, 0.8], tex: 'dirt' }); b.leaves.rosette(rng, e ? 'fern' : 'palm', x, D + 0.8, z, e ? 0.92 : 1.05, rng.pick(['#5da85a', '#6fc47a', '#4f9a7a']), e ? 16 : 13, 0.3); if (e) bush(b, rng, x, D + 0.7, z, 0.45, '#5da85a', rng.pick(['#ff9ad0', '#ffe07a'])); const m = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, H, 30, 1, true), tube); m.position.set(x, D + 0.75 + H / 2, z); group.add(m); }
  for (const a of [Math.PI / 4 - 0.4, Math.PI * 0.75 + 0.4]) { const [x, z] = polar(a, 35.2); person(b, rng, x, D, z, -a + (a < 1 ? 0 : Math.PI), { arms: 'read', o: crew() }); }
  // hangar: dois transportes, carga e mecânicos
  for (const [a, c] of [[-Math.PI / 4 + 0.27, '#ff8a5c'], [-Math.PI * 0.75 - 0.27, '#4fc4d8']]) {
    const [x, z] = polar(a, 35.6), e = x > 0 ? 1 : -1; b.at(x, D, z, -a + (e > 0 ? 0 : Math.PI)); shuttle(b, c, 0.92);
    for (const [u, v] of [[0, 1.7], [-0.8, -1.4], [0.8, -1.4]]) b.add(limbGeometry([[u * 0.7, 1.1, v], [u, 0.12, v + 0.1]], [0.09, 0.07], { sides: 8, segs: 3 }), '#8f9ac8').add(G.cyl, '#4d5887', { p: [u, 0.07, v + 0.1], s: [0.28, 0.12, 0.28] });
    b.add(new THREE.TorusGeometry(3.05, 0.07, 6, 60), AMBER, { p: [0, 0.03, 0], r: [Math.PI / 2, 0, 0], s: [1, 1.15, 0.3], glow: true }); person(b, rng, -1.9, 0, 1.6, 1.9, { arms: 'read', o: crew() }); person(b, rng, -2.2, 0, -2.6, 0.9, { arms: 'wave', o: crew() });
    b.at();
  }
  for (const c of [-Math.PI / 4 - 0.24, -Math.PI * 0.75 + 0.24]) for (let k = 0; k < 6; k++) { const a = c + ((k % 3) - 1) * 0.052, top = k > 2, [x, z] = polar(a + (top ? 0.02 : 0), 35.8 + (k % 2) * 0.5); if (top && k === 5) continue; crate(b, x, D + (top ? 1.35 : 0), z, -a + rng.range(-0.12, 0.12), ['#e08a4a', '#5f7fd0', '#8f9ac8'][k % 3], 1.3); }
  for (const a of [-Math.PI / 4 - 0.05, -Math.PI * 0.75 + 0.05, Math.PI / 4, Math.PI * 0.75]) { const [x, z] = polar(a, 36.4); b.at(x, D, z, -a + Math.PI / 2); b.add(lathe([[0.8, 0], [0.7, 0.2], [0.35, 0.5], [0.4, 1], [0.9, 1.15], [0.02, 1.2]]), '#dfe4f6', { p: [0, 0, 0] }); panel(0, 1.95, 0, Math.PI, 1.9, 1.1, rng.pick([CYAN, LILAC, '#7fffc0'])); person(b, rng, 0, 0, -1.3, 0, { arms: 'hold', o: crew() }); b.at(); }
  hull.build(group, { shadow: false }); b.build(group);
  { const n = hb.reduce((q, g) => q + g.attributes.position.count, 0), P = new Float32Array(n * 3), K = new Float32Array(n * 3), I = []; let o = 0; for (const g of hb) { P.set(g.attributes.position.array, o * 3); K.set(g.attributes.color.array, o * 3); for (const i of g.index.array) I.push(i + o); o += g.attributes.position.count; g.dispose(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(K, 3)); g.setIndex(I); group.add(new THREE.Mesh(g, holo)); }

  // luz pulsando pelo degrau, no ritmo dos golpes
  const uB = { uTime: WIND, uP: { value: 0 } }; group.add(new THREE.Mesh(band(RISE - 0.05, 0.12, RISE - 0.05, 0.62, 0, TAU, 160), new THREE.ShaderMaterial({ uniforms: uB, vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 vP; uniform float uTime,uP; void main(){ float a=atan(vP.z,vP.x)/6.2832, y=(vP.y-.12)/.5; vec2 q=vec2(fract(a*180.),y); float cell=smoothstep(.0,.12,q.x)*smoothstep(1.,.88,q.x)*smoothstep(0.,.15,y)*smoothstep(1.,.85,y); float w=pow(.5+.5*sin(a*6.2832*8.-uTime*2.4),6.); vec3 c=vP.z>0.?vec3(.16,.85,.78):vec3(.95,.24,.36); gl_FragColor=vec4(c*cell*(.28+w*.8+uP*.7)+vec3(.01,.012,.03),1.);${OUT}` })));
  for (const [a, c, r] of [[Math.PI / 2, 0x6fd4ff, 33], [-Math.PI / 2, 0xff9ac8, 33], [0, 0xffc890, 34], [Math.PI, 0x8fb0ff, 34]]) { const [x, z] = polar(a, r), l = new THREE.PointLight(c, 110, 26, 1.8); l.position.set(x, 6, z); group.add(l); }

  // drones de manutenção e tripulação andando junto às janelas
  const drones = Array.from({ length: 5 }, (_, i) => { const root = new THREE.Group(), q = new Batch('metal'), c = ['#ff9a6a', '#5fd0e6', '#ffd45e', '#a78bff', '#7fe0a8'][i]; q.add(lathe([[0.02, -0.42], [0.34, -0.3], [0.55, 0], [0.42, 0.28], [0.02, 0.38]], 30), '#e6eaf8').add(new THREE.TorusGeometry(0.56, 0.08, 8, 36), c, { r: [Math.PI / 2, 0, 0] }).add(G.ball, '#1c2444', { p: [0, 0.02, 0.4], s: [0.26, 0.2, 0.16], tex: 'plain' }).add(G.ball, '#8ff6ff', { p: [0, 0.02, 0.53], s: [0.1, 0.1, 0.05], glow: true }).add(G.cyl6, '#aab4da', { p: [0.16, 0.5, -0.05], s: [0.02, 0.36, 0.02] }).add(G.ball, c, { p: [0.16, 0.7, -0.05], s: 0.05, glow: true }); for (const e of [-1, 1]) q.add(limbGeometry([[e * 0.5, 0, 0], [e * 0.78, 0.06, 0], [e * 0.86, -0.12, 0]], [0.05, 0.05], { sides: 7, segs: 6 }), '#aab4da').add(new THREE.TorusGeometry(0.22, 0.05, 8, 24), '#cfd6ee', { p: [e * 0.88, -0.2, 0], r: [Math.PI / 2, 0, 0] }).add(G.cyl, '#8ff6ff', { p: [e * 0.88, -0.22, 0], s: [0.17, 0.02, 0.17], glow: true }).add(limbGeometry([[e * 0.18, -0.3, 0.1], [e * 0.28, -0.55, 0.18], [e * 0.14, -0.72, 0.28]], [0.035, 0.03], { sides: 6, segs: 7 }), '#8f9ac8'); q.build(root); root.scale.setScalar(1.15); group.add(root); return { root, o: i * 1.257, r: 29.5 + (i % 2) * 2, y: 5.4 + (i % 3) * 1.3, d: i % 2 ? 1 : -1, q: i * 1.257 }; });
  const folks = Array.from({ length: 9 }, (_, i) => ({ w: walker(group, rng), a: -0.35 + (i / 9) * 1.1 * Math.PI, r: i % 2 ? 37.95 : 38.05, d: i % 2 ? 1 : -1, v: rng.range(0.85, 1.15) }));
  const dust = motes(group, rng, { count: 120, colors: ['#cfe6ff', '#c7a6ff', '#ffe0b8'], size: 2.8, area: 34, top: 20, speed: 0.22, opacity: 0.45 });
  let boost = 0, jump = 0, w = 0, shift = 0;
  s.tick.push((t, dt) => {
    boost *= Math.exp(-1.3 * dt); jump = Math.max(0, jump - dt); w += ((jump > 0 ? 1 : 0) - w) * (1 - Math.exp(-2.6 * dt)); shift = (shift + dt * (6 + w * 520)) % 900; warp.uShift.value = shift; warp.uWarp.value = w; uB.uP.value = boost; reactor.value = Math.max(boost, w);
    for (const f of spins) f(dt); for (const f of maps) f(dt); giant.rotation.y += dt * 0.015; world.rotation.y += dt * 0.01; belt.rotation.y += dt * 0.006; dust.update(t);
    for (const { root, r, y, v, o } of patrol) { const a = o + t * v; root.position.set(Math.cos(a) * r, y + Math.sin(t * 0.5 + o) * 2, Math.sin(a) * r); root.rotation.set(0, -a + (v < 0 ? Math.PI : 0), Math.sign(v) * -0.3); }
    for (const q of drones) { q.q += dt * q.d * (0.12 + boost * 0.3); q.root.position.set(Math.cos(q.q) * q.r, q.y + Math.sin(t * 1.6 + q.o) * 0.35, Math.sin(q.q) * q.r); q.root.rotation.set(0.1, -q.q - Math.PI / 2, Math.sin(t * 1.6 + q.o) * 0.12); }
    // vão e voltam diante das janelas, sem atravessar a antepara da popa
    for (const f of folks) { const L = Math.PI * 1.62, k = (((f.a + 9 + t * 0.03 * f.v * 1) % (2 * L)) + 2 * L) % (2 * L), up = k < L, a = 2.16 + (up ? k : 2 * L - k); f.w.root.position.set(Math.cos(a) * f.r, D, Math.sin(a) * f.r); f.w.root.rotation.y = -a + (up ? 0 : Math.PI); f.w.update(t, f.v); }
  });
  return finish(s, { fog: 0x10163a, density: 0.0016, exposure: 1.08, barrier: 0x7fd8ff, stone: '#8f9ac8' }, { react(kind) { if (kind === 'basic') boost = Math.max(boost, 0.3); else boost = 1; if (kind === 'special') jump = Math.max(jump, 1.4); else if (kind === 'ko') jump = 7; } });
}
const reactor = { value: 0 };

// contêiner de carga com cantoneiras, trincos e luz de estado
export function crate(b, x, y, z, ry, color, q = 1) {
  const co = Math.cos(ry), si = Math.sin(ry), at = (u, v, w) => [x + (co * u + si * w) * q, y + v * q, z + (-si * u + co * w) * q], put = (c, p, s, o = {}) => b.add(G.box, c, { p: at(...p), r: [0, ry, 0], s: s.map((k) => k * q), sharp: true, tex: 'metal', shade: 0.15, ...o });
  put(color, [0, 0.5, 0], [0.92, 0.92, 0.92], { sharp: false });
  for (const u of [-1, 1]) for (const w of [-1, 1]) { put('#dfe4f6', [u * 0.45, 0.5, w * 0.45], [0.14, 1, 0.14]); }
  for (const v of [0.05, 0.95]) for (const e of [-1, 1]) { put('#c3cbe8', [0, v, e * 0.46], [0.8, 0.1, 0.1]); put('#c3cbe8', [e * 0.46, v, 0], [0.1, 0.1, 0.8]); }
  for (const e of [-1, 1]) { put('#262d4e', [0, 0.52, e * 0.465], [0.5, 0.42, 0.04]); put('#7fffc0', [0.14, 0.62, e * 0.49], [0.12, 0.05, 0.02], { glow: true }); put(mix(color, '#ffffff', 0.35), [-0.08, 0.42, e * 0.49], [0.26, 0.06, 0.02]); }
}
