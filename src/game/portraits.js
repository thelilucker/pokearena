import * as THREE from 'three';
import { CHARACTERS, CHARACTER_ORDER, TYPES } from './config.js';
import { createCharacterModel, disposeModel, poseModelIdle } from './characters.js';

// Gera retratos 3D dos lutadores usando um renderer temporário.
export function renderPortraits(size = 384) {
  const out = {};
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  } catch {
    return out;
  }

  renderer.setPixelRatio(1);
  renderer.setSize(size, size, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x3a2b66, 2.1));

  const key = new THREE.DirectionalLight(0xfff0dd, 2.8);
  key.position.set(3, 5, 6);
  scene.add(key);

  const rim = new THREE.DirectionalLight(0x8fc8ff, 2.0);
  rim.position.set(-4, 2.5, -3.5);
  scene.add(rim);

  const fill = new THREE.DirectionalLight(0xffffff, 0.7);
  fill.position.set(-4, 1, 4);
  scene.add(fill);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);

  for (const id of CHARACTER_ORDER) {
    const char = CHARACTERS[id];
    const model = createCharacterModel(id);
    model.userData.rig?.sizer?.scale.setScalar(1); // no retrato todos ocupam o quadro
    scene.add(model);
    model.rotation.y = -0.58;
    poseModelIdle(model, 0.8, 0);
    model.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(model, true);
    const center = box.getCenter(new THREE.Vector3());
    const dims = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(dims.x, dims.y, dims.z);
    const dist = (maxDim / (2 * Math.tan((30 * Math.PI) / 360))) * 1.12 + 0.25;
    camera.position.set(0, center.y + dims.y * 0.04, dist);
    camera.lookAt(0, center.y - dims.y * 0.02, 0);
    camera.updateProjectionMatrix();

    const typeColor = new THREE.Color(TYPES[char.type].color);
    rim.color.copy(typeColor).lerp(new THREE.Color(0xffffff), 0.35);
    rim.intensity = 2.4;

    renderer.render(scene, camera);
    out[id] = renderer.domElement.toDataURL('image/png');

    scene.remove(model);
    disposeModel(model);
  }

  renderer.dispose();
  renderer.forceContextLoss?.();
  return out;
}

// Ícones próprios: public/icones/<nome>.webp (ou .png, .svg) toma o lugar do retrato 3D.
// O recorte mostra o rosto: centro x, y e lado do quadro, em fração da imagem.
const FACE = {
  aggron: [0.38, 0.25, 0.62], aurorus: [0.32, 0.27, 0.56], bulbasaur: [0.38, 0.46, 0.70], cacturne: [0.47, 0.27, 0.52],
  charmander: [0.33, 0.26, 0.54], croagunk: [0.40, 0.22, 0.54], elekid: [0.50, 0.47, 0.62], feraligatr: [0.47, 0.30, 0.56],
  granbull: [0.56, 0.24, 0.56], heracross: [0.44, 0.36, 0.64], houndoom: [0.34, 0.22, 0.46], magmortar: [0.38, 0.26, 0.56],
  marowak: [0.35, 0.48, 0.62], metagross: [0.50, 0.42, 0.66], mismagius: [0.48, 0.28, 0.62], noctowl: [0.42, 0.28, 0.52],
  pikachu: [0.36, 0.32, 0.62], salamence: [0.22, 0.36, 0.46], scizor: [0.43, 0.27, 0.50], skarmory: [0.21, 0.35, 0.46],
  squirtle: [0.40, 0.23, 0.52], umbreon: [0.63, 0.30, 0.58], ursaring: [0.47, 0.18, 0.42],
};

function cropFace(image, [x, y, side]) {
  const out = document.createElement('canvas'), g = out.getContext('2d'), size = 320;
  out.width = out.height = size;
  const k = size / side, ratio = (image.naturalHeight || 1) / (image.naturalWidth || 1);
  g.imageSmoothingQuality = 'high';
  g.drawImage(image, size / 2 - x * k, size / 2 - y * k * ratio, k, k * ratio);
  return out.toDataURL('image/png');
}

export async function loadIcons() {
  const base = import.meta.env.BASE_URL, out = {};
  const load = (src) => new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = src; });
  await Promise.all(CHARACTER_ORDER.map(async (id) => {
    let im = null;
    for (const ext of ['webp', 'png', 'svg']) im ||= await load(`${base}icones/${id}.${ext}`);
    if (im) out[id] = FACE[id] ? cropFace(im, FACE[id]) : im.src;
  }));
  return out;
}
