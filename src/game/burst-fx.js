// Luzes da entrada: rastro da bola, clarão da abertura, lascas curvas, anel e
// estrelinhas. Tudo nasce invisível com a cena, para nada compilar no meio dela.
import * as THREE from 'three';

function paint(draw) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.translate(64, 64);
  draw(g);
  return new THREE.CanvasTexture(c);
}
const glow = (g, r, stops) => { const k = g.createRadialGradient(0, 0, 0, 0, 0, r); stops.forEach(([o, a]) => k.addColorStop(o, `rgba(255,255,255,${a})`)); g.fillStyle = k; g.fillRect(-64, -64, 128, 128); };

let tex = null;
const textures = () => (tex ||= {
  core: paint((g) => {
    glow(g, 62, [[0, 1], [0.45, 1], [0.62, 0.45], [1, 0]]);
    g.fillStyle = '#fff';
    for (let i = 0; i < 22; i++) { g.save(); g.rotate(i * 0.2856 + (i % 3) * 0.05); g.beginPath(); g.moveTo(22, -5); g.lineTo(42 + ((i * 7) % 5) * 4, 0); g.lineTo(22, 5); g.fill(); g.restore(); }
  }),
  star: paint((g) => {
    glow(g, 26, [[0, 0.9], [0.4, 0.3], [1, 0]]);
    g.fillStyle = '#fff';
    g.beginPath();
    for (let i = 0; i < 8; i++) { const r = i % 2 ? 6 : 60, a = (i / 8) * Math.PI * 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.fill();
  }),
  ring: paint((g) => { g.strokeStyle = '#fff'; g.lineWidth = 4; g.shadowColor = '#fff'; g.shadowBlur = 7; g.beginPath(); g.arc(0, 0, 53, 0, 7); g.stroke(); }),
  dot: paint((g) => glow(g, 60, [[0, 1], [0.35, 0.9], [0.6, 0.25], [1, 0]])),
});

const ease = (k) => 1 - (1 - k) ** 3;
const clamp01 = (k) => Math.min(1, Math.max(0, k));
const rnd = (a, b) => a + Math.random() * (b - a);
const TRAIL = 16;

export class BurstFx {
  constructor(parent, tint, tint2) {
    const t = textures();
    this.group = new THREE.Group();
    parent.add(this.group);
    this.time = -1;
    const sprite = (map, color) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      s.frustumCulled = false;
      this.group.add(s);
      return s;
    };
    this.halo = sprite(t.dot, tint);
    this.core = sprite(t.core, '#ffffff');
    this.rings = [sprite(t.ring, tint), sprite(t.ring, tint2)];
    this.stars = Array.from({ length: 16 }, (_, i) => ({ s: sprite(t.star, i % 3 ? '#ffffff' : i % 2 ? tint2 : '#ffe9a8'), v: new THREE.Vector3(), p: rnd(0, 6), size: rnd(0.22, 0.5), delay: rnd(0, 0.16) }));
    this.motes = Array.from({ length: 34 }, (_, i) => ({ s: sprite(t.dot, i % 4 ? tint : tint2), v: new THREE.Vector3(), size: rnd(0.07, 0.24), life: rnd(0.35, 0.75) }));
    // lascas: arcos finos que abrem girando
    this.shards = Array.from({ length: 7 }, (_, i) => {
      const g = new THREE.TorusGeometry(1, 0.035, 5, 18, rnd(0.7, 1.2)), pos = g.attributes.position, arc = g.parameters.arc;
      for (let k = 0; k < pos.count; k++) { // afina nas pontas
        const x = pos.getX(k), y = pos.getY(k), a = Math.atan2(y, x), w = Math.sin(clamp01(a / arc) * Math.PI) ** 0.7;
        pos.setXYZ(k, Math.cos(a) + (x - Math.cos(a)) * w, Math.sin(a) + (y - Math.sin(a)) * w, pos.getZ(k) * w);
      }
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: i % 3 ? tint : '#ffffff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
      m.frustumCulled = false;
      this.group.add(m);
      return { m, a: (i / 7) * Math.PI * 2 + rnd(-0.3, 0.3), tilt: rnd(-0.7, 0.7), r: rnd(0.8, 1.25) };
    });
    // rastro da bola: fita voltada para a câmera
    const geo = new THREE.BufferGeometry(), idx = [];
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 6), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TRAIL * 6), 3));
    for (let i = 0; i < TRAIL - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    geo.setIndex(idx);
    this.trail = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
    this.trail.frustumCulled = false;
    this.group.add(this.trail);
    this.path = [];
    this.tint = new THREE.Color(tint);
  }

  // pos = null deixa o rastro se apagar
  updateTrail(pos, camera, width = 0.2) {
    if (pos) this.path.unshift(pos.clone()); else this.path.pop();
    if (this.path.length > TRAIL) this.path.pop();
    const P = this.trail.geometry.attributes.position, C = this.trail.geometry.attributes.color, n = this.path.length;
    const d = new THREE.Vector3(), e = new THREE.Vector3(), q = new THREE.Vector3();
    for (let i = 0; i < TRAIL; i++) {
      const p = this.path[Math.min(i, n - 1)] || q.set(0, -50, 0), next = this.path[Math.min(i + 1, n - 1)] || p, prev = this.path[Math.max(0, Math.min(i, n - 1) - 1)] || p;
      d.subVectors(prev, next); e.subVectors(camera.position, p);
      d.cross(e).normalize().multiplyScalar(width * (1 - i / TRAIL));
      P.setXYZ(i * 2, p.x + d.x, p.y + d.y, p.z + d.z); P.setXYZ(i * 2 + 1, p.x - d.x, p.y - d.y, p.z - d.z);
      const f = i < n ? (1 - i / TRAIL) ** 1.6 : 0, w = Math.max(0, 1 - i / 6);
      for (const k of [0, 1]) C.setXYZ(i * 2 + k, f * (this.tint.r + (1 - this.tint.r) * w), f * (this.tint.g + (1 - this.tint.g) * w), f * (this.tint.b + (1 - this.tint.b) * w));
    }
    P.needsUpdate = C.needsUpdate = true;
  }

  burst(pos, size) {
    this.time = 0;
    this.size = size;
    this.origin = pos.clone();
    for (const s of this.stars) s.v.set(rnd(-1, 1), rnd(-0.75, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(0.7, 1.45) * size);
    for (const m of this.motes) m.v.set(rnd(-1, 1), rnd(-0.8, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(0.8, 1.7) * size);
  }

  update(dt, camera) {
    if (this.time < 0) return;
    this.time += dt;
    const t = this.time, S = this.size, o = this.origin;
    const at = (s, scale, alpha) => { s.position.copy(o); s.scale.setScalar(Math.max(0.001, scale)); s.material.opacity = Math.max(0, alpha); };
    // clarão: enche em 0,1 s e estoura
    at(this.core, S * 2.5 * ease(clamp01(t / 0.11)) * (1 + t * 0.8), t < 0.13 ? 1 : 1 - (t - 0.13) / 0.16);
    this.core.material.rotation = t * 2.4;
    at(this.halo, S * 4.6 * ease(clamp01(t / 0.16)), 0.75 * (1 - clamp01((t - 0.1) / 0.42)));
    this.rings.forEach((r, i) => { const k = clamp01((t - 0.09 - i * 0.05) / 0.5); at(r, S * (1.3 + 2.2 * ease(k)), k > 0 ? (1 - k) ** 1.2 : 0); });
    for (const s of this.shards) {
      const k = clamp01((t - 0.04) / 0.46);
      s.m.position.copy(o);
      s.m.quaternion.copy(camera.quaternion);
      s.m.rotateX(s.tilt); s.m.rotateZ(s.a + ease(k) * 1.5);
      s.m.scale.setScalar(S * s.r * (0.35 + 1.15 * ease(k)));
      s.m.material.opacity = k > 0 ? (1 - k) ** 1.3 : 0;
    }
    for (const m of this.motes) {
      const k = clamp01(t / m.life);
      at(m.s, m.size * S * (1.2 - 0.7 * k), 1 - k * k);
      m.s.position.addScaledVector(m.v, ease(k)); m.s.position.y -= 0.7 * k * k;
    }
    // as estrelas ficam piscando no ar depois que o resto some
    for (const s of this.stars) {
      const k = clamp01((t - 0.08 - s.delay) / 1.05);
      at(s.s, s.size * S * Math.sin(Math.min(1, k * 5) * Math.PI / 2) * (0.6 + 0.4 * Math.sin(t * 15 + s.p)), k > 0 ? 1 - k * k : 0);
      s.s.position.addScaledVector(s.v, ease(clamp01(k * 2.2))); s.s.position.y -= 0.22 * k;
    }
  }

  dispose() {
    this.group.removeFromParent();
    this.group.traverse((o) => { o.material?.dispose(); if (o.isMesh) o.geometry.dispose(); });
  }
}
