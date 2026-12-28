// Efeitos com corpo próprio: raio, feixe, coluna e pontas que brotam do chão. As
// malhas ficam guardadas e são reaproveitadas; nada é criado no meio da luta.
import * as THREE from 'three';
import { FX_NOISE } from './fx-sprites.js';

const PRE = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
// fita no espaço: cada ponto tem posição, direção e lado; o shader a vira para a câmera
const RIBBON = `attribute vec3 aDir; attribute vec3 aS; uniform float wide; varying vec3 vS;
  void main(){ vS=aS; vec4 p=viewMatrix*vec4(position,1.); vec2 d=(viewMatrix*vec4(aDir,0.)).xy; float l=length(d); vec2 n=l>1e-4?vec2(d.y,-d.x)/l:vec2(1.,0.); p.xy+=n*aS.x*wide*aS.z; gl_Position=projectionMatrix*p; }`;
const tone = (hot, rim) => ({ hot: { value: new THREE.Color(hot) }, rim: { value: new THREE.Color(rim) }, time: { value: 0 }, wide: { value: 1 }, fade: { value: 1 } });
const END = `gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  gl_FragColor=vec4(gl_FragColor.rgb*al,al*glow); }`;

const STRANDS = 4, PTS = 19;
class Bolt {
  constructor() {
    const g = new THREE.BufferGeometry(), n = STRANDS * PTS * 2, ix = [];
    for (const k of ['position', 'aDir', 'aS']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    for (let s = 0; s < STRANDS; s++) for (let i = 0; i < PTS - 1; i++) { const a = (s * PTS + i) * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(ix);
    this.obj = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...PRE, uniforms: tone('#fff', '#ff0'), vertexShader: RIBBON,
      fragmentShader: `uniform vec3 hot,rim; uniform float fade; varying vec3 vS; void main(){ float x=abs(vS.x), e=(1.-x)*fade; float w=fwidth(e)+.01, al=smoothstep(.02,.02+w,e-(1.-fade)*.45), glow=.65;
        if(al<.01) discard; vec3 c=mix(rim,hot,smoothstep(.40-w,.40+w,1.-x)); ${END}` }));
    this.obj.frustumCulled = false; this.obj.renderOrder = 8;
  }

  shape(from, to, { radius, jitter, branches, whip }) {
    const g = this.obj.geometry, P = g.attributes.position.array, D = g.attributes.aDir.array, S = g.attributes.aS.array;
    const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, len = Math.hypot(dx, dy, dz) || 1;
    // dois eixos perpendiculares à linha
    let ux = -dz, uy = 0, uz = dx; const ul = Math.hypot(ux, uz); if (ul < 0.01) { ux = 1; uz = 0; } else { ux /= ul; uz /= ul; }
    const wx = (dy * uz - dz * uy) / len, wy = (dz * ux - dx * uz) / len, wz = (dx * uy - dy * ux) / len;
    const amp = jitter * Math.min(1.9, len * 0.09), rnd = () => Math.random() * 2 - 1, main = [];
    for (let s = 0; s < STRANDS; s++) {
      const on = s === 0 || s <= branches, start = s ? 2 + Math.floor(Math.random() * (PTS - 7)) : 0, bx = rnd() * len * 0.22, by = -Math.random() * len * 0.1, bz = rnd() * len * 0.22, pts = [];
      for (let i = 0; i < PTS; i++) {
        const t = i / (PTS - 1);
        if (!s) {
          const env = whip ? Math.sin(t * Math.PI) : Math.min(1, Math.min(t, 1 - t) * 5), a = whip ? Math.sin(t * 7.5) * amp * 1.4 : rnd() * amp * env, b = whip ? Math.sin(t * Math.PI) * len * 0.12 : rnd() * amp * env;
          pts.push([from.x + dx * t + ux * a * (whip ? env : 1) + wx * b, from.y + dy * t + (whip ? b : wy * b), from.z + dz * t + uz * a * (whip ? env : 1) + wz * b]);
        } else { const o = main[start], j = amp * 0.45 * Math.min(1, t * 4); pts.push([o[0] + bx * t + rnd() * j, Math.max(0.05, o[1] + by * t + rnd() * j), o[2] + bz * t + rnd() * j]); }
      }
      if (!s) main.push(...pts);
      for (let i = 0; i < PTS; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(PTS - 1, i + 1)], t = i / (PTS - 1), w = on ? (s ? 0.5 * (1 - t) : whip ? 1.15 - 0.75 * t : 1 - 0.25 * t) : 0;
        for (const q of [0, 1]) { const o = ((s * PTS + i) * 2 + q) * 3; P[o] = pts[i][0]; P[o + 1] = pts[i][1]; P[o + 2] = pts[i][2]; D[o] = b[0] - a[0]; D[o + 1] = b[1] - a[1]; D[o + 2] = b[2] - a[2]; S[o] = q ? 1 : -1; S[o + 1] = t; S[o + 2] = w; }
      }
    }
    for (const k of ['position', 'aDir', 'aS']) g.attributes[k].needsUpdate = true;
    this.obj.material.uniforms.wide.value = radius * (whip ? 1.1 : 1.35);
  }
}

