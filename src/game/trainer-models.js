import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { ColladaLoader } from 'three/examples/jsm/loaders/ColladaLoader.js';

const BASE = import.meta.env.BASE_URL || '/'; // o site pode estar numa subpasta (GitHub Pages)

const cache = new Map();
const loader = new ColladaLoader();

// O ColladaLoader nomeia os ossos pelo `sid` do DAE (joint0, joint1...).
// Estes mapas ligam cada osso lógico ao joint exato de cada treinador.
const RIG_JOINTS = {
  player: {
    hips: 'joint84', spine: 'joint5', neck: 'joint6', head: 'joint7',
    armL: 'joint26', foreL: 'joint27', handL: 'joint28',
    armR: 'joint49', foreR: 'joint50', handR: 'joint51',
    thighL: 'joint85', shinL: 'joint86', footL: 'joint87',
    thighR: 'joint89', shinR: 'joint90', footR: 'joint91',
  },
  rival: {
    hips: 'joint7', spine: 'joint18', neck: 'joint50', head: 'joint51',
    armL: 'joint28', foreL: 'joint30', handL: 'joint32',
    armR: 'joint71', foreR: 'joint73', handR: 'joint75',
    thighL: 'joint8', shinL: 'joint9', footL: 'joint10',
    thighR: 'joint12', shinR: 'joint13', footR: 'joint14',
  },
};

// Cadeias usadas para apontar ossos: pai -> filho (a direção é pai→filho).
const AIM_LINKS = {
  armL: 'foreL', foreL: 'handL',
  armR: 'foreR', foreR: 'handR',
  thighL: 'shinL', shinL: 'footL',
  thighR: 'shinR', shinR: 'footR',
};

