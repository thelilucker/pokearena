// Todas as faíscas, clarões, anéis e cortes da luta saem daqui, num único desenho
// instanciado. A forma de cada um é calculada no shader (nada de esferas e discos
// lisos): borda recortada, dois tons e miolo claro, como quadro de anime.
import * as THREE from 'three';

export const K = { STAR: 0, STREAK: 1, PUFF: 2, RING: 3, ORB: 4, ARC: 5, DROP: 6, LEAF: 7, GLOW: 8, SPARK: 9, FLAME: 10, SHARD: 11, SLASH: 12 };
const MAX = 720;

export const FX_NOISE = `
  float hash(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
  float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
  float fbm(vec2 p){ return vn(p)*.6+vn(p*2.1+7.3)*.27+vn(p*4.3+3.1)*.13; }`;

const rgb = new Map(), _c = new THREE.Color();
const colorOf = (c) => { let v = rgb.get(c); if (!v) { _c.set(c); v = [_c.r, _c.g, _c.b]; rgb.set(c, v); } return v; };

const material = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  vertexShader: `attribute vec4 aPos,aDir,aA,aB,aK; varying vec2 vUv; varying vec4 vA,vB,vK;
    void main(){ vUv=position.xy*2.; vA=aA; vB=aB; vK=aK; vec2 q=position.xy*2.; float c=cos(aK.z), s=sin(aK.z);
      if(aDir.w<0.){ // deitado no chão ou inclinado
        vec3 r=vec3(c,0.,-s), f=vec3(s,0.,c); r=r*cos(aDir.x)+vec3(0.,sin(aDir.x),0.);
        gl_Position=projectionMatrix*viewMatrix*vec4(aPos.xyz+(r*q.x+f*q.y)*aPos.w,1.); return; }
      vec4 p=viewMatrix*vec4(aPos.xyz,1.); q*=smoothstep(.6,4.2,-p.z); // perto da lente encolhe, para não tapar a luta
      if(aDir.w>0.){ vec2 v=(viewMatrix*vec4(aDir.xyz,0.)).xy; float l=length(v); vec2 n=l>1e-3?v/l:vec2(0.,1.); p.xy+=(n*q.y*(1.+aDir.w*l)+vec2(n.y,-n.x)*q.x)*aPos.w; }
      else p.xy+=vec2(q.x*c-q.y*s,q.x*s+q.y*c)*aPos.w;
      gl_Position=projectionMatrix*p; }`,
  fragmentShader: `varying vec2 vUv; varying vec4 vA,vB,vK; ${FX_NOISE}
    void main(){ vec2 p=vUv; float t=vA.w, s=vK.y, now=vK.w, r=length(p), a=atan(p.x,p.y), e=1.-pow(1.-t,3.), d=0., h=0.; int k=int(vK.x+.5);
      if(k==8){ float g=max(0.,1.-r); g=g*g*(1.-t); if(g<.004) discard; gl_FragColor=vec4(vA.rgb,1.);
        #include <colorspace_fragment>
        gl_FragColor=vec4(gl_FragColor.rgb*g,0.); return; }
      if(k==0){ // estrela de impacto: pontas irregulares que abrem e se esvaziam por dentro
        float c=a*1.4323945, id=floor(c+s), w=abs(fract(c+s)-.5)*2.; float len=.45+.5*hash(vec2(mod(id,9.),s));
        float R=(.30+len*pow(w,3.))*min(1.,.45+e*.8); d=R-r; d=min(d,r-max(0.,t-.35)*1.5*(.6+.4*w)); h=1.-r/max(R,.01)+.35*(1.-t); }
      else if(k==1){ // riscos radiais
        float c=a*4.1380285, id=floor(c), f=abs(fract(c)-.5); float g=hash(vec2(id,s)); float r0=mix(.12,.62,e)+g*.24, r1=r0+.42*(1.-t)*(.4+g);
        float w=clamp((r-r0)/max(r1-r0,.01),0.,1.); d=(.15*sin(sqrt(w)*3.1416)*(1.-t*.6)*step(.45,g)-f)*r*.24-.0015; h=1.; }
      else if(k==2){ // tufo que se enrola e dissolve
        float g=r*1.7+t*1.4+s; mat2 m=mat2(cos(g),-sin(g),sin(g),cos(g)); vec2 q=m*p; float n=fbm(q*2.3+s*3.), n2=fbm(q*3.4+s*5.);
        d=.98-r*1.05-(1.-n)*.62-max(0.,t-.12)*(.15+n2*1.35); h=.30+(p.y*.42-p.x*.18)-t*.75+n*.75; }
      else if(k==3){ float n=vn(vec2(a*3.+s,t*2.)); float R=mix(vB.w,.93,e); d=.075*(.45+.9*n)*(1.-t*.8)-abs(r-R); d-=max(0.,t-.45)*.12*vn(vec2(a*9.,s)); h=.7-abs(r-R)*9.; }
      else if(k==4){ float g=3.4*r-now*7.+s; vec2 q=vec2(p.x*cos(g)-p.y*sin(g),p.x*sin(g)+p.y*cos(g)); float n=fbm(q*2.1+s); d=.80-r+(n-.55)*.5; h=1.02-r*1.15+(n-.5)*.7; }
      else if(k==5){ float f=floor(now*22.); float y=(vn(vec2(p.x*3.3+s+f*3.7,s))-.5)*1.1+(vn(vec2(p.x*9.+f*5.1,s+4.))-.5)*.45; float w=1.-p.x*p.x; d=.085*w*(1.-t*.7)-abs(p.y-y*w); d*=step(.18,hash(vec2(f,s))); d-=.001; h=.9; }
      else if(k==6){ float y=p.y*.5+.5; d=.62*sqrt(max(0.,y*(1.-y)*4.))*(.35+.65*y)-abs(p.x); d-=t*t*.5; h=.35+step(length(p-vec2(-.16,.30)),.17)*.6; }
      else if(k==7){ d=(1.-p.y*p.y)*(.42-.12*p.y)-abs(p.x)-t*t*t*.4; h=abs(p.x)<.05?.2:(p.x>0.?.75:.42); }
      else if(k==9){ d=(1.-abs(p.y))*.42*(1.-t*.6)-abs(p.x); h=1.-abs(p.x)*4.-t*.3; }
      else if(k==10){ float v=1.-(p.y*.5+.5), x=p.x; float n=fbm(vec2(x*1.4+s,v*2.2-now*2.6)); x+=(n-.5)*1.3*v; d=pow(max(1.-v,0.),.8)*sqrt(smoothstep(-.02,.16,v))*.92-abs(x)-(n-.3)*.5*v-t*t*.6; h=d*1.5+.16-v*.1; }
      else if(k==11){ d=1.-abs(p.y)-abs(p.x)*2.1-t*t*.6; h=p.x>p.y*.18?.85:.3; }
      else if(k==12){ // corte: a ponta corre pelo arco e deixa a cauda afinando
        float dir=sign(vK.w), sw=abs(vK.w), head=(-sw*.5+sw*min(1.,e*1.12)); float q=head-a*dir; q=mod(q+.25,6.2831853)-.25; float len=vB.w*(1.-t*.55); float u=q/len;
        float w=smoothstep(-.03,.12,u)*pow(max(0.,1.-u),.75)*step(u,1.); float n=vn(vec2(r*26.,a*1.5+s)); float th=.44*w*(1.-t*.75);
        d=min(.95-r,r-(.95-th)); d-=n*.16*smoothstep(.15,1.,u)*step(.001,w); d=w<=0.?-1.:d; h=1.-(.95-r)*3.6-t*.3; }
      float w=clamp(fwidth(d),.002,.2), al=smoothstep(-w*.6,w*.6,d); if(al<.01) discard;
      float q=clamp(fwidth(h),.002,.2); vec3 c=mix(vB.rgb,vA.rgb,smoothstep(.45-q,.45+q,h)); c=mix(c,mix(vA.rgb,vec3(1.),.8),smoothstep(.78-q,.78+q,h));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      gl_FragColor=vec4(gl_FragColor.rgb*al,al*(1.-((k==4||k==5||k==9||k==3)?.45:0.))); }`,
});

