// Contorno de tinta dos lutadores (casca invertida).
//
// Cada GLB vem com uma escala interna, um esqueleto e um jeito próprio de
// dividir a malha. Por isso a casca é inflada já no espaço da câmera, depois do
// esqueleto: o traço sai igual em todos. As normais usadas são soldadas entre
// vértices no mesmo lugar, senão a casca abre nas arestas vivas.
import * as THREE from 'three';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
const _n = new THREE.Vector3(), _m = new THREE.Matrix4();

const usable = (m) => m && !m.transparent && m.opacity >= 1;

// Prepara as geometrias de um modelo recém-carregado (uma vez por arquivo):
// cria a normal soldada e guarda em userData.shell a malha da casca.
export function prepareInk(raw) {
  raw.updateMatrixWorld(true);
  const parts = [], box = new THREE.Box3();
  raw.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes?.position) return;
    const pos = o.geometry.attributes.position, count = pos.count;
    // espaço comum às partes, para soldar também entre peças vizinhas
    const M = o.isSkinnedMesh ? o.bindMatrix : o.matrixWorld;
    const pts = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) { _a.fromBufferAttribute(pos, i).applyMatrix4(M).toArray(pts, i * 3); box.expandByPoint(_a); }
    const src = o.geometry.index, n = src ? src.count : count, index = new Uint32Array(n);
    for (let i = 0; i < n; i++) index[i] = src ? src.getX(i) : i;
    parts.push({ o, M, pts, count, index, ink: [o.material].flat().every(usable) });
  });
  const cell = Math.max(box.getSize(_a).length() * 2e-4, 1e-9);
  const welded = new Map();
  const at = (pts, i) => {
    const key = `${Math.round(pts[i * 3] / cell)},${Math.round(pts[i * 3 + 1] / cell)},${Math.round(pts[i * 3 + 2] / cell)}`;
    let w = welded.get(key);
    if (!w) welded.set(key, w = { v: new THREE.Vector3(), total: 0 });
    return w;
  };

  for (const p of parts) {
    const normal = p.o.geometry.attributes.normal, { pts, index } = p;
    p.weld = Array.from({ length: p.count }, (_, i) => at(pts, i));
    for (let f = 0; f + 2 < index.length; f += 3) {
      const i = index[f], j = index[f + 1], k = index[f + 2];
      _a.fromArray(pts, i * 3); _b.fromArray(pts, j * 3).sub(_a); _c.fromArray(pts, k * 3).sub(_a);
      _n.crossVectors(_b, _c);
      const area = _n.length();
      if (!area) continue;
      if (normal) {
        // face virada ao contrário do que a normal diz: desvira só na casca
        _a.fromBufferAttribute(normal, i).add(_b.fromBufferAttribute(normal, j)).add(_c.fromBufferAttribute(normal, k)).transformDirection(p.M);
        if (_a.dot(_n) < 0) { _n.negate(); index[f + 1] = k; index[f + 2] = j; }
      }
      if (!p.ink) continue;
      // peso pelo ângulo do canto, para a divisão em triângulos não puxar a normal
      _n.normalize();
      const tri = [i, j, k];
      for (let q = 0; q < 3; q++) {
        _a.fromArray(pts, tri[q] * 3);
        const angle = _b.fromArray(pts, tri[(q + 1) % 3] * 3).sub(_a).angleTo(_c.fromArray(pts, tri[(q + 2) % 3] * 3).sub(_a)), w = p.weld[tri[q]];
        w.v.addScaledVector(_n, angle);
        w.total += angle;
      }
    }
  }

  for (const p of parts) {
    const geo = p.o.geometry, normal = geo.attributes.normal, out = new Float32Array(p.count * 3);
    _m.copy(p.M).invert();
    for (let i = 0; i < p.count; i++) {
      const w = p.weld[i];
      // folha dupla: os dois lados se anulam, então fica a normal do próprio vértice
      if (normal && w.v.length() < w.total * 0.12) _n.fromBufferAttribute(normal, i);
      else _n.copy(w.v).transformDirection(_m);
      _n.toArray(out, i * 3);
    }
    const smooth = new THREE.BufferAttribute(out, 3);
    if (!normal) geo.setAttribute('normal', smooth); // sem ela não há cel-shading
    else if (p.ink) {
      // sombreado: solda também as quebras suaves, que apareciam como manchas de
      // polígono; as arestas vivas de verdade ficam como estão
      const lit = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        _a.fromBufferAttribute(normal, i).normalize(); _b.fromArray(out, i * 3).normalize();
        (_a.dot(_b) > 0.6 ? _b : _a).toArray(lit, i * 3);
      }
      geo.setAttribute('normal', new THREE.BufferAttribute(lit, 3));
    }
    if (!p.ink) continue;
    const shell = new THREE.BufferGeometry();
    for (const [name, attr] of Object.entries(geo.attributes)) if (/^(position|skin|aFire|aAxis|aRad)/.test(name)) shell.setAttribute(name, attr);
    shell.setAttribute('normal', smooth);
    const skip = geo.userData.noInk; // pontos que o modelo pediu para deixar sem traço
    const index = skip ? p.index.filter((_, i) => { const f = i - (i % 3); return !(skip[p.index[f]] && skip[p.index[f + 1]] && skip[p.index[f + 2]]); }) : p.index;
    shell.setIndex(new THREE.BufferAttribute(p.count > 65535 ? index : new Uint16Array(index), 1));
    geo.userData.shell = shell;
  }
}

// PX: espessura em pixels numa tela de 1080 linhas. MAX (em unidades do jogo)
// afina o traço de quem está longe, para não virar um borrão.
const PX = 4.2, MAX = 0.03;

const inkMaterial = new THREE.MeshBasicMaterial({ color: 0x14121c, side: THREE.BackSide, fog: true });
inkMaterial.userData = { isOutline: true, keep: true };
inkMaterial.customProgramCacheKey = () => 'pokearena-ink';
inkMaterial.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
    vec3 inkN = normal;
    #ifdef USE_SKINNING
      inkN = mat3( bindMatrixInverse ) * ( mat3( skinWeight.x * boneMatX + skinWeight.y * boneMatY + skinWeight.z * boneMatZ + skinWeight.w * boneMatW ) * ( mat3( bindMatrix ) * inkN ) );
    #endif
    inkN = normalize( mat3( modelViewMatrix ) * inkN );
    float ink = min( ${(PX * 2 / 1080).toFixed(6)} * -mvPosition.z / projectionMatrix[1][1], ${MAX} );
    mvPosition.xyz += inkN * ink;
    mvPosition.z -= ink * 0.6; // recua a casca: menos riscos soltos por dentro
    gl_Position = projectionMatrix * mvPosition;`);
};

// Põe a casca em cada malha de uma instância do modelo.
export function addInk(meshes) {
  for (const mesh of meshes) {
    const geometry = mesh.geometry?.userData.shell;
    if (!geometry || !mesh.parent) continue;
    const shell = mesh.clone(false);
    shell.geometry = geometry;
    shell.material = inkMaterial;
    shell.name = `${mesh.name || 'mesh'}__outline`;
    shell.castShadow = shell.receiveShadow = shell.frustumCulled = false;
    shell.userData = { isOutline: true };
    shell.raycast = () => {};
    mesh.parent.add(shell);
  }
}
