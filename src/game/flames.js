// Fogo vivo no corpo dos lutadores.
//
// Magmortar já traz as labaredas esculpidas e pintadas no modelo (ombros, topete e
// cauda): a própria malha anda, com a textura e o contorno dela (MeshFire, no fim).
//
// Charmander: a chama da cauda é uma coluna de ar quente simulada: uma corrente de pontos que
// sobe por empuxo, perde velocidade para o ar e é arrastada pelo movimento do
// corpo. Correr deixa a chama para trás; parar faz ela subir de novo. A imagem é
// uma fita sobre essa corrente, com ruído subindo por dentro e três tons chapados.
import * as THREE from 'three';
import { WIND } from './arena-kit.js';

const N = 9, EMBERS = 7;
const _p = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _v = new THREE.Vector3();

const NOISE = `
  float hash(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
  float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
  float fbm(vec2 p){ return vn(p)*.55+vn(p*2.1+7.3)*.28+vn(p*4.3+3.1)*.17; }`;

// fita: duas margens para cada altura, dividida fino para dobrar macio
const ROWS = 22;
const ribbon = (() => {
  const pos = [], ix = [];
  for (let i = 0; i <= ROWS; i++) for (const x of [-1, 1]) pos.push(x, i / ROWS, 0);
  for (let i = 0; i < ROWS; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(ix);
  return g;
})();
const quads = (() => {
  const g = new THREE.InstancedBufferGeometry(), src = new THREE.PlaneGeometry(1, 1);
  g.index = src.index; g.attributes.position = src.attributes.position; g.attributes.uv = src.attributes.uv;
  g.setAttribute('slot', new THREE.InstancedBufferAttribute(Float32Array.from({ length: EMBERS }, (_, i) => i), 1));
  g.instanceCount = EMBERS;
  return g;
})();

const PALETTE = { hot: '#fff6bf', mid: '#ffc233', rim: '#ff5a14' };

const flameMaterial = () => new THREE.ShaderMaterial({
  uniforms: {
    chain: { value: Array.from({ length: N }, () => new THREE.Vector3()) }, wide: { value: 1 }, time: { value: 0 }, seed: { value: 0 }, power: { value: 1 },
    hot: { value: new THREE.Color(PALETTE.hot) }, mid: { value: new THREE.Color(PALETTE.mid) }, rim: { value: new THREE.Color(PALETTE.rim) },
  },
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: `uniform vec3 chain[${N}]; uniform float wide; varying vec2 vUv;
    vec3 at(float t){ float f=clamp(t,0.,1.)*${(N - 1).toFixed(1)}; int i=int(min(floor(f),${(N - 2).toFixed(1)})); float k=f-float(i);
      vec3 a=chain[max(i-1,0)],b=chain[i],c=chain[i+1],d=chain[min(i+2,${N - 1})];
      return .5*((2.*b)+(c-a)*k+(2.*a-5.*b+4.*c-d)*k*k+(3.*b-a-3.*c+d)*k*k*k); }
    void main(){ vUv=vec2(position.x,position.y);
      vec4 p=viewMatrix*vec4(at(position.y),1.); vec4 q=viewMatrix*vec4(at(min(position.y+.04,1.)),1.), o=viewMatrix*vec4(at(max(position.y-.04,0.)),1.);
      vec2 t=q.xy-o.xy; float l=length(t); vec2 n=l>1e-4?vec2(t.y,-t.x)/l:vec2(1.,0.);
      // vista de cima a coluna encurta: a largura segura o volume
      p.xy+=n*position.x*wide; p.z+=wide*.35;
      gl_Position=projectionMatrix*p; }`,
  fragmentShader: `uniform float time,seed,power; uniform vec3 hot,mid,rim; varying vec2 vUv; ${NOISE}
    void main(){ float v=vUv.y, x=vUv.x;
      // o ruído sobe com o ar quente e fica mais forte no alto
      float n=fbm(vec2(x*1.5+seed,v*2.1-time*1.55)), m=fbm(vec2(x*2.9-seed,v*3.4-time*2.5));
      x+=(n-.5)*1.15*v+(m-.5)*.35*v;
      float body=pow(max(1.-v,0.),.72)*(.60+.40*smoothstep(0.,.20,v))*sqrt(smoothstep(-.04,.10,v));
      float d=body*(.92+.12*power)-abs(x)-(m-.30)*.62*v;
      float w=fwidth(d)*1.1+.004, a=smoothstep(-w,w,d);
      if(a<.01) discard;
      vec3 c=mix(rim,mid,smoothstep(.15-w,.15+w,d)); c=mix(c,hot,smoothstep(.36-w,.36+w,d-v*.10));
      gl_FragColor=vec4(c,a);
      #include <colorspace_fragment>
    }`,
});
const emberMaterial = () => new THREE.ShaderMaterial({
  uniforms: { bits: { value: Array.from({ length: EMBERS }, () => new THREE.Vector4()) }, life: { value: new Float32Array(EMBERS) }, mid: { value: new THREE.Color(PALETTE.mid) }, rim: { value: new THREE.Color(PALETTE.rim) }, time: { value: 0 } },
  transparent: true, depthWrite: false,
  vertexShader: `uniform vec4 bits[${EMBERS}]; uniform float life[${EMBERS}]; attribute float slot; varying vec2 vUv; varying float vL,vS;
    void main(){ int i=int(slot+.5); vec4 b=bits[i]; vUv=uv*2.-1.; vL=life[i]; vS=slot; vec4 p=viewMatrix*vec4(b.xyz,1.); p.xy+=position.xy*b.w*vec2(1.,1.5); gl_Position=projectionMatrix*p; }`,
  fragmentShader: `uniform vec3 mid,rim; uniform float time; varying vec2 vUv; varying float vL,vS; ${NOISE}
    void main(){ if(vL<=0.) discard; vec2 p=vUv; p.x+=(vn(vec2(p.y*1.4-time*3.,vS*3.7))-.5)*.7; float d=1.-length(p*vec2(1.25,1.))-(1.-vL)*.75*(.4+vn(p*2.2+vS*9.+time)); float w=fwidth(d)+.01;
      float a=smoothstep(-w,w,d); if(a<.01) discard; gl_FragColor=vec4(mix(rim,mid,smoothstep(.25,.25+w,d*vL)),a);
      #include <colorspace_fragment>
    }`,
});

class Flame {
  constructor(anchor, def) {
    this.anchor = anchor; this.def = def;
    this.nodes = Array.from({ length: N }, () => new THREE.Vector3());
    this.speed = Array.from({ length: N }, () => new THREE.Vector3());
    this.sparks = Array.from({ length: EMBERS }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, span: 1, size: 0 }));
    this.next = 0; this.last = null; this.seed = Math.random() * 40;
    this.mesh = new THREE.Mesh(ribbon, flameMaterial());
    this.bits = new THREE.Mesh(quads, emberMaterial());
    for (const m of [this.mesh, this.bits]) { m.frustumCulled = false; m.renderOrder = 2; m.userData.flame = true; anchor.add(m); }
    this.mesh.material.uniforms.seed.value = this.seed;
    // para medir o modelo (retratos), a chama conta só como a sua ponta
    const tip = new THREE.Vector3(...def.dir).normalize().multiplyScalar(def.len * 0.8).add(_v.set(...(def.at || [0, 0, 0])));
    for (const m of [this.mesh, this.bits]) m.getVertexPosition = (i, v) => v.copy(tip);
    this.mesh.onBeforeRender = () => this.step();
  }

  // um passo por quadro, na hora do desenho: os ossos já estão no lugar
  step() {
    const now = WIND.value, { def, nodes, speed } = this, u = this.mesh.material.uniforms;
    this.anchor.matrixWorld.decompose(_p, _q, _s);
    const k = _s.x, len = def.len * k;
    _p.set(...(def.at || [0, 0, 0])).applyMatrix4(this.anchor.matrixWorld);
    _d.set(...def.dir).applyQuaternion(_q).normalize();
    _d.lerp(_v.set(0, 1, 0), def.rise ?? 0.65).normalize(); // sai do corpo e já quer subir
    let dt = this.last === null ? 0 : Math.min(0.05, Math.max(0, now - this.last));
    // voltou à cena ou foi reposicionado: a coluna renasce no lugar
    const jump = this.last === null || now - this.last > 0.25 || now < this.last || nodes[0].distanceTo(_p) > 1.2 * len + 0.35 || (dt === 0 && nodes[0].distanceTo(_p) > 0.02);
    this.last = now;
    if (jump) for (let i = 0; i < N; i++) { nodes[i].copy(_p).addScaledVector(_d, (i / (N - 1)) * len); speed[i].set(0, 0, 0); }
    const seg = len / (N - 1), t = now + this.seed;
    for (let steps = dt > 0.02 ? 2 : 1, h = dt / steps, s = 0; s < steps && dt > 0; s++) {
      nodes[0].copy(_p);
      for (let i = 1; i < N; i++) {
        const f = i / (N - 1), a = nodes[i], v = speed[i];
        // empuxo leva cada ponto para cima do anterior; turbulência cresce com a altura
        _v.copy(nodes[i - 1]).addScaledVector(_d, seg * (1 - f * 0.5)); _v.y += seg * f * 0.6;
        _v.x += Math.sin(t * 3.1 - f * 4.2) * seg * 0.55 * f; _v.z += Math.sin(t * 2.6 - f * 3.7 + 1.7) * seg * 0.55 * f;
        const pull = 150 - 95 * f;
        v.x += (_v.x - a.x) * pull * h; v.y += (_v.y - a.y) * pull * h; v.z += (_v.z - a.z) * pull * h;
        v.multiplyScalar(Math.exp(-(17 - 7 * f) * h));
        a.addScaledVector(v, h);
        // o fogo estica no máximo até certo ponto e então se solta
        _v.copy(a).sub(nodes[i - 1]); const l = _v.length(); if (l > seg * 1.5) a.copy(nodes[i - 1]).addScaledVector(_v, seg * 1.5 / l);
      }
    }
    for (let i = 0; i < N; i++) u.chain.value[i].copy(nodes[i]);
    u.wide.value = def.wide * k; u.time.value = t;
    this.embers(dt, k, t);
  }

  // línguas que se desprendem do alto e somem subindo
  embers(dt, k, t) {
    const u = this.bits.material.uniforms, { def, sparks, nodes, speed } = this;
    this.next -= dt;
    if (this.next <= 0 && dt > 0) {
      this.next = 0.09 + Math.random() * 0.13;
      const e = sparks.find((q) => q.life <= 0);
      if (e) {
        const i = 4 + Math.floor(Math.random() * 4), r = def.wide * k * 0.35;
        e.p.copy(nodes[i]).add(_v.set((Math.random() - 0.5) * r, 0, (Math.random() - 0.5) * r));
        e.v.copy(speed[i]).multiplyScalar(0.3); e.v.y += def.len * k * (1.1 + Math.random() * 0.8);
        e.span = 0.35 + Math.random() * 0.35; e.life = e.span; e.size = def.wide * k * (0.28 + Math.random() * 0.34);
      }
    }
    sparks.forEach((e, i) => {
      if (e.life > 0) { e.life -= dt; e.v.multiplyScalar(Math.exp(-1.6 * dt)); e.p.addScaledVector(e.v, dt); e.p.x += Math.sin(t * 7 + i * 2) * 0.12 * k * dt; }
      const f = Math.max(0, e.life / e.span);
      u.life.value[i] = f; u.bits.value[i].set(e.p.x, e.p.y, e.p.z, e.size * (0.45 + 0.55 * f));
    });
    u.time.value = t;
  }

  dispose() { this.mesh.material.dispose(); this.bits.material.dispose(); }
}

