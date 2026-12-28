import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Modelos procedurais dos lutadores (geometria + toon shading + contorno)
// ---------------------------------------------------------------------------

const gradientData = new Uint8Array([90, 165, 255]);
const gradientMap = new THREE.DataTexture(gradientData, gradientData.length, 1, THREE.RedFormat);
gradientMap.minFilter = THREE.NearestFilter;
gradientMap.magFilter = THREE.NearestFilter;
gradientMap.generateMipmaps = false;
gradientMap.needsUpdate = true;

const G = {
  sphere: new THREE.SphereGeometry(1, 20, 14),
  sphereLow: new THREE.SphereGeometry(1, 12, 8),
  cone: new THREE.ConeGeometry(1, 1, 16),
  coneLow: new THREE.ConeGeometry(1, 1, 6),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 16),
  cylLow: new THREE.CylinderGeometry(1, 1, 1, 8),
  box: new THREE.BoxGeometry(1, 1, 1),
  torus: new THREE.TorusGeometry(1, 0.14, 8, 24),
  octa: new THREE.OctahedronGeometry(1, 0),
};

// Bolha de escudo translúcida (compartilhada com os modelos GLB em glbModels.js).
export function createBubbleMesh(y, radius) {
  const group = new THREE.Group();
  group.position.y = y;
  group.visible = false;
  const outerMat = new THREE.MeshBasicMaterial({ color: 0x63d8ff, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending });
  const innerMat = new THREE.MeshBasicMaterial({ color: 0xbdeeff, transparent: true, opacity: 0.16, wireframe: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const outer = new THREE.Mesh(new THREE.SphereGeometry(radius, 24, 16), outerMat);
  const inner = new THREE.Mesh(new THREE.IcosahedronGeometry(radius * 1.01, 1), innerMat);
  group.add(outer, inner);
  group.userData.outer = outer;
  group.userData.inner = inner;
  return { group, materials: [outerMat, innerMat] };
}

function makeBuilder() {
  const outlineMat = new THREE.MeshBasicMaterial({ color: 0x1c142e, side: THREE.BackSide });
  const cache = new Map();
  const materials = [outlineMat];

  function toon(color, opts = {}) {
    const key = `t:${color}:${JSON.stringify(opts)}`;
    if (cache.has(key)) return cache.get(key);
    const mat = new THREE.MeshToonMaterial({ color, gradientMap, ...opts });
    cache.set(key, mat);
    materials.push(mat);
    return mat;
  }

  function basic(color, opts = {}) {
    const key = `b:${color}:${JSON.stringify(opts)}`;
    if (cache.has(key)) return cache.get(key);
    const mat = new THREE.MeshBasicMaterial({ color, ...opts });
    cache.set(key, mat);
    materials.push(mat);
    return mat;
  }

  function add(parent, geo, mat, pos = [0, 0, 0], scale = 1, rot = [0, 0, 0], outline = true) {
    const m = new THREE.Mesh(geo, typeof mat === 'string' || typeof mat === 'number' ? toon(mat) : mat);
    m.position.set(pos[0], pos[1], pos[2]);
    if (typeof scale === 'number') m.scale.setScalar(scale);
    else m.scale.set(scale[0], scale[1], scale[2]);
    m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = true;
    parent.add(m);
    if (outline) {
      const o = new THREE.Mesh(geo, outlineMat);
      o.scale.setScalar(1.055);
      o.raycast = () => {};
      m.add(o);
    }
    return m;
  }

  const ell = (parent, mat, pos, scale, outline = true, rot = [0, 0, 0]) =>
    add(parent, G.sphere, mat, pos, scale, rot, outline);

  function addBubble(root, y, radius) {
    const { group, materials: bubbleMats } = createBubbleMesh(y, radius);
    root.add(group);
    materials.push(...bubbleMats);
    return group;
  }

  function addEyes(head, x, y, z, { sclera = false, scale = 1 } = {}) {
    for (const side of [-1, 1]) {
      if (sclera) {
        ell(head, 0xffffff, [side * x, y, z], [0.105 * scale, 0.13 * scale, 0.055 * scale]);
        ell(head, 0x2a1a12, [side * x - side * 0.012, y - 0.008, z + 0.04], [0.06 * scale, 0.085 * scale, 0.035 * scale], false);
        ell(head, 0xffffff, [side * x - side * 0.035, y + 0.035, z + 0.072], 0.024 * scale, false);
      } else {
        ell(head, 0x1a1328, [side * x, y, z], [0.075 * scale, 0.098 * scale, 0.045 * scale], false);
        ell(head, 0xffffff, [side * x + 0.026 * scale, y + 0.032 * scale, z + 0.034], 0.027 * scale, false);
      }
    }
  }

  function addEars(head, color, opts) {
    const ears = [];
    for (const side of [-1, 1]) {
      const ear = new THREE.Group();
      ear.position.set(side * opts.x, opts.y, opts.z || 0);
      ear.rotation.set(opts.rx || 0, 0, side * -opts.rz);
      add(ear, opts.geo || G.sphere, color, [0, opts.h * 0.5, 0], opts.scale);
      if (opts.tip) {
        add(ear, G.sphere, opts.tip, [0, opts.h * 0.86, 0], [opts.scale[0] * 0.82, opts.scale[1] * 0.42, opts.scale[2] * 0.9]);
      }
      ear.userData.baseRot = ear.rotation.clone();
      head.add(ear);
      ears.push(ear);
    }
    return ears;
  }

  return { toon, basic, add, ell, addBubble, addEyes, addEars, materials, outlineMat };
}

function finalize(root, rig, materials) {
  rig.base = {
    visual: rig.visual.rotation.clone(),
    head: rig.head ? rig.head.rotation.clone() : null,
    armL: rig.armL ? rig.armL.rotation.clone() : null,
    armR: rig.armR ? rig.armR.rotation.clone() : null,
    legL: rig.legL ? rig.legL.rotation.clone() : null,
    legR: rig.legR ? rig.legR.rotation.clone() : null,
    tail: rig.tail ? rig.tail.rotation.clone() : null,
    bulb: rig.bulb ? rig.bulb.rotation.clone() : null,
  };
  rig.phase = Math.random() * Math.PI * 2;
  rig.flameBase = rig.tailFlame ? rig.tailFlame.scale.clone() : null;
  root.userData.rig = rig;
  root.userData.materials = materials;
  return root;
}

function baseRig(root) {
  const visual = new THREE.Group();
  root.add(visual);
  return { root, visual, head: null, armL: null, armR: null, legL: null, legR: null, tail: null, tailFlame: null, ears: [], extra: {} };
}

// ------------------------------------------------------------------ Pikachu
function buildPikachu() {
  const b = makeBuilder();
  const root = new THREE.Group();
  const rig = baseRig(root);
  const yellow = '#ffd42a';
  const dark = '#2b2233';

  // pernas
  for (const [key, side] of [['legL', -1], ['legR', 1]]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.21, 0.37, 0);
    b.ell(pivot, yellow, [0, -0.16, 0.03], [0.17, 0.2, 0.23]);
    b.ell(pivot, '#b6801c', [0, -0.31, 0.13], [0.11, 0.045, 0.14], false);
    rig.visual.add(pivot);
    rig[key] = pivot;
  }

  // tronco
  b.ell(rig.visual, yellow, [0, 0.73, 0], [0.42, 0.5, 0.37]);
  b.ell(rig.visual, '#ffe884', [0, 0.68, 0.27], [0.27, 0.33, 0.12], false);

  // bracinhos
  for (const [key, side] of [['armL', -1], ['armR', 1]]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.37, 0.9, 0.05);
    pivot.rotation.set(-0.15, 0, side * 0.4);
    b.ell(pivot, yellow, [0, -0.16, 0], [0.1, 0.21, 0.1]);
    rig.visual.add(pivot);
    rig[key] = pivot;
  }

  // cabeça
  const head = new THREE.Group();
  head.position.set(0, 1.33, 0.03);
  rig.visual.add(head);
  rig.head = head;
  b.ell(head, yellow, [0, 0, 0], [0.47, 0.42, 0.43]);
  for (const side of [-1, 1]) {
    b.ell(head, '#ff4b3e', [side * 0.31, -0.045, 0.315], [0.115, 0.1, 0.065], false);
    b.ell(head, '#1a1328', [side * 0.19, 0.07, 0.385], [0.078, 0.1, 0.045], false);
    b.ell(head, '#ffffff', [side * 0.165, 0.105, 0.423], 0.028, false);
  }
  b.ell(head, dark, [0, 0.0, 0.428], [0.032, 0.024, 0.022], false);
  b.add(head, G.torus, dark, [0, -0.105, 0.395], [0.085, 0.085, 0.085], [0.15, 0, Math.PI + 0.45], false).scale.x = 0.085;

  rig.ears = b.addEars(head, yellow, {
    x: 0.245, y: 0.33, z: -0.03, rz: 0.24, rx: -0.12, h: 0.86,
    scale: [0.115, 0.42, 0.085], tip: dark,
  });
  rig.extra.earTips = rig.ears.map((e) => e);

  // cauda em formato de raio
  const tail = new THREE.Group();
  tail.position.set(0, 0.56, -0.32);
  tail.rotation.set(0.12, 0, 0);
  rig.visual.add(tail);
  rig.tail = tail;
  b.add(tail, G.box, '#8a5a24', [0.0, 0.0, -0.03], [0.15, 0.17, 0.1], [0, 0, -0.25]);
  b.add(tail, G.box, yellow, [0.05, 0.2, -0.06], [0.17, 0.4, 0.085], [0, 0, -0.32]);
  b.add(tail, G.box, yellow, [-0.04, 0.52, -0.08], [0.17, 0.36, 0.085], [0, 0, 0.62]);
  b.add(tail, G.box, yellow, [0.16, 0.82, -0.1], [0.21, 0.58, 0.09], [0, 0, -0.72]);

  rig.bubble = b.addBubble(root, 0.98, 1.28);
  return finalize(root, rig, b.materials);
}

