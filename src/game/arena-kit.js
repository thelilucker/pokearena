// Ferramentas das arenas: tudo é geometria e textura geradas por código.
// As peças são fundidas em uma malha por textura (Batch), com cor por vértice,
// relevo pintado e luz suave; a folhagem usa cartões instanciados (Foliage).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { FLOOR_RADIUS } from './world-kit.js';
import { leafTexture, paintMaterial } from './paint-textures.js';

// relógio do vento, avançado por world.update
export const WIND = { value: 0 };

export const TAU = Math.PI * 2;

export function seeded(seed) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (a, b) => a + (b - a) * next();
  next.pick = (list) => list[Math.floor(next() * list.length)];
  return next;
}

export const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  plane: new THREE.PlaneGeometry(1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 28),
  cyl6: new THREE.CylinderGeometry(1, 1, 1, 8),
  taper: new THREE.CylinderGeometry(0.62, 1, 1, 24, 6),
  cone: new THREE.ConeGeometry(1, 1, 26, 5),
  ball: new THREE.SphereGeometry(1, 24, 16),
  rock: rockGeometry(1),
  rockB: rockGeometry(2),
  rockC: rockGeometry(3),
  crystal: crystalGeometry(),
};

// Rocha com planos cortados: esfera densa limitada por facetas aleatórias, com
// arestas levemente amaciadas. A textura completa o detalhe fino.
function rockGeometry(seed) {
  const rng = seeded(seed * 97), g = new THREE.IcosahedronGeometry(1, 9), p = g.attributes.position, v = new THREE.Vector3();
  const cuts = Array.from({ length: 13 }, () => ({ n: new THREE.Vector3(rng.range(-1, 1), rng.range(-0.8, 1), rng.range(-1, 1)).normalize(), d: rng.range(0.66, 0.92) }));
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    let r = 1.05;
    for (const c of cuts) { const k = v.dot(c.n); if (k > 0.05) { const q = c.d / k, m = Math.max(0, 0.07 - Math.abs(r - q)) / 0.07; r = Math.min(r, q) - m * m * 0.017; } }
    r += Math.sin(v.x * 9 + v.y * 7) * Math.cos(v.z * 8) * 0.012;
    p.setXYZ(i, v.x * r, v.y * r, v.z * r);
  }
  return smoothNormals(g);
}

// normais médias entre vértices coincidentes de uma malha não indexada
function smoothNormals(g) {
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, sum = new Map();
  const key = (i) => `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i), a = sum.get(k) || [0, 0, 0]; a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); sum.set(k, a); }
  for (let i = 0; i < p.count; i++) { const a = sum.get(key(i)), l = Math.hypot(...a) || 1; n.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); }
  return g;
}

// Deforma por posição: vértices coincidentes continuam soldados.
export function roughGeometry(geo, amount) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = Math.sin(x * 5.3 + y * 3.7) * Math.cos(z * 4.9 - y * 2.3);
    const k = 1 + n * amount;
    p.setXYZ(i, x * k, y * k, z * k);
  }
  geo.computeVertexNormals();
  return geo;
}

function crystalGeometry() {
  const body = new THREE.CylinderGeometry(0.72, 1, 1.5, 6).translate(0, 0.75, 0).toNonIndexed();
  const tip = new THREE.ConeGeometry(0.72, 0.6, 6).translate(0, 1.8, 0).toNonIndexed();
  const g = mergeGeometries([body, tip]);
  g.computeVertexNormals();
  return g;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();
const _n = new THREE.Vector3();
const _k = new THREE.Color();
const SHADOW_R = 40;
const ROCKS = [G.rock, G.rockB, G.rockC];

// metal: chapas com emendas e rebites, e reflexo falso do ambiente. polar segue a
// curvatura do casco da nave; sem polar, a projeção acompanha a face da peça.
const METALS = ['metal', 'hull', 'alloy']; // alloy: sem emendas, para tubos e vigas finas
function metalMaterial(kind) {
  const polar = kind === 'hull';
  const m = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 64, specular: 0x6f7ba8 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 tpos,tnor; varying vec3 vTp,vTn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTp=tpos; vTn=tnor;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTp,vTn; float pn(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}').replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 an=abs(vTn); vec2 cell, u, w;
      ${polar ? `cell=vec2(2.6,1.72); float R=length(vTp.xz), v=an.y>.75?R:vTp.y*1.15; float row=floor(v/cell.y); float nn=an.y>.75?floor(6.2832*(row+.5)*cell.y/cell.x):96.;
        float x=atan(vTp.z,vTp.x)/6.283185*nn+pn(vec2(row,3.)); u=vec2(x,v/cell.y); w=vec2(length(vec2(dFdx(vTp.x),dFdx(vTp.z)))+length(vec2(dFdy(vTp.x),dFdy(vTp.z))),fwidth(v));`
    : `cell=vec2(1.9,1.3); vec2 q=an.y>.65?vTp.xz:an.x>an.z?vTp.zy:vTp.xy; float row=floor(q.y/cell.y); u=q/cell; w=fwidth(q);`}
      vec2 c=floor(u), f=fract(u), e=min(f,1.-f)*cell; float aa=max(w.x,w.y), fade=${kind === 'alloy' ? '0.' : '1.-smoothstep(.05,.22,aa)'}, k=pn(c), d=min(e.x,e.y);
      diffuseColor.rgb*=.9+.18*k*step(.001,fade); float seam=1.-smoothstep(.012,.03+aa,d); diffuseColor.rgb*=1.-.62*seam*fade;
      diffuseColor.rgb*=1.+.16*fade*smoothstep(.03,.04+aa,d)*(1.-smoothstep(.05,.07+aa,d));
      if(k>.62) diffuseColor.rgb*=1.-.3*fade*(1.-smoothstep(.0,.02+aa,abs(d-cell.y*.2)));
      float rv=length(e-vec2(.12)*(cell.y/1.3)); diffuseColor.rgb*=1.-.45*fade*(1.-smoothstep(.02,.035+aa,rv)); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 V=normalize(vViewPosition), R=reflect(-V,normal); float F=.1+.9*pow(1.-abs(dot(V,normal)),3.); float b=smoothstep(.1,.5,R.y)*smoothstep(.95,.6,R.y)+.35*smoothstep(-.2,-.5,R.y);
        totalEmissiveRadiance+=(vec3(.34,.42,.72)*b+vec3(.2,.08,.2)*smoothstep(.2,.8,R.x))*F*(.35+diffuseColor.rgb*.65); }`);
  };
  m.customProgramCacheKey = () => kind;
  return m;
}