// at = posição no espaço do modelo em repouso (unidades do corpo); hide = ossos do
// arquivo cuja malha o fogo substitui.
const FIRES = {
  charmander: { hide: { bones: ['TailA01', 'TailA02', 'TailA03'] }, list: [{ bone: 'Tail6', at: [-0.01, 0.30, -1.0], dir: [0, 1, -0.15], len: 0.98, wide: 0.30, rise: 0.8 }] },
};

// Chamado com o modelo na pose de repouso. body = grupo em que valem as medidas acima.
export function addFlames(charId, body) {
  const own = [];
  body.traverse((o) => { if (o.isSkinnedMesh && o.geometry.userData.fire) own.push(new MeshFire(o)); });
  const def = FIRES[charId];
  if (!def) return own.length ? own : null;
  body.updateWorldMatrix(true, true);
  body.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const bad = new Set(o.skeleton.bones.map((b, i) => (def.hide.bones.includes(b.name) ? i : -1)).filter((i) => i >= 0)), si = o.geometry.attributes.skinIndex;
    let hits = 0;
    for (let i = 0; i < si.count; i++) if (bad.has(si.getX(i))) hits++;
    if (hits > si.count * 0.9) { o.visible = false; o.userData.replaced = true; }
  });
  const flames = def.list.map((f) => {
    let bone = null; body.traverse((o) => { if (o.isBone && o.name === f.bone) bone = o; });
    if (!bone) return null;
    // âncora presa ao osso, com eixos e escala do corpo
    const anchor = new THREE.Group(), m = bone.matrixWorld.clone().invert().multiply(body.matrixWorld);
    m.decompose(anchor.position, anchor.quaternion, anchor.scale);
    bone.add(anchor);
    return new Flame(anchor, f);
  }).filter(Boolean);
  return flames;
}

