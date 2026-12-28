// Texturas pintadas por código, sem emenda, usadas pelos cenários.
// RGB multiplica a cor da peça (0,5 = neutro); alfa guarda o relevo.
import * as THREE from 'three';

const N = 256;
const hash = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const mod = (a, n) => ((a % n) + n) % n;
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mixn = (a, b, t) => a + (b - a) * t;

function noise(x, y, per, s, perY = per) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = sm(0, 1, x - ix), fy = sm(0, 1, y - iy);
  const h = (a, b) => hash(mod(a, per), mod(b, perY), s);
  return mixn(mixn(h(ix, iy), h(ix + 1, iy), fx), mixn(h(ix, iy + 1), h(ix + 1, iy + 1), fx), fy);
}
function fbm(u, v, per, s, oct = 4) {
  let a = 0.5, r = 0, t = 0;
  for (let i = 0; i < oct; i++) { r += noise(u * per, v * per, per, s + i) * a; t += a; a *= 0.55; per *= 2; }
  return r / t;
}
// células: distâncias às duas mais próximas e vetor até a dona do ponto
function cells(u, v, per, s) {
  const x = u * per, y = v * per, ix = Math.floor(x), iy = Math.floor(y);
  let f1 = 9, f2 = 9, id = 0, ox = 0, oy = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = mod(ix + i, per), cy = mod(iy + j, per);
    const dx = ix + i + hash(cx, cy, s) - x, dy = iy + j + hash(cx, cy, s + 1) - y, d = Math.hypot(dx, dy);
    if (d < f1) { f2 = f1; f1 = d; id = hash(cx, cy, s + 2); ox = dx; oy = dy; } else if (d < f2) f2 = d;
  }
  return { f1, f2, id, ox, oy };
}
const facets = (u, v, per, s) => {
  const c = cells(u, v, per, s), a = c.id * 6.283;
  return { h: 0.5 + (c.ox * Math.cos(a) + c.oy * Math.sin(a)) * 0.55, crack: sm(0, 0.09, c.f2 - c.f1), id: c.id };
};

