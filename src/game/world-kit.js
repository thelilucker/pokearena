import * as THREE from 'three';
import { ARENA_RADIUS } from './config.js';
import { rand } from './utils.js';

const TAU = Math.PI * 2;

// Raio do piso jogável (a barreira fica um pouco antes, em ARENA_RADIUS - 0.25).
export const FLOOR_RADIUS = ARENA_RADIUS + 1.2;

// Ponto de luz redondo e suave (estrelas, poeira, flocos de neve).
export function createDotTexture(hard = 0.35) {
  const S = 64;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(hard, 'rgba(255,255,255,.85)');
  g.addColorStop(hard + 0.25, 'rgba(255,255,255,.28)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBarrierTexture() {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 256, 0, 0);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.18, 'rgba(255,255,255,0.45)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.12)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 256);
  for (let y = 40; y < 256; y += 26) {
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(0, y, 32, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.x = 14;
  return tex;
}

// Céu em gradiente com sol/lua desenhado no shader.
export function createSky({ top, mid, horizon, bottom, sun, sunDir = [-0.55, 0.08, -0.82], sunPower = 1 }) {
  const geo = new THREE.SphereGeometry(600, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      topColor: { value: new THREE.Color(top) },
      midColor: { value: new THREE.Color(mid) },
      horizonColor: { value: new THREE.Color(horizon) },
      bottomColor: { value: new THREE.Color(bottom) },
      sunColor: { value: new THREE.Color(sun) },
      sunDir: { value: new THREE.Vector3(...sunDir).normalize() },
      sunPower: { value: sunPower },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform vec3 topColor, midColor, horizonColor, bottomColor, sunColor, sunDir;
      uniform float sunPower;
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.24, h));
        col = mix(col, topColor, smoothstep(0.2, 0.65, h));
        col = mix(col, bottomColor, smoothstep(0.02, -0.28, h));
        float s = max(dot(d, sunDir), 0.0);
        col += sunColor * sunPower * (pow(s, 600.0) * 3.2 + pow(s, 22.0) * 0.4 + pow(s, 4.0) * 0.09);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}

// Estrelas ao redor de toda a arena.
export function createStars(count = 420, color = 0xdfe8ff, size = 1.7) {
  const positions = [];
  for (let i = 0; i < count; i++) {
    const a = Math.random() * TAU;
    const el = rand(0.12, 1.35);
    const r = 300;
    positions.push(Math.cos(a) * Math.cos(el) * r, Math.sin(el) * r, Math.sin(a) * Math.cos(el) * r);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return new THREE.Points(geo, new THREE.PointsMaterial({
    color, size, map: createDotTexture(0.22), sizeAttenuation: true, transparent: true, opacity: 0.9,
    depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
  }));
}

// ------------------------------------------------------------------ helpers de tema

const dotCache = new Map();
export function dotTexture(hard = 0.35) {
  const key = String(hard);
  if (!dotCache.has(key)) {
    const t = createDotTexture(hard);
    t.userData.keep = true;
    dotCache.set(key, t);
  }
  return dotCache.get(key);
}

// Sprite aditivo para brilhos (lava, cristais, cogumelos, lua).
export function glowSprite(color, size, opacity = 0.8) {
  const mat = new THREE.SpriteMaterial({
    map: dotTexture(0.25), color, transparent: true, opacity,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  });
  const s = new THREE.Sprite(mat);
  s.scale.setScalar(size);
  return s;
}

export function addSky(group, palette) {
  const sky = createSky(palette);
  sky.renderOrder = -10;
  group.add(sky);
  return sky;
}

export function addStars(group, count = 420, color = 0xdfe8ff, size = 1.7, opacity = 0.9) {
  const stars = createStars(count, color, size);
  stars.material.opacity = opacity;
  group.add(stars);
  return stars;
}

export function addLights(group, cfg) {
  const hemi = new THREE.HemisphereLight(cfg.hemi[0], cfg.hemi[1], cfg.hemi[2]);
  group.add(hemi);

  const sun = new THREE.DirectionalLight(cfg.sunColor, cfg.sunInt);
  sun.position.set(...cfg.sunPos);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -31;
  sun.shadow.camera.right = 31;
  sun.shadow.camera.top = 31;
  sun.shadow.camera.bottom = -31;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 95;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.shadow.camera.updateProjectionMatrix();
  group.add(sun, sun.target);

  const rim = new THREE.DirectionalLight(cfg.rimColor, cfg.rimInt);
  rim.position.set(...cfg.rimPos);
  group.add(rim);

  const fill = new THREE.DirectionalLight(cfg.fillColor, cfg.fillInt);
  fill.position.set(...cfg.fillPos);
  group.add(fill);

  return { hemi, sun, rim, fill };
}

// Textura de chão contínuo (campo, neve, rocha) repetida em discos grandes.