// ------------------------------------------------- labaredas esculpidas no modelo
// Como no desenho animado: cor chapada, corpo parado, e gomos redondos que nascem na
// raiz, sobem pela borda e viram uma pontinha curva no fim. BEAT = um gomo sobe um
// lugar (o ciclo do desenho dura 0,44 s).
const BEAT = 0.44;
const LICK = `
  float w = smoothstep(0., .30, aFire.x); vLick = vec2(aFire.w < 0. ? 1. : smoothstep(.02, .30, aFire.x), aRad.y); float h = aFire.x, r = aFire.y;
  if (w > 0.) {
    float u = h * abs(aFire.w) - lickTime + aFire.z, f = fract(u);
    // gomo: sobe redondo e cai de repente, deixando o recorte vivo entre um e outro
    float lobe = pow(max(sin(3.14159 * pow(f, .72)), 0.), .62);
    vec3 off = aRad * (lobe - .55) * .58 * r * w * (1. - .55 * h);
    // a crista do gomo é puxada para a ponta e forma o gancho
    off += aAxis * lobe * .34 * r * w;
    // a labareda inteira balança de leve, mais no alto
    vec3 a = normalize(cross(aAxis, vec3(0., .31, .95)));
    off += a * sin(h * 3.4 - lickTime * 3.14159 + aFire.z * 6.) * .42 * r * h * h;
    vLick.y = aRad.y + (lobe - .5) * .5;
    transformed += (off + lickDrag * h * h * r * 1.6) * lickUnit;
  }`;