// cada receita devolve [luz, calor, relevo]; calor desloca entre frio e quente
const RECIPES = {
  plain: { scale: 0.3, bump: 0.25, f: (u, v) => { const n = fbm(u, v, 5, 3); return [0.46 + n * 0.09, 0, n]; } },
  rock: { scale: 0.15, bump: 1.5, f: (u, v) => {
    const w = (fbm(u, v, 4, 9) - 0.5) * 0.12, a = facets(u + w, v - w, 4, 11), b = facets(u - w, v + w, 10, 17), n = fbm(u, v, 12, 21, 3);
    const h = a.h * 0.6 + b.h * 0.25 + n * 0.15;
    return [(0.3 + h * 0.36 + (n - 0.5) * 0.12) * (0.6 + 0.4 * a.crack) * (0.82 + 0.18 * b.crack), (a.id - 0.5) * 0.08, h * (0.55 + 0.45 * a.crack)];
  } },
  stone: { scale: 0.22, bump: 0.45, f: (u, v) => { const n = fbm(u, v, 6, 31), p = fbm(u, v, 26, 35, 2), s = noise(u * 3, v * 14, 3, 37, 14); return [0.38 + n * 0.16 + p * 0.06 + s * 0.05 - (p < 0.32 ? 0.09 : 0), (n - 0.5) * 0.1, n * 0.6 + p * 0.4]; } },
  // blocos de cantaria irregulares
  blocks: { scale: 0.2, bump: 1.1, f: (u, v) => {
    const rows = 6, y = v * rows, r = Math.floor(y), cols = 4, x = u * cols + (r % 2) * 0.5, c = Math.floor(x), w = (fbm(u, v, 9, 41, 3) - 0.5) * 0.05;
    const e = Math.min(x - c, 1 - (x - c)) / cols * rows, g = Math.min(y - r, 1 - (y - r)), j = sm(0.02, 0.13, Math.min(e, g) + w), id = hash(mod(c, cols), r, 43), n = fbm(u, v, 14, 45, 3);
    return [(0.41 + id * 0.12 + (n - 0.5) * 0.16) * (0.58 + 0.42 * j), (id - 0.5) * 0.14, j * 0.75 + n * 0.25];
  } },
  brick: { scale: 0.34, bump: 0.7, f: (u, v) => {
    const rows = 10, y = v * rows, r = Math.floor(y), cols = 5, x = u * cols + (r % 2) * 0.5, c = Math.floor(x), e = Math.min(x - c, 1 - (x - c)) * 2, g = Math.min(y - r, 1 - (y - r)), j = sm(0.05, 0.14, Math.min(e, g)), id = hash(mod(c, cols), r, 51), n = fbm(u, v, 16, 53, 3);
    return [j > 0.5 ? 0.41 + id * 0.15 + (n - 0.5) * 0.12 : 0.56, (id - 0.4) * 0.12, j];
  } },
  plaster: { scale: 0.2, bump: 0.1, f: (u, v) => { const n = fbm(u, v, 4, 61), f = fbm(u, v, 30, 63, 2); return [0.45 + (n - 0.5) * 0.1 + (f - 0.5) * 0.04 + 0.03, (n - 0.5) * 0.06, f]; } },
  tiles: { scale: 0.4, bump: 1.3, f: (u, v) => {
    const rows = 8, y = v * rows, r = Math.floor(y), cols = 8, x = u * cols + (r % 2) * 0.5, c = Math.floor(x), fx = x - c, fy = y - r, id = hash(mod(c, cols), r, 71), arc = Math.sqrt(Math.max(0, 1 - (fx * 2 - 1) ** 2));
    const lip = sm(0, 0.22, fy);
    return [(0.36 + arc * 0.14 + id * 0.1) * (0.6 + 0.4 * lip), (id - 0.5) * 0.12, arc * 0.6 + (1 - fy) * 0.4 * lip];
  } },
  wood: { scale: 0.4, bump: 0.35, f: (u, v) => {
    const p = 4, y = v * p, r = Math.floor(y), j = sm(0.01, 0.06, Math.min(y - r, 1 - (y - r))), id = hash(r, 1, 81), g = noise(u * 5 + id * 5, v * 60 + fbm(u, v, 4, 83) * 5, 5, 85, 60), n = fbm(u, v, 5, 87);
    return [(0.4 + id * 0.1 + (g - 0.5) * 0.17 + (n - 0.5) * 0.1) * (0.55 + 0.45 * j), (id - 0.5) * 0.08, j * 0.7 + g * 0.3];
  } },
  bark: { scale: 0.2, bump: 1.6, f: (u, v) => {
    const w = (fbm(u, v, 4, 91) - 0.5) * 0.24, a = noise((u + w) * 11, v * 3, 11, 93, 3), b = noise((u + w) * 26, v * 6, 26, 95, 6), rid = 1 - Math.abs(a * 2 - 1), n = fbm(u, v, 18, 97, 2), h = rid * 0.65 + b * 0.35;
    return [0.24 + h * 0.36 + (n - 0.5) * 0.1, (fbm(u, v, 3, 99) - 0.55) * 0.16, h];
  } },
  grass: { scale: 0.16, bump: 0.55, f: null },
  dirt: { scale: 0.13, bump: 0.6, f: (u, v) => { const n = fbm(u, v, 5, 111, 5), c = cells(u, v, 26, 113), peb = c.id > 0.86 && n > 0.45 ? sm(0.2 + c.id * 0.2, 0.08, c.f1 + (fbm(u, v, 40, 115, 2) - 0.5) * 0.2) : 0; return [0.36 + n * 0.25 + peb * 0.07, (n - 0.5) * 0.08, n * 0.6 + peb * 0.6]; } },
  sand: { scale: 0.14, bump: 0.5, f: (u, v) => { const w = fbm(u, v, 3, 121) * 0.5, r = 0.5 + 0.5 * Math.sin((v * 9 + w * 2 + Math.sin(u * 6.283) * 0.12) * 6.283), n = fbm(u, v, 34, 123, 2); return [0.43 + r * 0.06 + (n - 0.5) * 0.12 + 0.03, 0, r * 0.7 + n * 0.3]; } },
  snow: { scale: 0.1, bump: 0.45, f: (u, v) => { const n = fbm(u, v, 4, 131, 4), s = hash(Math.floor(u * N), Math.floor(v * N), 133) > 0.994 ? 0.07 : 0; return [0.45 + n * 0.1 + s, (0.5 - n) * 0.1, n]; } },
  ice: { scale: 0.09, bump: 0.35, f: (u, v) => { const w = fbm(u, v, 4, 141) * 0.2, c = cells(u + w, v - w, 4, 143), k = sm(0.035, 0, c.f2 - c.f1), n = fbm(u, v, 5, 145); return [0.42 + n * 0.14 + k * 0.2, (0.5 - n) * 0.12, 0.5 - k * 0.5 + n * 0.2]; } },
  leafy: { scale: 0.45, bump: 1.4, f: (u, v) => { const c = cells(u, v, 9, 151), n = fbm(u, v, 5, 153); return [0.28 + (1 - c.f1) * 0.24 + c.id * 0.09 + (n - 0.5) * 0.14, 0, 1 - c.f1]; } },
};

