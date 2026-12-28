// ===========================================================================
// world-anime.js — direção de arte "Anime 2.5D"
//
// • Cel-shading: materiais PBR (MeshStandard) viram MeshToonMaterial com um
//   mapa de gradiente em degraus (3 tons), preservando cor, textura e emissivo.
// • Contorno de tinta: "inverted hull" (casca traseira inflada ao longo da
//   normal) para dar o traço de nanquim clássico aos objetos em primeiro plano.
//   Peças nativas de cenário (userData.noAnime) preservam o PBR texturizado.
// ===========================================================================
import * as THREE from 'three';

// ------------------------------------------------------------ cel-shading
const gradientCache = new Map();

// Mapa de gradiente em degraus para MeshToonMaterial (3 tons por padrão).
export function toonGradient(steps = 3, low = 0.34) {
  const key = `${steps}|${low}`;
  if (!gradientCache.has(key)) {
    const data = new Uint8Array(steps);
    for (let i = 0; i < steps; i++) {
      const t = steps === 1 ? 1 : i / (steps - 1);
      data[i] = Math.round(255 * (low + (1 - low) * t));
    }
    const tex = new THREE.DataTexture(data, steps, 1, THREE.RedFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    tex.userData.keep = true;
    gradientCache.set(key, tex);
  }
  return gradientCache.get(key);
}

function isConvertible(m) {
  return !!m && (m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshPhysicalMaterial);
}

// Converte um material PBR em MeshToonMaterial preservando o essencial.
export function toToonMaterial(src, { steps = 3, low = 0.34 } = {}) {
  if (!isConvertible(src)) return src;
  const m = new THREE.MeshToonMaterial({
    name: src.name,
    color: src.color ? src.color.clone() : new THREE.Color(0xffffff),
    map: src.map || null,
    gradientMap: toonGradient(steps, low),
    emissive: src.emissive ? src.emissive.clone() : new THREE.Color(0x000000),
    emissiveIntensity: src.emissiveIntensity ?? 1,
    emissiveMap: src.emissiveMap || null,
    alphaMap: src.alphaMap || null,
    alphaTest: src.alphaTest || 0,
    transparent: src.transparent,
    opacity: src.opacity,
    side: src.side,
    vertexColors: src.vertexColors ?? false,
    fog: src.fog ?? true,
    depthWrite: src.depthWrite,
    toneMapped: src.toneMapped ?? true,
  });
  if (src.userData) m.userData = { ...src.userData };
  return m;
}

// Material de contorno (casca invertida inflada ao longo da normal).
// O programa é compartilhado; a espessura é um uniform por material.
export function createOutlineMaterial(thickness = 0.04, color = 0x1a1226) {
  const mat = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide, fog: true });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uOutline = { value: thickness };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uOutline;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n  transformed += normalize( normal ) * uOutline;',
      );
  };
  mat.customProgramCacheKey = () => 'pokearena-anime-outline';
  mat.userData.isOutline = true;
  return mat;
}

// Cria a malha de contorno correspondente a uma malha (comum ou skinned).
export function createOutlineMesh(mesh, material) {
  if (mesh.isInstancedMesh) return null;
  if (!mesh.geometry?.attributes?.normal) return null;
  const outline = mesh.clone(false);
  outline.material = material;
  outline.name = `${mesh.name || 'mesh'}_outline`;
  outline.castShadow = false;
  outline.receiveShadow = false;
  outline.userData.isOutline = true;
  outline.userData.noAnime = true;
  outline.raycast = () => {};
  outline.renderOrder = mesh.renderOrder;
  return outline;
}