// A malha da íris fica um pouco à frente do rosto: na profundidade ela recua, para
// só aparecer pelos furos dos olhos. A posição na tela não muda.
function sinkBehindFace(material) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 sunk = projectionMatrix * ( mvPosition - vec4( 0., 0., 0.22, 0. ) );
      gl_Position.z = sunk.z / sunk.w * gl_Position.w;`);
  };
  material.customProgramCacheKey = () => 'trainer-iris';
}

export async function loadTrainerModel(side) {
  if (cache.has(side)) return cache.get(side);
  const url = side === 'player'
    ? BASE + 'models/trainers/red/tr0022_00_red.dae'
    : BASE + 'models/trainers/chase/tr0001_00_hero.dae';
  const promise = new Promise((resolve, reject) => loader.load(url, (data) => resolve(data.scene), undefined, reject));
  cache.set(side, promise);
  const root = await promise;
  root.traverse((o) => {
    if (o.isMesh || o.isSkinnedMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      o.frustumCulled = false;
    }
  });
  root.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of [o.material].flat()) {
      m.transparent = false; // o DAE marca tudo como translúcido, mas nada é
      // o branco dos olhos é um furo na textura do rosto, por onde aparece a íris
      if (/eye$/i.test(m.name)) m.alphaTest = 0.5;
      if (m.name === 'pupil') sinkBehindFace(m);
    }
  });
  root.userData.kind = 'dae-trainer';
  return root;
}

// Pose fechada da Pokébola: o DAE "Open" traz a bola aberta (as duas metades
// giradas nos ossos Offset_Node/Waist). Os valores abaixo vêm do DAE fechado
// do mesmo modelo e recolocam as metades na posição de bola fechada.
const BALL_CLOSED = {
  offsetQ: new THREE.Quaternion(-0.7071, -0.00223, 0.70711, 0.00223).normalize(),
  offsetS: new THREE.Vector3(1, 1, 0.9995),
  waistP: new THREE.Vector3(0, 0.0121, 0),
  waistQ: new THREE.Quaternion(-0.49986, -0.50014, 0.50029, 0.49971).normalize(),
};

function closePokeball(root) {
  const offset = root.getObjectByName('joint3');
  const waist = root.getObjectByName('joint4');
  if (offset) { offset.quaternion.copy(BALL_CLOSED.offsetQ); offset.scale.copy(BALL_CLOSED.offsetS); }
  if (waist) { waist.position.copy(BALL_CLOSED.waistP); waist.quaternion.copy(BALL_CLOSED.waistQ); }
  root.updateMatrixWorld(true);
  return root;
}

export async function loadPokeball(kind = 'poke', open = false) {
  const base = kind === 'great' ? 'great' : 'poke';
  const openKey = `ball:${base}:open`;
  if (!cache.has(openKey)) {
    const url = base === 'great'
      ? BASE + 'models/pokeballs/greatball/ob0203_00_greatballOpenCollada.dae'
      : BASE + 'models/pokeballs/pokeball/ob0204_00_monsterballOpenCollada.dae';
    const promise = new Promise((resolve, reject) => loader.load(url, (data) => resolve(data.scene), undefined, reject));
    cache.set(openKey, promise.then((root) => {
      root.traverse((o) => { if (o.isMesh || o.isSkinnedMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
      root.userData.kind = 'dae-pokeball';
      return root;
    }));
  }
  const root = await cache.get(openKey);
  if (open) return root;
  const closedKey = `ball:${base}:closed`;
  if (!cache.has(closedKey)) cache.set(closedKey, closePokeball(cloneTrainerScene(root)));
  return cache.get(closedKey);
}

// Gira um osso em torno de um eixo expresso no espaço do wrapper.
export function rotateBone(wrapper, bone, axisLocal, angle) {
  if (!bone || Math.abs(angle) < 1e-4) return;
  bone.updateWorldMatrix(true, false);
  const wrapperQ = wrapper.getWorldQuaternion(new THREE.Quaternion());
  const parentQ = bone.parent.getWorldQuaternion(new THREE.Quaternion());
  const boneQ = bone.getWorldQuaternion(new THREE.Quaternion());
  const axisWorld = axisLocal.clone().applyQuaternion(wrapperQ).normalize();
  const delta = new THREE.Quaternion().setFromAxisAngle(axisWorld, angle);
  const newWorld = delta.multiply(boneQ);
  bone.quaternion.copy(parentQ.invert().multiply(newWorld));
  bone.updateWorldMatrix(true, false);
}

// Aponta um osso para uma direção-alvo (espaço do wrapper), preservando a pose do pai.
export function aimBone(wrapper, bone, targetDir) {
  if (!bone || !bone.userData.restDirBone) return;
  bone.updateWorldMatrix(true, false);
  const wrapperQ = wrapper.getWorldQuaternion(new THREE.Quaternion());
  const parentQ = bone.parent.getWorldQuaternion(new THREE.Quaternion());
  const boneQ = bone.getWorldQuaternion(new THREE.Quaternion());
  const curLocal = bone.userData.restDirBone.clone()
    .applyQuaternion(wrapperQ.clone().invert().multiply(boneQ)).normalize();
  const delta = new THREE.Quaternion().setFromUnitVectors(curLocal, targetDir);
  const newWorld = wrapperQ.clone().multiply(delta).multiply(wrapperQ.clone().invert()).multiply(boneQ);
  bone.quaternion.copy(parentQ.invert().multiply(newWorld));
  bone.updateWorldMatrix(true, false);
}

export function normalizeTrainerScene(root, targetHeight = 2.6, side = 'player') {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const scale = targetHeight / Math.max(size.y, 0.001);
  const wrapper = new THREE.Group();
  wrapper.scale.setScalar(scale);
  root.position.set(-center.x, -box.min.y, -center.z);
  wrapper.add(root);
  wrapper.updateMatrixWorld(true);

  // Monta o rig lógico usando os joints exatos do DAE.
  const map = RIG_JOINTS[side] || RIG_JOINTS.player;
  const rig = {};
  for (const [key, jointName] of Object.entries(map)) rig[key] = root.getObjectByName(jointName) || null;

  // Guarda rotação de repouso e a direção de cada osso até seu filho (no espaço do osso).
  for (const bone of Object.values(rig)) {
    if (bone) bone.userData.restQuat = bone.quaternion.clone();
  }
  const invWrapper = wrapper.matrixWorld.clone().invert();
  const posLocal = (bone) => new THREE.Vector3().setFromMatrixPosition(bone.matrixWorld).applyMatrix4(invWrapper);
  for (const [key, childKey] of Object.entries(AIM_LINKS)) {
    const bone = rig[key], child = rig[childKey];
    if (!bone || !child) continue;
    const dirLocal = posLocal(child).sub(posLocal(bone)).normalize();
    const restWorldQ = bone.getWorldQuaternion(new THREE.Quaternion());
    bone.userData.restDirBone = dirLocal.applyQuaternion(restWorldQ.invert()).normalize();
  }

  wrapper.userData.trainerRig = rig;
  wrapper.userData.normalizedTrainer = true;
  wrapper.userData.normalizedScale = scale;
  wrapper.userData.normalizedHeight = targetHeight;
  return wrapper;
}

export function cloneTrainerScene(root) {
  const clone = cloneSkinned(root);
  clone.traverse((o) => {
    if (o.isMesh) {
      const copy = (m) => { const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; return c; };
      o.material = Array.isArray(o.material) ? o.material.map(copy) : copy(o.material);
      o.castShadow = o.receiveShadow = true;
    }
  });
  return clone;
}