function grassPixels() {
  const c = document.createElement('canvas'); c.width = c.height = N;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#5c5c5c'; x.fillRect(0, 0, N, N); x.lineCap = 'round';
  for (let i = 0; i < 2600; i++) {
    const a = hash(i, 1, 5) * N, b = hash(i, 2, 5) * N, l = 7 + hash(i, 3, 5) * 13, d = (hash(i, 4, 5) - 0.5) * 9, k = 70 + hash(i, 6, 5) * 40 + (i / 2600) * 46 | 0;
    x.strokeStyle = `rgb(${k},${k},${k})`; x.lineWidth = 1 + hash(i, 7, 5) * 1.6;
    for (const ox of [0, N, -N]) for (const oy of [0, N, -N]) { if (a + ox < -20 || a + ox > N + 20 || b + oy < -20 || b + oy > N + 20) continue; x.beginPath(); x.moveTo(a + ox, b + oy); x.quadraticCurveTo(a + ox + d * 0.3, b + oy - l * 0.6, a + ox + d, b + oy - l); x.stroke(); }
  }
  return x.getImageData(0, 0, N, N).data;
}

const cache = new Map();
export function paintTexture(name) {
  const key = RECIPES[name] ? name : 'plain';
  if (cache.has(key)) return cache.get(key);
  const R = RECIPES[key], out = new Uint8Array(N * N * 4), px = key === 'grass' ? grassPixels() : null;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const q = (j * N + i) * 4;
    let l, w, h;
    if (px) { l = px[q] / 255; w = (fbm(i / N, j / N, 4, 7, 2) - 0.5) * 0.1; h = l; } else [l, w, h] = R.f(i / N, j / N);
    out[q] = Math.min(255, Math.max(0, (l + w * 0.5) * 255)); out[q + 1] = Math.min(255, Math.max(0, l * 255)); out[q + 2] = Math.min(255, Math.max(0, (l - w * 0.5) * 255)); out[q + 3] = Math.min(255, Math.max(0, h * 255));
  }
  const t = new THREE.DataTexture(out, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; t.userData.keep = true;
  const res = { map: t, scale: R.scale, bump: R.bump };
  cache.set(key, res);
  return res;
}