// cor chapada da textura: só vermelho ou amarelo, com um tom de sombra por baixo
const FLAT = `
  if (vLick.x > 0.) {
    float yellow = diffuseColor.g / max(diffuseColor.r, .02); yellow = smoothstep(.30 - .06, .30 + .06, yellow);
    float e = fwidth(vLick.y) + .01, lit = smoothstep(-.42 - e, -.42 + e, vLick.y);
    vec3 flame = mix(mix(vec3(.50, .012, .012), vec3(.80, .026, .020), lit), mix(vec3(.80, .38, .02), vec3(.95, .66, .06), lit), yellow);
    outgoingLight = mix(outgoingLight, flame + totalEmissiveRadiance, vLick.x);
  }
  #include <opaque_fragment>`;

class MeshFire {
  constructor(mesh) {
    this.mesh = mesh; this.last = null; this.at = new THREE.Vector3(); this.wind = new THREE.Vector3();
    this.uniforms = { lickTime: { value: 0 }, lickDrag: { value: new THREE.Vector3() }, lickUnit: { value: mesh.geometry.userData.fire } };
  }

  // o mesmo movimento vale para o corpo e para o contorno dele
  attach() {
    const { mesh } = this, shell = mesh.parent.children.find((o) => o.userData.isOutline && o.geometry === mesh.geometry.userData.shell);
    const wire = (m, key) => {
      const base = m.onBeforeCompile;
      m.onBeforeCompile = (sh, r) => {
        base?.call(m, sh, r); Object.assign(sh.uniforms, this.uniforms);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aFire; attribute vec3 aAxis, aRad; uniform float lickTime, lickUnit; uniform vec3 lickDrag; varying vec2 vLick;').replace('#include <begin_vertex>', `#include <begin_vertex>\n${LICK}`);
        if (key === 'body') sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vLick;').replace('#include <opaque_fragment>', FLAT);
      };
      m.customProgramCacheKey = () => `lick-${key}`;
      return m;
    };
    wire(mesh.material, 'body');
    if (shell) { const ink = shell.material, own = ink.clone(); own.userData = ink.userData; own.onBeforeCompile = ink.onBeforeCompile; shell.material = this.ink = wire(own, 'ink'); }
    mesh.onBeforeRender = () => this.step();
  }

  step() {
    const now = WIND.value, u = this.uniforms;
    if (this.last === now) return;
    const dt = this.last === null ? 0 : now - this.last, bone = this.mesh.skeleton.bones[1] || this.mesh;
    this.last = now; u.lickTime.value = (now / BEAT) % 1000;
    _p.setFromMatrixPosition(bone.matrixWorld);
    // correr ou saltar joga as pontas para trás
    if (dt > 0 && dt < 0.25) { _v.copy(_p).sub(this.at).divideScalar(-dt * 14).clampLength(0, 0.85); this.wind.lerp(_v, 1 - Math.exp(-9 * dt)); } else this.wind.set(0, 0, 0);
    this.at.copy(_p);
    this.mesh.matrixWorld.decompose(_d, _q, _s);
    u.lickDrag.value.copy(this.wind).applyQuaternion(_q.invert());
  }

  dispose() { this.ink?.dispose(); }
}