const BEAM_PTS = 28;
class Beam {
  constructor() {
    const g = new THREE.BufferGeometry(), S = [], ix = [];
    for (let i = 0; i < BEAM_PTS; i++) for (const q of [-1, 1]) S.push(q, i / (BEAM_PTS - 1), 1);
    for (let i = 0; i < BEAM_PTS - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(BEAM_PTS * 6), 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 3)); g.setIndex(ix);
    const u = { ...tone('#fff', '#39f'), a: { value: new THREE.Vector3() }, b: { value: new THREE.Vector3() }, len: { value: 1 } };
    this.group = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...PRE, uniforms: u,
      vertexShader: `uniform vec3 a,b; uniform float wide,time,len; attribute vec3 aS; varying vec3 vS; void main(){ vS=aS; vec4 p=viewMatrix*vec4(mix(a,b,aS.y),1.); vec2 d=(viewMatrix*vec4(b-a,0.)).xy; float l=length(d); vec2 n=l>1e-4?vec2(d.y,-d.x)/l:vec2(1.,0.);
        p.xy+=n*aS.x*wide*(1.+.06*sin(aS.y*len*2.2-time*30.)); gl_Position=projectionMatrix*p; }`,
      fragmentShader: `uniform vec3 hot,rim; uniform float time,fade,len; varying vec3 vS; ${FX_NOISE}
        void main(){ float x=abs(vS.x), l=vS.y*len; float n=fbm(vec2(vS.x*1.7+3.,l*.85-time*13.)), m=vn(vec2(vS.x*5.+9.,l*.42-time*19.));
          float mouth=smoothstep(0.,.55,l+.12), d=(.74+.12*(n-.5)-.0*m)*mouth*(.25+.75*fade)-x; d+=(n-.5)*.36; float w=clamp(fwidth(d),.003,.2), al=smoothstep(-w*.6,w*.6,d), glow=.6; if(al<.01) discard;
          float h=d+(m-.5)*.32, q=clamp(fwidth(h),.003,.2); vec3 c=mix(rim*.75,rim,smoothstep(.12-q,.12+q,h)); c=mix(c,hot,smoothstep(.46-q,.46+q,h)); c=mix(c,vec3(1.),smoothstep(.66-q,.66+q,h)); ${END}` }));
    this.group.frustumCulled = false; this.group.renderOrder = 5;
  }

  update(start, end, { width = 1, alpha = 1, time = 0 } = {}) {
    const u = this.group.material.uniforms;
    u.a.value.copy(start); u.b.value.copy(end); u.len.value = start.distanceTo(end); u.wide.value = width * 1.25; u.time.value = time; u.fade.value = alpha;
  }
}