// Material com projeção triplanar: usa posição e normal locais da peça (tpos,
// tnor), então a textura acompanha paredes giradas. cliff troca a textura nas
// encostas (terreno).
export function paintMaterial(name, { cliff = null, cliffColor = '#8a8274', map = null, side = THREE.FrontSide, rim = 0.16 } = {}) {
  const A = paintTexture(name), B = paintTexture(cliff || name);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: !map, map, side });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uA: { value: A.map }, uB: { value: B.map }, uS: { value: new THREE.Vector4(A.scale, B.scale, A.bump, B.bump) }, uCliff: { value: new THREE.Color(cliffColor) }, uRim: { value: rim } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 tpos; attribute vec3 tnor; varying vec3 vTp; varying vec3 vTn;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vTp=tpos; vTn=tnor;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vTp; varying vec3 vTn; uniform sampler2D uA,uB; uniform vec4 uS; uniform vec3 uCliff; uniform float uRim;
      vec4 triAt(sampler2D t,vec3 q,float s){ vec3 w=pow(abs(normalize(vTn)),vec3(5.)); w/=w.x+w.y+w.z; vec3 p=q*s;
        return texture2D(t,p.zy)*w.x+texture2D(t,p.xz)*w.y+texture2D(t,p.xy)*w.z; }
      vec4 tri(sampler2D t,float s){ return triAt(t,vTp,s); }
      vec2 gD;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec4 ta=tri(uA,uS.x); vec3 qx=vTp+dFdx(vTp), qy=vTp+dFdy(vTp); gD=vec2(triAt(uA,qx,uS.x).a,triAt(uA,qy,uS.x).a)-ta.a; gD*=uS.z; vec4 far=tri(uA,uS.x*.21); ta.rgb*=.8+far.rgb*.4;
        ${cliff ? 'vec4 tb=tri(uB,uS.y); vec2 gE=(vec2(triAt(uB,qx,uS.y).a,triAt(uB,qy,uS.y).a)-tb.a)*uS.w; float ck=smoothstep(.86,.62,normalize(vTn).y+(ta.a-.5)*.16); ta=mix(ta,tb,ck); diffuseColor.rgb=mix(diffuseColor.rgb,uCliff,ck); gD=mix(gD,gE,ck);' : ''}
        diffuseColor.rgb*=ta.rgb*2.;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition); vec2 dh=gD*.32*smoothstep(75.,18.,length(vViewPosition));
          vec3 r1=cross(sy,normal), r2=cross(normal,sx); float det=dot(sx,r1); vec3 g=sign(det)*(dh.x*r1+dh.y*r2);
          normal=normalize(abs(det)*normal-g); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*uRim*pow(1.-abs(dot(normalize(vViewPosition),normal)),3.);');
  };
  mat.customProgramCacheKey = () => `paint-${cliff ? 1 : 0}-${map ? 1 : 0}`;
  return mat;
}