// ---------------------------------------------------------------- Charmander
function buildCharmander() {
  const b = makeBuilder();
  const root = new THREE.Group();
  const rig = baseRig(root);
  const orange = '#ff822e';
  const cream = '#ffe2ad';

  for (const [key, side] of [['legL', -1], ['legR', 1]]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.24, 0.43, 0);
    b.ell(pivot, orange, [0, -0.19, 0.02], [0.2, 0.24, 0.25]);
    for (const dx of [-0.075, 0.075]) {
      b.ell(pivot, '#fff2d4', [dx, -0.36, 0.21], [0.045, 0.055, 0.075], false);
    }
    rig.visual.add(pivot);
    rig[key] = pivot;
  }

  b.ell(rig.visual, orange, [0, 0.83, 0], [0.42, 0.52, 0.37]);
  b.ell(rig.visual, cream, [0, 0.8, 0.27], [0.29, 0.39, 0.12], false);

  for (const [key, side] of [['armL', -1], ['armR', 1]]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.385, 1.0, 0.05);
    pivot.rotation.set(-0.18, 0, side * 0.42);
    b.ell(pivot, orange, [0, -0.16, 0], [0.105, 0.23, 0.1]);
    for (const dx of [-0.045, 0.045]) {
      b.add(pivot, G.coneLow, '#fff2d4', [dx, -0.37, 0.04], [0.035, 0.11, 0.035], [Math.PI, 0, 0], false);
    }
    rig.visual.add(pivot);
    rig[key] = pivot;
  }

  const head = new THREE.Group();
  head.position.set(0, 1.43, 0.04);
  rig.visual.add(head);
  rig.head = head;
  b.ell(head, orange, [0, 0, 0], [0.45, 0.42, 0.43]);
  b.ell(head, '#ff9548', [0, -0.095, 0.355], [0.265, 0.2, 0.215]);
  for (const side of [-1, 1]) {
    b.ell(head, '#1a1328', [side * 0.2, 0.08, 0.385], [0.078, 0.105, 0.046], false);
    b.ell(head, '#ffffff', [side * 0.172, 0.12, 0.423], 0.029, false);
    b.ell(head, '#5c2b12', [side * 0.065, -0.07, 0.562], [0.02, 0.016, 0.015], false);
  }
  // sobrancelhas expressivas
  for (const side of [-1, 1]) {
    b.add(head, G.box, '#b34a15', [side * 0.2, 0.2, 0.37], [0.13, 0.035, 0.04], [0.1, 0, side * -0.3], false);
  }

  const tail = new THREE.Group();
  tail.position.set(0, 0.64, -0.3);
  rig.visual.add(tail);
  rig.tail = tail;
  b.ell(tail, orange, [0, -0.04, -0.2], [0.17, 0.17, 0.36], true, [0.25, 0, 0]);
  b.ell(tail, orange, [0, 0.02, -0.53], [0.14, 0.14, 0.34], true, [-0.25, 0, 0]);
  b.ell(tail, orange, [0, 0.27, -0.72], [0.11, 0.115, 0.36], true, [-0.9, 0, 0]);

  const flame = new THREE.Group();
  flame.position.set(0, 0.55, -0.86);
  tail.add(flame);
  rig.tailFlame = flame;
  const outerMat = b.toon('#ff6a1a', { emissive: 0xff3a00, emissiveIntensity: 0.75 });
  const midMat = b.toon('#ffc23a', { emissive: 0xff8a00, emissiveIntensity: 0.8 });
  const coreMat = b.basic('#fff6c2');
  b.add(flame, G.cone, outerMat, [0, 0.28, 0], [0.23, 0.52, 0.2], [0, 0, 0.08], false);
  b.add(flame, G.cone, midMat, [0.03, 0.22, 0.05], [0.145, 0.36, 0.13], [0, 0, -0.12], false);
  b.add(flame, G.cone, coreMat, [0.015, 0.15, 0.08], [0.06, 0.2, 0.06], [0, 0, 0.05], false);
  b.ell(flame, outerMat, [-0.07, 0.06, 0.02], [0.11, 0.13, 0.1], false);
  b.ell(flame, midMat, [0.09, 0.04, 0.04], [0.075, 0.1, 0.075], false);

  rig.bubble = b.addBubble(root, 0.98, 1.3);
  return finalize(root, rig, b.materials);
}