export class FxSprites {
  constructor(parent) {
    const g = new THREE.InstancedBufferGeometry(), src = new THREE.PlaneGeometry(1, 1);
    g.index = src.index; g.setAttribute('position', src.attributes.position);
    this.arr = {};
    for (const n of ['aPos', 'aDir', 'aA', 'aB', 'aK']) { const b = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); this.arr[n] = b; }
    g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, material());
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 7;
    parent.add(this.mesh);
    this.live = []; this.free = []; this.held = new Set(); this.time = 0;
  }

  // o = { x,y,z, size, end, life, kind, a, b, vx,vy,vz, gravity, drag, rot, spin, stretch, flat, tilt, delay, param, sweep }
  add(o) {
    if (this.live.length >= MAX - 40) return null;
    const s = this.free.pop() || {};
    s.x = o.x; s.y = o.y; s.z = o.z; s.s0 = o.size; s.s1 = o.end ?? o.size; s.max = s.life = o.life; s.kind = o.kind;
    s.a = colorOf(o.a || '#ffffff'); s.b = colorOf(o.b || o.a || '#ffffff');
    s.vx = o.vx || 0; s.vy = o.vy || 0; s.vz = o.vz || 0; s.gravity = o.gravity || 0; s.drag = o.drag || 0;
    s.rot = o.rot || 0; s.spin = o.spin || 0; s.stretch = o.flat ? -1 : o.stretch || 0; s.tilt = o.tilt || 0;
    s.delay = o.delay || 0; s.param = o.param || 0; s.sweep = o.sweep || 0; s.seed = Math.random() * 20; s.follow = o.follow || null; s.fx = s.fy = s.fz = undefined;
    this.live.push(s);
    return s;
  }

  // sprite que dura até ser solto (projétil no ar)
  hold(o) { const s = { x: o.x, y: o.y, z: o.z, size: o.size, kind: o.kind, a: colorOf(o.a), b: colorOf(o.b), dx: 0, dy: 1, dz: 0, stretch: o.stretch || 0, rot: 0, seed: Math.random() * 20 }; this.held.add(s); return s; }
  drop(s) { this.held.delete(s); }

  update(dt) {
    this.time += dt;
    const { aPos: P, aDir: D, aA: A, aB: B, aK: Q } = this.arr, now = this.time;
    let n = 0;
    const put = (s, size, t, dx, dy, dz) => {
      const i = n++ * 4;
      P.array[i] = s.x; P.array[i + 1] = s.y; P.array[i + 2] = s.z; P.array[i + 3] = size;
      D.array[i] = dx; D.array[i + 1] = dy; D.array[i + 2] = dz; D.array[i + 3] = s.stretch;
      A.array[i] = s.a[0]; A.array[i + 1] = s.a[1]; A.array[i + 2] = s.a[2]; A.array[i + 3] = t;
      B.array[i] = s.b[0]; B.array[i + 1] = s.b[1]; B.array[i + 2] = s.b[2]; B.array[i + 3] = s.param || 0;
      Q.array[i] = s.kind; Q.array[i + 1] = s.seed; Q.array[i + 2] = s.rot; Q.array[i + 3] = s.sweep || now % 60;
    };
    const L = this.live;
    let w = 0;
    for (let i = 0; i < L.length; i++) {
      const s = L[i];
      if (s.delay > 0) { s.delay -= dt; L[w++] = s; continue; }
      s.life -= dt;
      if (s.life <= 0) { this.free.push(s); continue; }
      const f = Math.exp(-s.drag * dt);
      s.vx *= f; s.vz *= f; s.vy = s.vy * f - s.gravity * dt;
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.rot += s.spin * dt;
      if (s.follow) { s.x += s.follow.x - (s.fx ?? s.follow.x); s.y += s.follow.y - (s.fy ?? s.follow.y); s.z += s.follow.z - (s.fz ?? s.follow.z); s.fx = s.follow.x; s.fy = s.follow.y; s.fz = s.follow.z; }
      if (s.y < 0.04 && s.stretch >= 0) { s.y = 0.04; s.vy = Math.abs(s.vy) * 0.25; }
      const t = 1 - s.life / s.max, k = 1 - (1 - t) ** 2;
      if (s.stretch > 0) { const l = Math.hypot(s.vx, s.vy, s.vz) || 1; put(s, s.s0 + (s.s1 - s.s0) * t, t, s.vx / l, s.vy / l, s.vz / l); } else put(s, s.s0 + (s.s1 - s.s0) * k, t, s.tilt, 0, 0);
      L[w++] = s;
    }
    L.length = w;
    for (const s of this.held) if (n < MAX) put(s, s.size, 0, s.dx, s.dy, s.dz);
    this.mesh.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    for (const b of [P, D, A, B, Q]) { b.clearUpdateRanges(); b.addUpdateRange(0, n * 4); b.needsUpdate = true; }
  }

  clear() {
    for (const s of this.live) this.free.push(s);
    this.live.length = 0; this.held.clear();
    this.mesh.geometry.instanceCount = 0;
  }
}
