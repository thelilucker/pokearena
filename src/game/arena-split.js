// Divide as malhas enormes do cenário em fatias ao redor do centro. Cada fatia
// tem a sua esfera de recorte, então o que fica atrás da câmera não é enviado
// para desenho. Os vértices continuam compartilhados: só o índice é repartido.
import * as THREE from 'three';

const SLICES = 8, HEAVY = 24000;
const _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _box = new THREE.Box3();

const sliceOf = (x, z) => Math.min(SLICES - 1, Math.floor((Math.atan2(z, x) / (Math.PI * 2) + 0.5) * SLICES));

// cópia rasa: mesmos atributos, índice próprio
function share(src) {
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(src.attributes)) g.setAttribute(name, a);
  return g;
}

function adopt(mesh, piece) {
  piece.name = mesh.name;
  piece.castShadow = mesh.castShadow; piece.receiveShadow = mesh.receiveShadow;
  piece.renderOrder = mesh.renderOrder;
  piece.customDepthMaterial = mesh.customDepthMaterial;
  piece.userData = { ...mesh.userData };
  mesh.add(piece);
}

function splitMesh(mesh) {
  const src = mesh.geometry, pos = src.attributes.position, ix = src.index, n = ix ? ix.count : pos.count;
  const lists = Array.from({ length: SLICES }, () => []), boxes = lists.map(() => new THREE.Box3());
  const at = (k) => (ix ? ix.getX(k) : k);
  for (let i = 0; i < n; i += 3) {
    const t = [at(i), at(i + 1), at(i + 2)];
    let x = 0, z = 0;
    for (const k of t) { _v.fromBufferAttribute(pos, k).applyMatrix4(mesh.matrixWorld); x += _v.x; z += _v.z; }
    const s = sliceOf(x, z);
    lists[s].push(...t);
    for (const k of t) boxes[s].expandByPoint(_v.fromBufferAttribute(pos, k));
  }
  let first = true;
  lists.forEach((list, s) => {
    if (!list.length) return;
    const g = share(src);
    g.setIndex(new THREE.BufferAttribute(pos.count > 65535 ? new Uint32Array(list) : new Uint16Array(list), 1));
    g.boundingBox = boxes[s];
    g.boundingSphere = boxes[s].getBoundingSphere(new THREE.Sphere());
    if (first) { mesh.geometry = g; first = false; } else adopt(mesh, new THREE.Mesh(g, mesh.material));
  });
}

function splitInstanced(mesh) {
  const src = mesh.geometry, lists = Array.from({ length: SLICES }, () => []);
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, _m); _v.setFromMatrixPosition(_m).applyMatrix4(mesh.matrixWorld);
    lists[sliceOf(_v.x, _v.z)].push(i);
  }
  src.computeBoundingSphere();
  const pick = (a, list) => {
    const out = new a.array.constructor(list.length * a.itemSize);
    list.forEach((i, k) => { for (let c = 0; c < a.itemSize; c++) out[k * a.itemSize + c] = a.array[i * a.itemSize + c]; });
    return new THREE.InstancedBufferAttribute(out, a.itemSize, a.normalized, a.meshPerAttribute);
  };
  const pieces = lists.filter((l) => l.length).map((list) => {
    const g = new src.constructor();
    if (src.index) g.setIndex(src.index);
    for (const [name, a] of Object.entries(src.attributes)) g.setAttribute(name, a.isInstancedBufferAttribute ? pick(a, list) : a);
    g.boundingSphere = src.boundingSphere;
    const piece = new THREE.InstancedMesh(g, mesh.material, list.length);
    piece.instanceMatrix = pick(mesh.instanceMatrix, list);
    if (mesh.instanceColor) piece.instanceColor = pick(mesh.instanceColor, list);
    piece.computeBoundingSphere();
    piece.boundingSphere.radius += 1.5; // vento e pulos da torcida acontecem no shader
    return piece;
  });
  mesh.count = 0; // o original vira só o suporte das fatias
  for (const piece of pieces) adopt(mesh, piece);
}

export function splitArena(group) {
  group.updateMatrixWorld(true);
  const list = [];
  group.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || Array.isArray(o.material) || o.userData.whole || o.geometry.morphAttributes?.position) return;
    const g = o.geometry, tris = (g.index ? g.index.count : g.attributes.position.count) / 3;
    if (g.drawRange.count !== Infinity || g.groups.length) return;
    if (o.isInstancedMesh) { if (o.count > 300 && tris * o.count > HEAVY * 2 && o.instanceMatrix.usage === THREE.StaticDrawUsage) list.push([splitInstanced, o]); return; }
    if (tris > HEAVY) list.push([splitMesh, o]);
  });
  for (const [split, mesh] of list) {
    // compacto demais para valer a pena
    _box.setFromObject(mesh);
    if (_box.getSize(_v).length() > 60) split(mesh);
  }
}