// ------------------------------------------------------------------ Squirtle
function buildSquirtle() {
  const b = makeBuilder();
  const root = new THREE.Group();
  const rig = baseRig(root);
  const blue = '#52bdf2';
  const shell = '#9a5b2b';

  for (const [key, side] of [['legL', -1], ['legR', 1]]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.25, 0.39, 0.02);
    b.ell(pivot, blue, [0, -0.17, 0.04], [0.18, 0.21, 0.25]);
    rig.visual.add(pivot);
    rig[key] = pivot;
  }

  // corpo e plastrão
  b.ell(rig.visual, blue, [0, 0.79, 0.04], [0.4, 0.46, 0.34]);
  b.ell(rig.visual, '#ffe8b8', [0, 0.77, 0.27], [0.3, 0.37, 0.14], false);
  for (const y of [0.66, 0.82, 0.96]) {
    b.add(rig.visual, G.box, '#d9b780', [0, y, 0.4], [0.34, 0.022, 0.02], [0, 0, 0], false);
  }

  // casco
  b.ell(rig.visual, '#f2d59a', [0, 0.81, -0.1], [0.53, 0.55, 0.22]);
  b.ell(rig.visual, shell, [0, 0.82, -0.23], [0.47, 0.49, 0.31]);
  const plateMat = b.toon('#77411b');
  const plates = [
    [0, 0.82, -0.535, 0.16], [0, 1.04, -0.488, 0.1], [0, 0.6, -0.488, 0.1],
    [-0.24, 0.82, -0.455, 0.105], [0.24, 0.82, -0.455, 0.105],
  ];
  for (const [x, y, z, r] of plates) {
    b.add(rig.visual, G.cylLow, plateMat, [x, y, z], [r, 0.04, r], [Math.PI / 2, 0, 0], false);
  }

  for (const [key, side] of [['armL', -1], ['armR', 1]]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.4, 0.9, 0.06);
    pivot.rotation.set(-0.18, 0, side * 0.42);
    b.ell(pivot, blue, [0, -0.16, 0], [0.1, 0.22, 0.1]);
    rig.visual.add(pivot);
    rig[key] = pivot;
  }

  const head = new THREE.Group();
  head.position.set(0, 1.37, 0.06);
  rig.visual.add(head);
  rig.head = head;
  b.ell(head, blue, [0, 0, 0], [0.45, 0.42, 0.43]);
  b.addEyes(head, 0.195, 0.075, 0.365, { sclera: true, scale: 1.15 });
  for (const side of [-1, 1]) {
    b.ell(head, '#2c7fae', [side * 0.3, -0.08, 0.3], [0.08, 0.055, 0.05], false);
  }

  const tail = new THREE.Group();
  tail.position.set(0, 0.52, -0.42);
  rig.visual.add(tail);
  rig.tail = tail;
  b.ell(tail, blue, [0, 0.0, -0.12], [0.09, 0.09, 0.22]);
  b.add(tail, G.torus, blue, [0, 0.13, -0.32], [0.16, 0.16, 0.16], [0.3, 0.7, 0]);

  rig.bubble = b.addBubble(root, 0.98, 1.3);
  return finalize(root, rig, b.materials);
}