// Normais em 8 bits e cores em 16: metade do tamanho, sem diferença visível.
// Depois de enviada à placa de vídeo, a cópia na memória principal é solta.
function compact(g) {
  const pack = (name, T, k) => { const a = g.attributes[name]; if (!a) return; const q = new T(a.array.length); for (let i = 0; i < q.length; i++) q[i] = Math.round(Math.min(1, Math.max(-1, a.array[i])) * k); g.setAttribute(name, new THREE.BufferAttribute(q, a.itemSize, true)); };
  pack('normal', Int8Array, 127); pack('tnor', Int8Array, 127); pack('color', Uint16Array, 65535);
  g.computeBoundingSphere(); g.computeBoundingBox();
  const free = function () { this.array = null; };
  for (const a of [...Object.values(g.attributes), g.index]) a.onUpload(free);
  return g;
}

export class Batch {
  constructor(tex = 'plain') { this.tex = tex; this.solid = new Map(); this.glow = []; this.parent = null; this.leaves = new Foliage(); }

  // sistema local para montar conjuntos (casas, móveis); sem argumentos, volta ao mundo
  at(x, y, z, ry = 0) {
    this.parent = x === undefined ? null : new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1, 1, 1));
    this.leaves.parent = this.parent;
    return this;
  }

  // o: { p, r, s, tex, glow, shade, sharp, cap } — shade escurece a base; cap
  // pinta o alto da peça: { color, from } (from: fração da altura)
  add(geo, color, { p = [0, 0, 0], r = [0, 0, 0], s = 1, glow = false, shade = 0.22, tex = null, sharp = false, cap = null } = {}) {
    if (Array.isArray(s)) _s.set(...s); else _s.setScalar(s);
    let src = geo, own = null;
    const least = Math.min(_s.x, _s.y, _s.z), most = Math.max(_s.x, _s.y, _s.z);
    // caixas de tamanho médio ganham cantos arredondados de verdade
    if (geo === G.box && !glow && !sharp && least > 0.28 && most < 13) {
      own = src = new RoundedBoxGeometry(_s.x, _s.y, _s.z, 2, Math.min(0.13, least * 0.18));
      _s.set(1, 1, 1);
    }
    const g = src.clone(); // vértices compartilhados: bem menos memória que triângulos soltos
    if (!g.index) { const c = g.attributes.position.count, id = new Uint32Array(c); for (let i = 0; i < c; i++) id[i] = i; g.setIndex(new THREE.BufferAttribute(id, 1)); }
    g.morphAttributes = {};
    own?.dispose();
    const tint = g.attributes.color?.array; // cor própria da geometria, se houver
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.clearGroups();
    g.computeBoundingBox();
    const { min, max } = g.boundingBox, pos = g.attributes.position, nor = g.attributes.normal, n = pos.count;
    const col = new Float32Array(n * 3), tp = glow ? null : new Float32Array(n * 3), tn = glow ? null : new Float32Array(n * 3);
    _c.set(color);
    const h = max.y - min.y || 1, off = p[0] * 0.37 + p[2] * 0.61;
    for (let i = 0; i < n; i++) {
      const k = glow ? 1 : 1 - shade * (1 - (pos.getY(i) - min.y) / h) ** 1.4;
      col[i * 3] = _c.r * k; col[i * 3 + 1] = _c.g * k; col[i * 3 + 2] = _c.b * k;
      if (tint) { col[i * 3] *= tint[i * 3]; col[i * 3 + 1] *= tint[i * 3 + 1]; col[i * 3 + 2] *= tint[i * 3 + 2]; }
      if (cap) {
        const y = (pos.getY(i) - min.y) / h, e = Math.sin(Math.atan2(pos.getZ(i), pos.getX(i)) * 9) * 0.05 + Math.sin(Math.atan2(pos.getZ(i), pos.getX(i)) * 23) * 0.025;
        const t = ramp(y + e, cap.from - 0.04, cap.from + 0.04); _k.set(cap.color);
        col[i * 3] += (_k.r - col[i * 3]) * t; col[i * 3 + 1] += (_k.g - col[i * 3 + 1]) * t; col[i * 3 + 2] += (_k.b - col[i * 3 + 2]) * t;
      }
      if (glow) continue;
      tp[i * 3] = pos.getX(i) * _s.x + off; tp[i * 3 + 1] = pos.getY(i) * _s.y + p[1]; tp[i * 3 + 2] = pos.getZ(i) * _s.z + off;
      _n.set(nor.getX(i) / _s.x, nor.getY(i) / _s.y, nor.getZ(i) / _s.z).normalize();
      tn[i * 3] = _n.x; tn[i * 3 + 1] = _n.y; tn[i * 3 + 2] = _n.z;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (!glow) { g.setAttribute('tpos', new THREE.BufferAttribute(tp, 3)); g.setAttribute('tnor', new THREE.BufferAttribute(tn, 3)); }
    _e.set(r[0], r[1], r[2]);
    _m.compose(_p.set(...p), _q.setFromEuler(_e), _s);
    if (this.parent) _m.premultiply(this.parent);
    g.applyMatrix4(_m);
    if (glow) this.glow.push(g);
    else {
      const key = tex || (ROCKS.includes(geo) ? 'rock' : geo === G.crystal ? 'ice' : this.tex);
      if (!this.solid.has(key)) this.solid.set(key, []);
      this.solid.get(key).push(g);
    }
    return this;
  }

  build(group, { shadow = true } = {}) {
    const flush = (list, mat) => {
      const mesh = new THREE.Mesh(compact(mergeGeometries(list)), mat);
      for (const g of list) g.dispose();
      group.add(mesh);
      return mesh;
    };
    // a luz só projeta sombra perto da quadra: o que está longe vai em outra malha
    const near = (q) => { q.computeBoundingSphere(); const { center: c, radius } = q.boundingSphere; return Math.hypot(c.x, c.z) - radius < SHADOW_R; };
    for (const [name, list] of this.solid) for (const cast of [true, false]) {
      const some = list.filter((q) => near(q) === cast); if (!some.length) continue;
      const m = flush(some, METALS.includes(name) ? metalMaterial(name) : paintMaterial(name)); m.castShadow = shadow && cast; m.receiveShadow = cast;
    }
    if (this.glow.length) flush(this.glow, new THREE.MeshBasicMaterial({ vertexColors: true }));
    this.leaves.build(group);
    this.solid.clear(); this.glow = []; // as peças soltas já foram unidas
  }
}

