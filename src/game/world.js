import * as THREE from 'three';
import { ARENA_RADIUS } from './config.js';
import { createBarrierTexture } from './world-kit.js';
import { ARENA_BUILDERS } from './arenas.js';
import { createTrainers } from './trainers.js';
import { WIND } from './arena-kit.js';
import { createObstacles } from './obstacles.js';
import { splitArena } from './arena-split.js';
import { createShadowCache } from './shadow-cache.js';

// Cria o mundo da arena. O cenário pode ser trocado a qualquer momento com
// setArena(id) — o lobby usa isso como pré-visualização e a batalha usa a
// arena escolhida no menu. A barreira e a iluminação de flash são persistentes.
export function createWorld(scene, renderer, camera) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  scene.fog = new THREE.FogExp2(0x2d1c52, 0.0055);

  // ---- barreira da arena (compartilhada por todos os temas) ----
  const barrierTex = createBarrierTexture();
  const barrier = new THREE.Mesh(
    new THREE.CylinderGeometry(ARENA_RADIUS - 0.25, ARENA_RADIUS - 0.25, 6.5, 96, 1, true),
    new THREE.MeshBasicMaterial({
      map: barrierTex, color: 0x7fe8ff, transparent: true, opacity: 0,
      side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    }),
  );
  barrier.position.y = 3.2;
  scene.add(barrier);
  const barrierState = {
    flash: 0,
    color: new THREE.Color(0x7fe8ff), // cor do flash atual
    base: new THREE.Color(0x7fe8ff), // cor tema da arena
  };
  const barrierTarget = new THREE.Color(0x7fe8ff);

  // treinadores: os mesmos dois em todas as arenas
  const trainers = createTrainers(scene);
  const obstacles = createObstacles(scene);
  const shadows = createShadowCache(renderer, scene);
  let focus = null; // quem a câmera precisa enxergar (lista de posições)

  // Todas as arenas ficam montadas, mas só a atual está na cena: o three.js
  // recalcula tudo o que está nela, mesmo escondido.
  const ready = new Map();
  let current = null;
  let currentId = null;
  const POINT_LIGHTS = 4; // igual em todas, para os materiais servirem em qualquer arena

  function prepare(id) {
    if (ready.has(id)) return ready.get(id);
    const built = ARENA_BUILDERS[id](renderer);
    let n = 0;
    built.group.traverse((o) => { if (o.isPointLight) n++; if (o.isLight && o.shadow && o.castShadow) built.sun = o; });
    for (; n < POINT_LIGHTS; n++) { const l = new THREE.PointLight(0x000000, 0, 1); l.position.y = -50; built.group.add(l); }
    splitArena(built.group);
    ready.set(id, built);
    obstacles.prepare(id);
    return built;
  }

  function setArena(id) {
    const key = ARENA_BUILDERS[id] ? id : 'estadio';
    if (key === currentId) return false;
    if (current) {
      current.group.removeFromParent();
      // só a arena em uso ocupa memória com mapa de sombra
      const sh = current.sun?.shadow;
      if (sh?.map) { sh.map.dispose(); sh.map = null; }
    }
    currentId = key;
    const built = prepare(key);
    scene.add(built.group);
    current = built;

    const tint = built.tint || {};
    scene.fog.color.set(tint.fog ?? 0x2d1c52);
    scene.fog.density = tint.density ?? 0.0055;
    renderer.toneMappingExposure = tint.exposure ?? 1.08;
    obstacles.setArena(key);
    trainers.setStone(tint.stone ?? '#59607c');
    barrierState.base.set(tint.barrier ?? 0x7fe8ff);
    shadows.bake(built);
    current.update(0, 0); // posiciona barcos, trem etc. antes do primeiro quadro
    return true;
  }

  // Envia tudo da arena à placa de vídeo, inclusive o que está fora da tela.
  function warm(id, draw) {
    setArena(id);
    const off = [];
    scene.traverseVisible((o) => { if (o.frustumCulled && (o.isMesh || o.isPoints || o.isSprite)) { o.frustumCulled = false; off.push(o); } });
    draw();
    for (const o of off) o.frustumCulled = true;
  }

  return {
    barrier,
    setArena,
    prepare,
    warm,
    trainers,
    obstacles,
    setFocus(list) { focus = list; },
    get hasCrowd() { return !!current?.crowd; },
    // kind: start | basic | move | heavy | special | ko
    react(kind, info) { current?.react?.(kind, info); },
    get arenaId() { return currentId; },
    update(time, dt) {
      WIND.value = time;
      current?.update(time, dt);
      trainers.update(time, dt, camera);
      obstacles.update(time, dt, camera, focus);

      barrierState.flash = Math.max(0, barrierState.flash - dt * 3.6);
      const pulse = barrierState.flash > 0 ? barrierState.flash * 0.9 + Math.sin(time * 28) * 0.06 * barrierState.flash : 0;
      barrier.material.opacity = Math.max(0, pulse);
      barrierTarget.copy(barrierState.flash > 0 ? barrierState.color : barrierState.base);
      barrier.material.color.lerp(barrierTarget, 1 - Math.exp(-12 * dt));
      barrier.material.map.offset.x = (time * 0.08) % 1;
    },
    flashBarrier(x, z, color = 0x7fe8ff) {
      barrierState.flash = 1;
      barrierState.color.set(color);
    },
  };
}