const TUBE = new THREE.CylinderGeometry(1, 0.8, 1, 40, 14, true).translate(0, 0.5, 0);
class Column {
  constructor() {
    this.obj = new THREE.Group();
    this.skins = [1, 0.62, 0.3].map((r, i) => {
      const m = new THREE.Mesh(TUBE, new THREE.ShaderMaterial({ ...PRE, uniforms: { ...tone('#fff', '#f50'), t: { value: 0 }, layer: { value: i } },
        vertexShader: `uniform float t,time,layer; varying vec2 vUv; void main(){ vUv=uv; vec3 p=position; float v=uv.y; float b=.62+.55*pow(1.-v,3.)+.10*sin(v*9.-time*11.+layer*2.); p.xz*=b; float g=v*1.6; p.xz+=vec2(sin(time*5.+v*4.),cos(time*4.3+v*3.4))*.10*v; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
        fragmentShader: `uniform vec3 hot,rim; uniform float t,time,layer; varying vec2 vUv;
          float hash(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
          float vp(vec2 p,float per){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); float a=mod(i.x,per),b=mod(i.x+1.,per); return mix(mix(hash(vec2(a,i.y)),hash(vec2(b,i.y)),f.x),mix(hash(vec2(a,i.y+1.)),hash(vec2(b,i.y+1.)),f.x),f.y); }
          void main(){ float v=vUv.y, u=vUv.x+v*.55-time*.35; float n=vp(vec2(u*7.,v*4.2-time*5.5),7.)*.62+vp(vec2(u*15.,v*9.-time*8.5+layer*3.),15.)*.38;
            float rise=1.-pow(1.-min(1.,t*3.2),3.), out_=smoothstep(.5,1.,t); float d=n+.10+layer*.10-v*.62/max(rise,.05)-out_*(.55+v*.75)-(1.-smoothstep(0.,.10,v))*.42; float w=clamp(fwidth(d),.003,.2), al=smoothstep(-w*.6,w*.6,d), glow=.85-.2*layer; if(al<.01) discard;
            float h=n*1.25-.45+layer*.13+(.5-abs(v-.12))*.12-out_*.3; float q=clamp(fwidth(h),.003,.2); vec3 c=mix(rim*vec3(.86,.72,.80),rim,smoothstep(.02-q,.02+q,h)); c=mix(c,hot,smoothstep(.24-q,.24+q,h)); c=mix(c,vec3(1.),smoothstep(.52-q,.52+q,h)); ${END}` }));
      m.renderOrder = 4 + i; m.userData.r = r; m.frustumCulled = false; this.obj.add(m); return m;
    });
  }
}

const CONE = new THREE.ConeGeometry(1, 1, 5, 1).translate(0, 0.42, 0).toNonIndexed(); CONE.computeVertexNormals();
const SPIKES = 13, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
class Spikes {
  constructor() {
    this.obj = new THREE.InstancedMesh(CONE, new THREE.ShaderMaterial({ uniforms: tone('#fff', '#8cf'),
      vertexShader: `varying vec3 vN; varying float vY,vZ; void main(){ vY=position.y; vZ=-(viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.)).z; vN=normalize(mat3(instanceMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform vec3 hot,rim; varying vec3 vN; varying float vY,vZ; void main(){ vec2 g=mod(floor(gl_FragCoord.xy),2.); if(vZ<5.5&&(vZ-2.5)/3.<(g.x*2.+mod(g.x+g.y,2.)+.5)*.25) discard; float l=dot(normalize(vN),normalize(vec3(.75,.35,.45))); vec3 c=l>.62?mix(hot,vec3(1.),.45):l>.15?mix(rim,hot,.55):l>-.35?rim*.85:rim*.55; c*=.72+.28*smoothstep(0.,.35,vY); gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }` }), SPIKES);
    this.obj.frustumCulled = false;
  }

  plan(radius) {
    this.list = Array.from({ length: SPIKES }, (_, i) => { const k = i / SPIKES, a = i * 2.4, r = Math.sqrt(k) * radius * 0.82; return { x: Math.cos(a) * r, z: Math.sin(a) * r, a, h: Math.min(2.3, radius) * (0.95 - 0.55 * k) * (0.8 + Math.random() * 0.45), w: radius * 0.16 * (1.15 - 0.4 * k), lean: 0.12 + 0.42 * k, d: k * 0.16 }; });
  }

  pose(t) {
    this.list.forEach((s, i) => {
      const up = Math.min(1, Math.max(0, (t - s.d) / 0.13)), down = Math.max(0, (t - 0.72 - s.d * 0.5) / 0.2), k = (1 - (1 - up) ** 3) * Math.max(0, 1 - down * down);
      _q.setFromEuler(_e.set(Math.sin(s.a) * s.lean, s.a, -Math.cos(s.a) * s.lean));
      _m.compose(_p.set(s.x, -0.05 - (1 - k) * s.h * 0.4, s.z), _q, _s.set(s.w * (0.5 + 0.5 * k), Math.max(0.001, s.h * k), s.w * (0.5 + 0.5 * k)));
      this.obj.setMatrixAt(i, _m);
    });
    this.obj.instanceMatrix.needsUpdate = true;
  }
}

// guarda e empresta as peças
export class ShapePool {
  constructor(parent) { this.parent = parent; this.free = { bolt: [], beam: [], column: [], spikes: [] }; this.make = { bolt: () => new Bolt(), beam: () => new Beam(), column: () => new Column(), spikes: () => new Spikes() }; }
  take(kind, hot, rim) {
    const s = this.free[kind].pop() || this.make[kind](), o = s.obj || s.group;
    o.traverse((m) => { const u = m.material?.uniforms; if (u) { u.hot.value.set(hot); u.rim.value.set(rim); u.fade.value = 1; } });
    o.visible = true; this.parent.add(o); return s;
  }
  give(kind, s) { (s.obj || s.group).removeFromParent(); if (!this.free[kind].includes(s)) this.free[kind].push(s); }
}