// ---------------------------------------------------------------- folhagem
// Cartões de folhas instanciados. A normal vem do volume da copa, então a luz
// envolve a árvore inteira em vez de marcar cada cartão.
const CARD = {
  broad: () => new THREE.PlaneGeometry(1, 1),
  needle: () => bent(1.15, 0.3), snowpine: () => bent(1.25, 0.3), fern: () => bent(1, 0.75), palm: () => bent(1, 0.95),
};
function bent(w, k) {
  const g = new THREE.PlaneGeometry(w, 1, 2, 6).translate(0, 0.5, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i), a = y * k * 1.5; p.setXYZ(i, x, Math.sin(a) / (k * 1.5), -(1 - Math.cos(a)) / (k * 1.5) - Math.abs(x) * 0.22 * y); }
  g.computeVertexNormals();
  return g;
}

export class Foliage {
  constructor() { this.kinds = new Map(); this.parent = null; }

  // dir: para onde o cartão aponta; n: normal de iluminação
  add(kind, x, y, z, size, color, q, n) {
    const v = new THREE.Vector3(x, y, z), rot = q.clone(), nn = n.clone();
    if (this.parent) { v.applyMatrix4(this.parent); const pq = new THREE.Quaternion().setFromRotationMatrix(this.parent); rot.premultiply(pq); nn.applyQuaternion(pq); }
    if (!this.kinds.has(kind)) this.kinds.set(kind, []);
    this.kinds.get(kind).push({ v, rot, nn, size, color: new THREE.Color(color) });
  }