// ----------------------------------------------------------------- Bulbasaur
function buildBulbasaur() {
  const b = makeBuilder();
  const root = new THREE.Group();
  const rig = baseRig(root);
  const teal = '#5fcfae';
  const tealLight = '#7adfbe';

  // quatro patas: dianteiras = armL/armR, traseiras = legL/legR
  const legs = [
    ['armL', -0.4, 0.43], ['armR', 0.4, 0.43],
    ['legL', -0.42, -0.38], ['legR', 0.42, -0.38],
  ];
  for (const [key, x, z] of legs) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.47, z);
    b.ell(pivot, teal, [0, -0.23, 0.01], [0.18, 0.24, 0.2]);
    if (z > 0) {
      for (const dx of [-0.065, 0.065]) {
        b.add(pivot, G.coneLow, '#f6f0d8', [dx, -0.4, 0.17], [0.04, 0.1, 0.045], [Math.PI / 2, 0, 0], false);
      }
    }
    rig.visual.add(pivot);
    rig[key] = pivot;
  }

  // corpo
  b.ell(rig.visual, teal, [0, 0.66, -0.08], [0.57, 0.47, 0.68]);
  for (const [x, y, z, s] of [[-0.5, 0.76, 0.16, 0.13], [0.5, 0.76, 0.16, 0.13], [-0.5, 0.64, -0.25, 0.11], [0.5, 0.64, -0.25, 0.11], [-0.42, 0.84, -0.42, 0.1], [0.42, 0.84, -0.42, 0.1]]) {
    b.ell(rig.visual, '#3da98e', [x, y, z], [0.06, 0.14, 0.15], false);
  }

  // cabeça
  const head = new THREE.Group();
  head.position.set(0, 0.9, 0.62);
  rig.visual.add(head);
  rig.head = head;
  b.ell(head, teal, [0, 0, 0], [0.47, 0.41, 0.43]);
  b.ell(head, tealLight, [0, -0.1, 0.28], [0.31, 0.23, 0.25]);
  b.addEyes(head, 0.21, 0.08, 0.35, { sclera: true, scale: 1.08 });
  for (const side of [-1, 1]) {
    b.ell(head, '#1c4f46', [side * 0.075, -0.075, 0.515], [0.022, 0.017, 0.016], false);
  }
  // "orelhas" pontudas
  for (const side of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(side * 0.27, 0.28, -0.02);
    ear.rotation.set(-0.1, 0, side * -0.52);
    b.add(ear, G.coneLow, teal, [0, 0.15, 0], [0.14, 0.3, 0.11]);
    ear.userData.baseRot = ear.rotation.clone();
    head.add(ear);
    rig.ears.push(ear);
  }

  // bulbo nas costas
  const bulb = new THREE.Group();
  bulb.position.set(0, 1.0, -0.3);
  rig.visual.add(bulb);
  rig.bulb = bulb;
  b.ell(bulb, '#58c95c', [0, 0.26, 0], [0.4, 0.46, 0.42]);
  const leafColors = ['#4fbf5a', '#7ada69', '#3fae55', '#74d665'];
  for (let i = 0; i < 6; i++) {
    const leaf = new THREE.Group();
    leaf.rotation.y = (i / 6) * Math.PI * 2 + 0.25;
    const mesh = b.ell(leaf, leafColors[i % leafColors.length], [0, 0.28, 0.3], [0.2, 0.42, 0.14], true, [0.34, 0, 0]);
    mesh.castShadow = true;
    bulb.add(leaf);
  }
  b.ell(bulb, '#8fe87a', [0, 0.58, 0.03], [0.24, 0.18, 0.24]);
  b.add(bulb, G.cone, '#a8f08c', [0, 0.75, 0.03], [0.11, 0.2, 0.11]);

  // rabinho
  const tail = new THREE.Group();
  tail.position.set(0, 0.55, -0.68);
  rig.visual.add(tail);
  rig.tail = tail;
  b.ell(tail, teal, [0, -0.02, -0.1], [0.13, 0.13, 0.25]);

  rig.bubble = b.addBubble(root, 1.05, 1.42);
  return finalize(root, rig, b.materials);
}