// ------------------------------------------------------- cartões de folhas
const leafCache = new Map();
export function leafTexture(kind) {
  if (leafCache.has(kind)) return leafCache.get(kind);
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d');
  const leaf = (px, py, len, wid, a, l) => {
    x.save(); x.translate(px, py); x.rotate(a);
    const g = x.createLinearGradient(0, 0, 0, -len); g.addColorStop(0, `hsl(0 0% ${l - 20}%)`); g.addColorStop(1, `hsl(0 0% ${l}%)`);
    x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(-wid, -len * 0.3, -wid * 0.8, -len * 0.75, 0, -len); x.bezierCurveTo(wid * 0.8, -len * 0.75, wid, -len * 0.3, 0, 0); x.fill();
    x.fillStyle = 'rgba(255,255,255,.16)'; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(wid, -len * 0.3, wid * 0.8, -len * 0.75, 0, -len); x.fill();
    x.strokeStyle = 'rgba(0,0,0,.2)'; x.lineWidth = 1.4; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -len * 0.92); x.stroke(); x.restore();
  };
  const h = (i, k) => hash(i, k, kind.length);
  if (kind === 'broad') for (let i = 0; i < 46; i++) { const a = h(i, 1) * 6.283, r = (1 - i / 46) * 74; leaf(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 40 + h(i, 2) * 18, 13 + h(i, 3) * 5, a + 1.57 + (h(i, 4) - 0.5) * 1.3, 58 + (i / 46) * 36); }
  else if (kind === 'needle') { x.strokeStyle = '#777'; x.lineWidth = 6; x.beginPath(); x.moveTo(128, 250); x.lineTo(128, 24); x.stroke(); for (let i = 0; i < 34; i++) { const y = 244 - i * 6.4, l = 104 * (1 - i / 40) + 12; for (const s of [-1, 1]) leaf(128, y, l, 7, s * (1.02 + h(i, 2) * 0.2), 56 + h(i, 3) * 32); } }
  else { for (let i = 0; i < 26; i++) { const y = 250 - i * 9, l = Math.sin(((i + 3) / 29) * Math.PI) * 112 + 12; for (const s of [-1, 1]) leaf(128, y, l, kind === 'palm' ? 8 : 12, s * (1.12 - i * 0.017), 62 + h(i, 3) * 28); } x.strokeStyle = '#bbb'; x.lineWidth = 5; x.beginPath(); x.moveTo(128, 256); x.lineTo(128, 14); x.stroke(); }
  if (kind === 'snowpine') {
    // ramo verde-azulado com neve acumulada sobre a haste e os raminhos
    x.clearRect(0, 0, S, S);
    // fundo fechado, para não ver através do galho
    x.fillStyle = '#17403d'; x.beginPath(); x.moveTo(128, 6); for (let k = 0; k <= 22; k++) x.lineTo(128 + (k / 22) * 104 * (k % 2 ? 1 : 0.8), 14 + k * 8.4); x.lineTo(128, 254); for (let k = 22; k >= 0; k--) x.lineTo(128 - (k / 22) * 104 * (k % 2 ? 1 : 0.8), 14 + k * 8.4); x.fill();
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 24; i++) {
      const y = 250 - i * 9.4, l = 122 * (1 - i / 27) + 10;
      for (const s of [-1, 1]) {
        const a = s * (1.08 + h(i, 2) * 0.16);
        x.save(); x.translate(128, y); x.rotate(a);
        if (!pass) { x.fillStyle = `hsl(${168 + h(i, 5) * 14} 40% ${17 + h(i, 3) * 13}%)`; for (let k = 0; k < 13; k++) for (const e of [-1, 1]) { x.beginPath(); x.ellipse(e * 6, -l * (k + 0.5) / 13, 3.2, 12.5, e * 0.65, 0, 6.3); x.fill(); } }
        else if (h(i, s + 9) > 0.12) { x.fillStyle = '#f4f9ff'; x.beginPath(); for (let k = 0; k <= 10; k++) x.lineTo(-(5.5 - k * 0.42) - h(i * 11 + k, 4) * 4, -l * 0.86 * k / 10); for (let k = 10; k >= 0; k--) x.lineTo(5.5 - k * 0.42 + h(i * 11 + k, 6) * 4, -l * 0.86 * k / 10); x.fill(); }
        x.restore();
      }
    }
    x.fillStyle = '#f7fbff'; x.beginPath(); x.moveTo(118, 254); x.quadraticCurveTo(122, 110, 128, 12); x.quadraticCurveTo(134, 110, 138, 254); x.fill();
  }
  // cor sob a transparência, para não surgir borda escura
  const d = x.getImageData(0, 0, S, S); for (let i = 0; i < d.data.length; i += 4) if (d.data[i + 3] < 20) { d.data[i] = d.data[i + 1] = d.data[i + 2] = 150; if (kind === 'snowpine') { d.data[i] = 60; d.data[i + 1] = 96; d.data[i + 2] = 98; } }
  const t = new THREE.DataTexture(new Uint8Array(d.data.buffer.slice(0)), S, S); t.flipY = true;
  // DataTexture ignora flipY em alguns navegadores: inverte as linhas à mão
  const src = d.data, dst = t.image.data; for (let j = 0; j < S; j++) dst.set(src.subarray(j * S * 4, (j + 1) * S * 4), (S - 1 - j) * S * 4);
  t.flipY = false; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; t.userData.keep = true;
  leafCache.set(kind, t);
  return t;
}