  // copa elipsoidal
  crown(rng, x, y, z, rx, ry, color, count = 60, card = 0.75) {
    const dir = new THREE.Vector3(), nz = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion(), roll = new THREE.Quaternion();
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count, a = i * 2.39996, sy = 1 - 2 * t, sr = Math.sqrt(1 - sy * sy), k = rng.range(0.78, 1.02);
      dir.set(Math.cos(a) * sr, sy, Math.sin(a) * sr);
      const look = dir.clone().add(new THREE.Vector3(rng.range(-0.7, 0.7), rng.range(-0.2, 0.8), rng.range(-0.7, 0.7))).normalize();
      q.setFromUnitVectors(nz, look).multiply(roll.setFromAxisAngle(nz, rng() * TAU));
      const c = mix(mix(color, '#0d2b33', 0.42), mix(color, '#f6f7a0', 0.24), ramp(sy + rng.range(-0.35, 0.35), -0.9, 0.95));
      this.add('broad', x + dir.x * rx * k, y + dir.y * ry * k, z + dir.z * rx * k, Math.min(rx, ry) * card * rng.range(0.8, 1.25), c, q, dir);
    }
  }

  // roseta de folhas longas saindo do chão ou do tronco
  rosette(rng, kind, x, y, z, size, color, count = 9, tilt = 0.75) {
    const e = new THREE.Euler(), q = new THREE.Quaternion();
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + rng.range(-0.25, 0.25), t = tilt * rng.range(0.7, 1.2);
      // o cartão curva para -z local: gira para apontar para fora
      e.set(-t, a, 0, 'YXZ'); q.setFromEuler(e);
      this.add(kind, x, y, z, size * rng.range(0.8, 1.15), mix(color, rng() > 0.5 ? '#eaf59a' : '#0f3a35', rng.range(0, 0.25)), q, _n.set(-Math.sin(a) * 0.4, 0.9, -Math.cos(a) * 0.4).normalize());
    }
  }

  build(group) {
    for (const [kind, all] of this.kinds) for (const cast of [true, false]) {
      const list = all.filter((l) => (Math.hypot(l.v.x, l.v.z) < SHADOW_R) === cast); if (!list.length) continue;
      const g = CARD[kind](), nAttr = new Float32Array(list.length * 3);
      const mat = new THREE.MeshLambertMaterial({ map: leafTexture(kind), alphaTest: 0.45, side: THREE.DoubleSide });
      mat.onBeforeCompile = (sh) => {
        sh.uniforms.uTime = WIND;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aN; uniform float uTime; varying vec3 vSoft;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\n vSoft=normalize(normalMatrix*aN); { vec3 o=instanceMatrix[3].xyz; float s=sin(uTime*1.3+o.x*.21+o.z*.17)*.05+sin(uTime*3.1+o.x+o.y)*.02; transformed.x+=s*(position.y+.6); transformed.y+=s*.5*position.x; }');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSoft;')
          .replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize(vSoft); vec3 nonPerturbedNormal=normal;')
          // luz que atravessa a folha
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*vec3(.13,.15,.05);');
      };
      mat.customProgramCacheKey = () => 'foliage';
      const mesh = new THREE.InstancedMesh(g, mat, list.length), S = new THREE.Vector3();
      list.forEach((l, i) => { mesh.setMatrixAt(i, _m.compose(l.v, l.rot, S.setScalar(l.size))); mesh.setColorAt(i, l.color); nAttr.set([l.nn.x, l.nn.y, l.nn.z], i * 3); });
      g.setAttribute('aN', new THREE.InstancedBufferAttribute(nAttr, 3));
      mesh.castShadow = mesh.receiveShadow = cast;
      mesh.frustumCulled = false;
      group.add(mesh);
    }
    this.kinds.clear();
  }
}