const BUILDERS = {
  pikachu: buildPikachu,
  charmander: buildCharmander,
  squirtle: buildSquirtle,
  bulbasaur: buildBulbasaur,
};

export function createProceduralModel(charId) {
  const builder = BUILDERS[charId] || BUILDERS.pikachu;
  return builder();
}

export function disposeModel(root) {
  const mats = root?.userData?.materials;
  if (mats) mats.forEach((m) => m.dispose());
  root?.userData?.flames?.forEach((f) => f.dispose());
  // cada esqueleto tem uma textura de ossos na placa de vídeo
  root?.traverse((o) => { if (o.isSkinnedMesh) o.skeleton.dispose(); });
}

function setRot(pivot, base, dx = 0, dy = 0, dz = 0) {
  if (!pivot || !base) return;
  pivot.rotation.set(base.x + dx, base.y + dy, base.z + dz);
}

// Pose de repouso / comemoração usada no lobby e nos retratos.
export function poseModelIdle(root, time, intensity = 1) {
  const rig = root?.userData?.rig;
  if (!rig) return;
  const t = time + rig.phase;
  const s = Math.sin;
  // Modelos GLB: animação de esqueleto (quando existe) + leve respiração
  if (rig.glb) {
    rig.glb.showcase(time, intensity);
    // balanço, pulinhos e respiração do corpo (idle-life.js)
    const o = rig.boneOut;
    if (o) {
      rig.visual.position.set(o.x, o.y, o.z);
      rig.visual.rotation.set(o.rx, o.ry, o.rz);
      rig.visual.scale.set(o.sx, o.sy, o.sz);
    }
    if (rig.bubble) rig.bubble.visible = false;
    return;
  }
  const p = rig.base;
  rig.visual.position.y = s(t * 2.3) * 0.035 * intensity;
  rig.visual.rotation.set(p.visual.x, p.visual.y, p.visual.z + s(t * 1.35) * 0.022 * intensity);
  if (rig.head) setRot(rig.head, p.head, s(t * 2.3 + 0.5) * 0.035 * intensity, s(t * 0.9) * 0.08 * intensity, 0);
  setRot(rig.armL, p.armL, s(t * 2.3 + 0.6) * 0.09 * intensity, 0, s(t * 1.7) * 0.035 * intensity);
  setRot(rig.armR, p.armR, s(t * 2.3 + 1.9) * 0.09 * intensity, 0, -s(t * 1.7) * 0.035 * intensity);
  setRot(rig.legL, p.legL, 0, 0, 0);
  setRot(rig.legR, p.legR, 0, 0, 0);
  if (rig.tail) setRot(rig.tail, p.tail, s(t * 1.8) * 0.04, s(t * 3.1) * 0.2 * intensity, p.tail.z);
  if (rig.bulb) setRot(rig.bulb, p.bulb, s(t * 2.0) * 0.03, s(t * 1.1) * 0.05, 0);
  rig.ears.forEach((ear, i) => {
    const base = ear.userData.baseRot;
    ear.rotation.set(base.x, base.y, base.z + s(t * 2.7 + i * 1.3) * 0.035 * intensity);
  });
  if (rig.tailFlame && rig.flameBase) {
    const f = 1 + s(t * 13) * 0.1 + s(t * 7.3) * 0.06;
    rig.tailFlame.scale.set(rig.flameBase.x * (1 + s(t * 9) * 0.07), rig.flameBase.y * f, rig.flameBase.z);
  }
  if (rig.bubble) rig.bubble.visible = false;
}
