// Sombra do cenário guardada: o que não se mexe é desenhado no mapa de sombra
// uma vez por arena; a cada quadro só entram lutadores, treinadores e objetos.
//
// Um triângulo invisível é o primeiro da cena a "fazer sombra". No momento em
// que o three.js acabou de limpar o mapa, ele copia para lá a profundidade
// guardada, e o resto da cena é desenhado por cima.
import * as THREE from 'three';

export function createShadowCache(renderer, scene) {
  const gl = renderer.getContext();
  const seed = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false }));
  seed.name = 'sombra-guardada';
  seed.castShadow = true;
  seed.frustumCulled = false;
  seed.visible = false;
  scene.add(seed);
  scene.children.unshift(scene.children.pop()); // precisa vir antes de todos

  const camera = new THREE.PerspectiveCamera();
  let store = null, size = 0, ready = false;
  const buffer = (target) => renderer.properties.get(target).__webglFramebuffer;

  function copy(from, to) {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to);
    gl.blitFramebuffer(0, 0, size, size, 0, 0, size, size, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
  }

  seed.onBeforeShadow = () => {
    const map = seed.userData.sun?.shadow.map;
    if (!ready || !map) return;
    gl.disable(gl.SCISSOR_TEST);
    copy(buffer(store), buffer(map));
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer(map));
  };

  // Quem se mexe sozinho (barcos, trens, plateia) continua desenhado a cada quadro.
  function findStill(built) {
    const all = [];
    built.group.traverse((o) => { if (o.isMesh && (o.castShadow || o.userData.still)) all.push(o); });
    const look = (o) => [o.visible, o.instanceMatrix?.version, o.count, ...o.matrixWorld.elements.map((v) => Math.round(v * 1e4))].join();
    const states = [0, 2.3, 5.9, 13.7].map((t) => { built.update(t, 0.016); built.group.updateMatrixWorld(true); return all.map(look); });
    return all.filter((o, i) => !o.isSkinnedMesh && !o.morphTargetInfluences && states.every((s) => s[i] === states[0][i]));
  }

  return {
    // chamado ao trocar de arena, com ela já visível
    bake(built) {
      ready = false;
      seed.visible = false;
      const sun = built.sun;
      if (!sun) return;
      if (!built.still) { built.still = findStill(built); for (const o of built.still) o.userData.still = true; }
      const shadow = sun.shadow, others = [];
      // só a arena parada, sem lutadores nem objetos
      scene.traverse((o) => { if (o.isMesh && o.castShadow && !o.userData.still) { others.push(o); o.castShadow = false; } });
      for (const o of built.still) o.castShadow = true;
      const view = renderer.getViewport(new THREE.Vector4()), target = renderer.getRenderTarget(), clear = renderer.autoClear;
      shadow.needsUpdate = true;
      camera.position.set(0, -500, 0); camera.lookAt(0, -1000, 0.01); camera.updateMatrixWorld();
      renderer.setViewport(0, 0, 1, 1);
      renderer.render(scene, camera); // olha para o nada: só interessa o mapa de sombra
      renderer.setViewport(view);
      for (const o of others) o.castShadow = true;
      for (const o of built.still) o.castShadow = false;
      const map = shadow.map;
      if (!map?.depthTexture) { for (const o of built.still) o.castShadow = true; return; }
      size = map.width;
      if (!store) {
        store = new THREE.WebGLRenderTarget(size, size, { depthBuffer: true });
        store.depthTexture = new THREE.DepthTexture(size, size, map.depthTexture.type);
        store.depthTexture.format = map.depthTexture.format;
        renderer.initRenderTarget(store);
      }
      while (gl.getError() !== gl.NO_ERROR); // começa limpo
      copy(buffer(map), buffer(store));
      renderer.autoClear = clear;
      renderer.resetState();
      renderer.setRenderTarget(target);
      if (gl.getError() !== gl.NO_ERROR) { // placa sem suporte à cópia: volta ao jeito normal
        for (const o of built.still) o.castShadow = true;
        return;
      }
      seed.userData.sun = sun;
      ready = seed.visible = true;
    },
  };
}