// Galho ou tronco orgânico ao longo de pontos, com raio por ponto e sulcos.
export function limbGeometry(points, radii, { sides = 18, segs = 22, flare = 0 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((q) => new THREE.Vector3(...q))), fr = curve.computeFrenetFrames(segs), pos = [], idx = [], v = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, c = curve.getPointAt(t), k = t * (radii.length - 1), j = Math.min(radii.length - 2, Math.floor(k)), r = radii[j] + (radii[j + 1] - radii[j]) * (k - j);
    for (let a = 0; a <= sides; a++) {
      const w = (a / sides) * TAU, base = flare * Math.exp(-t * 11), q = r * (1 + 0.06 * Math.sin(w * 5 + t * 6) + base * (0.55 + 0.6 * Math.max(0, Math.sin(w * 5 + 1))));
      v.copy(c).addScaledVector(fr.normals[i], Math.cos(w) * q).addScaledVector(fr.binormals[i], Math.sin(w) * q);
      pos.push(v.x, v.y, v.z);
      if (i < segs && a < sides) { const m = i * (sides + 1) + a, n = m + sides + 1; idx.push(m, m + 1, n, m + 1, n + 1, n); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- terreno
// Anel que começa na borda do piso. height(x, z, r) e color(x, z, y, r).
export function terrain(group, { inner = FLOOR_RADIUS - 0.4, outer = 170, rings = 96, segs = 200, height, color, tex = 'grass', cliff = null, cliffColor }) {
  const pos = [], col = [], idx = [];
  for (let i = 0; i <= rings; i++) {
    const r = inner + (outer - inner) * Math.pow(i / rings, 1.9);
    for (let j = 0; j <= segs; j++) {
      const a = (j / segs) * TAU;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const y = i === 0 ? -0.06 : height(x, z, r);
      pos.push(x, y, z);
      _c.set(color(x, z, y, r));
      col.push(_c.r, _c.g, _c.b);
      if (i < rings && j < segs) {
        const q = i * (segs + 1) + j, w = q + segs + 1;
        idx.push(q, q + 1, w, q + 1, w + 1, w);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.setAttribute('tpos', g.attributes.position.clone());
  g.setAttribute('tnor', g.attributes.normal.clone());
  const mesh = new THREE.Mesh(g, paintMaterial(tex, { cliff, cliffColor, rim: 0 }));
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

export const wave = (x, z, k = 1) => Math.sin(x * 0.11 * k + 1.3) * Math.cos(z * 0.09 * k - 0.7) * 0.6 + Math.sin((x + z) * 0.047 * k) * 0.4;
export const ramp = (v, a, b) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// serra: ruído com cristas vivas, para montanhas
export function ridge(x, z) {
  const hs = (a, c) => { const q = Math.sin(a * 127.1 + c * 311.7) * 43758.5453; return q - Math.floor(q); };
  const n = (a, c) => { const i = Math.floor(a), j = Math.floor(c), u = a - i, v = c - j, p = u * u * (3 - 2 * u), q = v * v * (3 - 2 * v); return (hs(i, j) * (1 - p) + hs(i + 1, j) * p) * (1 - q) + (hs(i, j + 1) * (1 - p) + hs(i + 1, j + 1) * p) * q; };
  let r = 0, amp = 0.55, w = 1, f = 1;
  for (let i = 0; i < 6; i++) { const v = (1 - Math.abs(n(x * f + i * 17.3, z * f - i * 9.1) * 2 - 1)) ** 2 * w; r += v * amp; w = Math.min(1, v * 1.9); amp *= 0.48; f *= 2.07; }
  return r;
}
const _ca = new THREE.Color(), _cb = new THREE.Color();
export const mix = (a, b, t) => `#${_ca.set(a).lerp(_cb.set(b), t).getHexString()}`;

// ------------------------------------------------------------------- piso
// paint(ctx, S, m, rng) desenha o material; m converte unidades em pixels.
export function battleFloor(group, renderer, rng, { base, paint, line = 'rgba(255,255,255,.72)', soft = 'rgba(255,255,255,.2)', tex = 'plain' }) {
  const S = 2048, R = S / 2, m = R / FLOOR_RADIUS;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, S, S);
  ctx.save();
  paint(ctx, S, m, rng);
  ctx.restore();

  // quadra: borda, linha de meio interrompida, estrela e áreas dos treinadores
  ctx.translate(R, R);
  ctx.lineJoin = 'round';
  const arc = (r, w, style) => { ctx.beginPath(); ctx.lineWidth = w * m; ctx.strokeStyle = style; ctx.arc(0, 0, r * m, 0, TAU); ctx.stroke(); };
  arc(24.3, 0.26, line);
  arc(23.7, 0.07, soft);
  ctx.strokeStyle = line;
  ctx.lineWidth = 0.18 * m;
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(s * 6.4 * m, 0); ctx.lineTo(s * 24.2 * m, 0); ctx.stroke();
    const side = s > 0 ? '64,214,196' : '232,84,96';
    ctx.beginPath();
    ctx.moveTo(-4 * m, s * 23.9 * m); ctx.lineTo(-6.5 * m, s * 14.5 * m);
    ctx.lineTo(6.5 * m, s * 14.5 * m); ctx.lineTo(4 * m, s * 23.9 * m); ctx.closePath();
    ctx.fillStyle = `rgba(${side},.16)`; ctx.fill();
    ctx.strokeStyle = `rgba(${side},.75)`; ctx.stroke();
    ctx.strokeStyle = line;
  }
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const r = (i % 2 ? 2.1 : i % 4 ? 3.9 : 5.6) * m, a = (i / 16) * TAU;
    ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = soft; ctx.fill(); ctx.stroke();

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  // plano na altura zero, onde os pés pisam; só a borda sobe um pouco, para não se
  // misturar com a rua ou a neve que passam por baixo dela
  const geo = new THREE.RingGeometry(0, FLOOR_RADIUS, 96, 2), q = geo.attributes.position, uv = geo.attributes.uv, tp = [], tn = [], flat = FLOOR_RADIUS - 2;
  for (let i = 0; i < q.count; i++) {
    const r = Math.hypot(q.getX(i), q.getY(i)), k = r > 0.1 && r < FLOOR_RADIUS * 0.9 ? flat / r : 1;
    q.setXYZ(i, q.getX(i) * k, q.getY(i) * k, r > FLOOR_RADIUS * 0.9 ? 0.012 : 0);
    uv.setXY(i, (q.getX(i) / FLOOR_RADIUS + 1) / 2, (q.getY(i) / FLOOR_RADIUS + 1) / 2);
  }
  for (let i = 0; i < q.count; i++) { tp.push(q.getX(i), 0, -q.getY(i)); tn.push(0, 1, 0); }
  geo.setAttribute('tpos', new THREE.Float32BufferAttribute(tp, 3));
  geo.setAttribute('tnor', new THREE.Float32BufferAttribute(tn, 3));
  const floor = new THREE.Mesh(geo, paintMaterial(tex, { map, rim: 0 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);
  return floor;
}

// manchas de borda macia
export function blotches(ctx, S, rng, colors, count, min, max) {
  for (let i = 0; i < count; i++) {
    const m = /rgba\(([^)]+),\s*([\d.]+)\)/.exec(rng.pick(colors)), r = rng.range(min, max) * 1.5;
    ctx.save(); ctx.translate(rng() * S, rng() * S); ctx.rotate(rng() * Math.PI); ctx.scale(1, rng.range(0.45, 0.9));
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, `rgba(${m[1]},${m[2]})`); g.addColorStop(0.5, `rgba(${m[1]},${m[2] * 0.6})`); g.addColorStop(1, `rgba(${m[1]},0)`);
    ctx.fillStyle = g; ctx.fillRect(-r, -r, r * 2, r * 2); ctx.restore();
  }
}

export function cracks(ctx, S, rng, color, count, width = 3) {
  ctx.strokeStyle = color;
  for (let i = 0; i < count; i++) {
    let x = rng() * S, y = rng() * S, a = rng() * TAU;
    ctx.lineWidth = rng.range(1, width);
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let k = 0; k < 6; k++) { a += rng.range(-0.7, 0.7); x += Math.cos(a) * 30; y += Math.sin(a) * 30; ctx.lineTo(x, y); }
    ctx.stroke();
  }
}

// ------------------------------------------------------------------ grama
function tuftGeometry(blades, width) {
  const pos = [], nor = [], idx = [], K = 4;
  for (let b = 0; b < blades; b++) {
    const a = (b / blades) * TAU + b, ca = Math.cos(a), sa = Math.sin(a), out = 0.16 + (b % 3) * 0.13, h = 0.72 + ((b * 7) % 5) * 0.07, o = pos.length / 3;
    for (let k = 0; k <= K; k++) {
      const t = k / K, w = width * Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.78)) * (k === K ? 0.05 : 1), d = 0.05 + out * t * t, y = h * (t - 0.14 * t * t);
      pos.push(ca * d - sa * w, y, sa * d + ca * w, ca * d + sa * w, y, sa * d - ca * w);
      for (let e = 0; e < 2; e++) nor.push(ca * 0.35, 0.93, sa * 0.35);
      if (k < K) { const q = o + k * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  return g;
}

export function grassField(group, rng, { count = 5200, min = 27, max = 62, colors, height = 0.9, blades = 6, width = 0.11, spread = 1.3, patch = null, ground = () => 0, skip = () => false }) {
  const geo = tuftGeometry(blades, width);
  const uniforms = { uTime: { value: 0 }, uGust: { value: new THREE.Vector4(0, 0, 0, 0) } };
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform vec4 uGust; varying float vH;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vH = position.y;
        vec3 root = instanceMatrix[3].xyz;
        float bend = position.y * position.y;
        float sway = sin(uTime * 1.8 + root.x * 0.22 + root.z * 0.17) * 0.24 + sin(uTime * 4.3 + root.x) * 0.06;
        vec2 away = root.xz - uGust.xy;
        float d = length(away);
        float push = uGust.w * exp(-pow((d - uGust.z) * 0.22, 2.0));
        transformed.xz += (vec2(sway, sway * 0.5) + away / max(d, 0.1) * push) * bend;`);
    // base escura e ponta clara; normal única nos dois lados
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH;')
      .replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb*=mix(vec3(.3,.42,.5),vec3(1.22,1.2,.95),smoothstep(0.,.75,vH));');
  };
  mat.customProgramCacheKey = () => 'arena-grass';
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const o = new THREE.Object3D();
  let n = 0;
  for (let i = 0; i < count * 4 && n < count; i++) {
    const a = rng() * TAU, r = min + (max - min) * Math.pow(rng(), 1.3);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (skip(x, z, r) || (patch && patch(x, z, r) < rng())) continue;
    o.position.set(x, ground(x, z, r) - 0.05, z);
    o.rotation.y = rng() * TAU;
    { const w = spread * rng.range(0.8, 1.25); o.scale.set(w, height * rng.range(0.7, 1.25), w); }
    o.updateMatrix();
    mesh.setMatrixAt(n, o.matrix);
    mesh.setColorAt(n++, _c.set(rng.pick(colors)));
  }
  mesh.count = n;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  group.add(mesh);
  let gust = 99;
  return {
    gust(x, z, power) { gust = 0; uniforms.uGust.value.set(x, z, 0, power); },
    update(t, dt) {
      uniforms.uTime.value = t;
      gust += dt;
      uniforms.uGust.value.z = gust * 34;
      uniforms.uGust.value.w *= Math.exp(-1.5 * dt);
    },
  };
}

// -------------------------------------------------------------- partículas
export function motes(group, rng, { count = 200, colors, size = 6, area = 45, top = 22, speed = 1, sway = 1, additive = true, opacity = 0.9 }) {
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos.set([rng.range(-area, area), rng() * top, rng.range(-area, area)], i * 3);
    _c.set(rng.pick(colors));
    col.set([_c.r, _c.g, _c.b], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('tint', new THREE.BufferAttribute(col, 3));
  const u = { uTime: { value: 0 }, uTop: { value: top }, uSpeed: { value: speed }, uSway: { value: sway }, uSize: { value: size }, uOpacity: { value: opacity } };
  const pts = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: `attribute vec3 tint; varying vec3 vTint; uniform float uTime,uTop,uSpeed,uSway,uSize;
      void main(){ vTint=tint; vec3 p=position; float k=fract(p.x*7.13+p.z*3.7);
        p.y=mod(p.y+uTime*uSpeed*(0.6+k),uTop); p.x+=sin(uTime*(0.5+k)+p.z)*uSway; p.z+=cos(uTime*(0.4+k)+p.x)*uSway;
        vec4 mv=modelViewMatrix*vec4(p,1.0); gl_PointSize=min(uSize*(0.6+k)*22.0/-mv.z,34.0); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying vec3 vTint; uniform float uOpacity;
      void main(){ float d=length(gl_PointCoord-0.5)*2.0; float a=smoothstep(1.0,0.25,d)*uOpacity; if(a<0.02)discard; gl_FragColor=vec4(vTint,a);
      #include <colorspace_fragment>
      }`,
  }));
  pts.frustumCulled = false;
  group.add(pts);
  return { update(t) { u.uTime.value = t; }, uniforms: u };
}

// -------------------------------------------------------------------- água
export function water(group, { deep, shallow, foam = '#ffffff', horizon, y = -0.5, radius = 420, fade = 260, isles = null }) {
  const u = { uTime: { value: 0 }, uDeep: { value: new THREE.Color(deep) }, uShallow: { value: new THREE.Color(shallow) }, uFoam: { value: new THREE.Color(foam) }, uHorizon: { value: new THREE.Color(horizon) }, uFade: { value: fade } };
  // isles: [x, z, raio] — água rasa e anel de espuma em volta de cada ilha
  const nI = isles?.length || 0;
  if (nI) u.uIsle = { value: isles.map((i) => new THREE.Vector3(...i)) };
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 64), new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 vW; uniform float uTime,uFade; uniform vec3 uDeep,uShallow,uFoam,uHorizon; ${nI ? `uniform vec3 uIsle[${nI}];` : ''}
      void main(){ vec2 p=vW.xz; float r=length(p);
        p+=vec2(sin(p.y*.31+uTime*.7),cos(p.x*.27-uTime*.6))*1.6;
        float a=sin(p.x*.42+uTime*.8)*cos(p.y*.37-uTime*.5)+.5*sin((p.x+p.y)*.71+uTime);
        vec3 c=mix(uShallow,uDeep,smoothstep(38.,105.,r));
        ${nI ? `float near=9e3; for(int i=0;i<${nI};i++) near=min(near,(length(vW.xz-uIsle[i].xy)-uIsle[i].z)/(uIsle[i].z*.55+3.)); c=mix(uShallow*1.06,c,smoothstep(.05,1.1,near));` : ''}
        c=mix(c,c*1.18,step(.35,a)); float line=smoothstep(.09,.02,abs(a-.72))*(1.-smoothstep(60.,150.,r));
        c=mix(c,uFoam,line*.7); ${nI ? 'float sh=sin(near*13.-uTime*1.3+sin(p.x*.5)*.6); c=mix(c,uFoam,smoothstep(.72,.98,sh)*smoothstep(.62,.12,near)*.75);' : ''} c=mix(c,uHorizon,smoothstep(uFade*.35,uFade,r));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  group.add(mesh);
  return { mesh, update(t) { u.uTime.value = t; } };
}

// ------------------------------------------------------------- peças comuns
export function boulder(b, rng, x, y, z, s, color, tall = 1) {
  b.add(rng.pick(ROCKS), color, { p: [x, y + s * 0.3 * tall, z], r: [rng.range(-0.3, 0.3), rng() * TAU, rng.range(-0.3, 0.3)], s: [s * rng.range(0.9, 1.3), s * rng.range(0.7, 1) * tall, s * rng.range(0.9, 1.25)], shade: 0.4 });
}

export function pine(b, rng, x, y, z, h, leaf, trunk = '#5a4034', snow = null) {
  b.add(limbGeometry([[x, y - 0.3, z], [x, y + h * 0.5, z], [x, y + h * 0.97, z]], [h * 0.042, h * 0.028, 0.03], { sides: 9, segs: 7, flare: 0.5 }), trunk, { tex: 'bark' });
  const e = new THREE.Euler(), q = new THREE.Quaternion(), n = new THREE.Vector3(), kind = snow ? 'snowpine' : 'needle';
  for (let i = 0; i < 15; i++) {
    // galhos caem para fora, cobrindo a fileira de baixo
    const t = i / 14, cy = y + h * (0.24 + t * 0.73), len = h * (0.31 * (1 - t) ** 0.9 + 0.075), c = Math.round(13 - t * 7);
    for (let k = 0; k < c; k++) {
      const a = (k / c) * TAU + i * 1.1 + rng.range(-0.12, 0.12);
      e.set(-(1.9 - t * 0.12 + rng.range(-0.16, 0.16)), a, 0, 'YXZ'); q.setFromEuler(e);
      n.set(-Math.sin(a) * 0.72, 0.68, -Math.cos(a) * 0.72).normalize();
      b.leaves.add(kind, x, cy, z, len * rng.range(0.82, 1.24), mix(snow ? '#ffffff' : leaf, k % 2 ? '#0c2a30' : '#dcebd0', snow ? 0.06 + (1 - t) * 0.1 : 0.16), q, n);
    }
  }
  // ponta
  for (let k = 0; k < 4; k++) { e.set(-0.35, k * 1.57, 0, 'YXZ'); q.setFromEuler(e); b.leaves.add(kind, x, y + h * 0.93, z, h * 0.11, snow ? '#ffffff' : leaf, q, n.set(0, 1, 0)); }
}

// detail: quantidade de cartões por copa (menor nas árvores distantes)
export function leafyTree(b, rng, x, y, z, h, leaf, trunk = '#6a4a35', detail = 1) {
  const lx = rng.range(-0.07, 0.07) * h, lz = rng.range(-0.07, 0.07) * h;
  b.add(limbGeometry([[x, y - 0.3, z], [x + lx * 0.4, y + h * 0.28, z + lz * 0.2], [x + lx, y + h * 0.62, z + lz]], [h * 0.055, h * 0.036, h * 0.018], { sides: 12, segs: 10, flare: 0.6 }), trunk, { tex: 'bark' });
  const lobes = detail > 0.6 ? 5 : 3;
  for (let i = 0; i <= lobes; i++) {
    const a = (i / lobes) * TAU + rng() * 0.5, top = i === lobes, w = h * rng.range(0.2, 0.26), k = top ? 0 : h * 0.19;
    const cx = x + lx + Math.cos(a) * k, cz = z + lz + Math.sin(a) * k, cy = y + h * (top ? 0.84 : rng.range(0.56, 0.7));
    if (!top) b.add(limbGeometry([[x + lx * 0.7, y + h * 0.42, z + lz * 0.7], [(x + lx + cx) / 2, y + h * 0.53, (z + lz + cz) / 2], [cx, cy, cz]], [h * 0.02, h * 0.012, h * 0.005], { sides: 7, segs: 6 }), trunk, { tex: 'bark' });
    b.add(G.ball, mix(leaf, '#0c2b2c', 0.5), { p: [cx, cy, cz], s: [w * 0.8, w * 0.62, w * 0.8], shade: 0.5, tex: 'leafy' });
    b.leaves.crown(rng, cx, cy, cz, w, w * 0.8, leaf, Math.round(42 * detail), 0.8 / Math.sqrt(Math.max(0.5, detail)));
  }
}

export function bush(b, rng, x, y, z, s, leaf, flower = null) {
  b.add(G.ball, mix(leaf, '#0c2b2c', 0.5), { p: [x, y + s * 0.35, z], s: [s * 0.8, s * 0.55, s * 0.8], shade: 0.5, tex: 'leafy' });
  b.leaves.crown(rng, x, y + s * 0.42, z, s, s * 0.68, leaf, 34, 0.75);
  if (flower) for (let i = 0; i < 9; i++) { const a = rng() * TAU, e = rng.range(0.2, 1.2), r = s * 1.02; b.add(G.ball, flower, { p: [x + Math.cos(a) * Math.cos(e) * r, y + s * 0.42 + Math.sin(e) * s * 0.74, z + Math.sin(a) * Math.cos(e) * r], s: s * 0.1, shade: 0.1 }); }
}

// Céu com nuvens pintadas em movimento lento.
export function cloudSky(group, { top, mid, horizon, sun = '#fff6d8', sunDir = [-0.5, 0.6, -0.6], cover = 0.5, cloud = '#ffffff', shade = '#a9c6e6' }) {
  const C = (c) => ({ value: new THREE.Color(c) });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTime: WIND, uTop: C(top), uMid: C(mid), uHor: C(horizon), uSun: C(sun), uCloud: C(cloud), uShade: C(shade), uDir: { value: new THREE.Vector3(...sunDir).normalize() }, uCover: { value: cover } },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 vD; uniform vec3 uTop,uMid,uHor,uSun,uCloud,uShade,uDir; uniform float uTime,uCover;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
      float fb(vec2 p){ float a=.5,r=0.; for(int i=0;i<5;i++){ r+=n(p)*a; p=p*2.03+7.1; a*=.5; } return r; }
      void main(){ vec3 d=normalize(vD); float y=d.y;
        vec3 c=mix(uHor,uMid,smoothstep(0.,.22,y)); c=mix(c,uTop,smoothstep(.16,.7,y));
        float s=max(dot(d,uDir),0.); c+=uSun*(pow(s,700.)*2.+pow(s,18.)*.22);
        vec2 p=d.xz/(max(y,0.)+.22)*1.7+vec2(uTime*.006,0.);
        float q=fb(p), e=smoothstep(1.-uCover,1.-uCover+.16,q)*smoothstep(.02,.16,y);
        float lit=smoothstep(-.05,.12,q-fb(p+uDir.xz*.22)+.03);
        c=mix(c,mix(uShade,uCloud,lit),e*.93);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  group.add(mesh);
  return mesh;
}

// ------------------------------------------------- montagem de uma arena
export const polar = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
// distância angular até os eixos dos treinadores (z+ e z-)
export const nearAxis = (x, z, half) => Math.abs(x) < half && Math.abs(z) > 20;

export function scene(name, seed, tex) {
  const group = new THREE.Group();
  group.name = `arena-${name}`;
  return { group, rng: seeded(seed), b: new Batch(tex), tick: [] };
}
export const finish = (s, tint, extra = {}) => ({
  group: s.group, tint, update(t, dt) { for (const f of s.tick) f(t, dt); }, ...extra,
});
