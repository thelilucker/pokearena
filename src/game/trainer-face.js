// Rosto dos treinadores: boca pelos ossos do próprio modelo (mandíbula, cantos e
// lábio) e olhos pelos desenhos que a textura já traz. Corre por cima do corpo.
import * as THREE from 'three';

// jaw: abertura; up: cantos sobem ou descem; out: boca larga ou redonda;
// skew: um canto mais alto que o outro; lip: lábio de cima, mostra os dentes
const FACES = {
  calm: {},
  hint: { up: 0.022, out: 0.006 },
  smile: { up: 0.036, out: 0.014 },
  grin: { up: 0.046, out: 0.026 },
  smirk: { up: 0.024, out: 0.012, skew: 0.022 },
  happy: { jaw: 0.17, up: 0.020, out: 0.014 },
  laugh: { jaw: 0.25, up: 0.019, out: 0.016, eyes: 'happy', shake: 0.07 },
  joy: { jaw: 0.24, up: 0.019, out: 0.016 },
  say: { jaw: 0.13, up: 0.010 },
  shout: { jaw: 0.30, up: 0.008, out: 0.004, eyes: 'hard' },
  oh: { jaw: 0.24, up: -0.004, out: -0.020, eyes: 'wide' },
  pant: { jaw: 0.14, up: -0.012, eyes: 'half' },
  grit: { jaw: 0.07, up: -0.006, out: 0.020, lip: 0.010, eyes: 'half' },
  wince: { jaw: 0.07, up: -0.006, out: 0.020, lip: 0.010, eyes: 'shut' },
  set: { up: -0.010, eyes: 'hard' },
  frown: { up: -0.026, out: -0.006, eyes: 'hard' },
  worry: { up: -0.018, eyes: 'soft' },
  sad: { up: -0.026, eyes: 'shut' },
  rueful: { up: 0.026, out: 0.010, eyes: 'soft' },
  peace: { up: 0.030, out: 0.010, eyes: 'happy' },
};

// Expressões de cada movimento: [instante, rosto]. Sem entrada, vale o humor do
// treinador (`mood` em trainer-cast.js).
const CUES = {
  throw: [[0, 'mood'], [0.55, 'grit'], [0.84, 'shout'], [1.55, 'grin']],
  toss: [[0, 'mood'], [0.80, 'happy'], [1.80, 'smile']],
  sling: [[0, 'smirk'], [0.55, 'grit'], [0.82, 'shout'], [1.50, 'smirk']],
  point: [[0, 'set'], [0.18, 'shout'], [0.80, 'set']],
  chop: [[0, 'set'], [0.16, 'shout'], [0.72, 'set']],
  jab: [[0, 'set'], [0.18, 'shout'], [0.75, 'set']],
  sweep: [[0, 'set'], [0.20, 'shout'], [0.80, 'set']],
  raise: [[0, 'set'], [0.28, 'shout'], [0.95, 'hint']],
  special: [[0, 'grit'], [0.52, 'shout'], [1.55, 'set']],
  fan: [[0, 'mood'], [0.20, 'say'], [0.75, 'mood']],
  signal: [[0, 'set'], [0.15, 'shout'], [0.60, 'set']],
  flick: [[0, 'smirk'], [0.18, 'say'], [0.60, 'smirk']],
  cheer: [[0, 'joy']], pump: [[0, 'grit'], [0.28, 'joy']], wave: [[0, 'happy']], clap: [[0, 'laugh']],
  nod: [[0, 'grin']], nodCane: [[0, 'peace']], laugh: [[0, 'smirk'], [0.22, 'laugh']],
  hurt: [[0, 'oh'], [0.45, 'grit']], flinch: [[0, 'wince'], [0.40, 'grit']], ohno: [[0, 'oh']],
  shield: [[0, 'wince'], [0.55, 'grit']], gasp: [[0, 'oh'], [0.75, 'worry']], stomp: [[0, 'frown'], [0.20, 'shout'], [0.70, 'frown']],
  hold: [[0, 'grit']], brace: [[0, 'grit']],
  win: [[0, 'joy'], [1.4, 'laugh']], capWin: [[0, 'hint'], [0.70, 'grin']], proud: [[0, 'mood'], [0.60, 'grin']], clapWin: [[0, 'joy'], [1.2, 'laugh']],
  salute: [[0, 'set'], [0.70, 'smile']], tip: [[0, 'smile'], [0.40, 'peace'], [2.05, 'smile']],
  mantle: [[0, 'smirk'], [0.62, 'shout'], [1.45, 'grin']], laughWin: [[0, 'smirk'], [0.40, 'laugh']], waveWin: [[0, 'joy']], pose: [[0, 'happy'], [0.80, 'grin']],
  lose: [[0, 'oh'], [0.60, 'sad']], scratch: [[0, 'oh'], [0.55, 'rueful']], capDown: [[0, 'worry'], [0.80, 'sad']], knees: [[0, 'oh'], [0.60, 'pant']],
  pout: [[0, 'oh'], [0.60, 'frown']], bow: [[0, 'worry'], [0.70, 'peace']], panic: [[0, 'oh'], [1.40, 'pant']], crouch: [[0, 'oh'], [0.45, 'sad']],
  shrug: [[0, 'frown'], [0.35, 'smirk']], capeDown: [[0, 'worry'], [0.45, 'sad'], [2.10, 'hint']],
  tense: [[0, 'worry']], think: [[0, 'hint']], hair: [[0, 'smirk']], stroke: [[0, 'peace'], [1.6, 'hint']],
};

const EYES = { open: 0, half: 1, shut: 2 }; // quadros da textura presentes em quase todos
const PARTS = ['jaw', 'up', 'out', 'skew', 'lip'];
const _v = new THREE.Vector3(), _q = new THREE.Quaternion();

export class TrainerFace {
  // chamado com o modelo ainda em repouso: mede os eixos da boca
  constructor(root, cast) {
    this.mood = cast.mood || 'hint';
    this.eyes = { ...EYES, ...cast.eyes };
    this.now = { jaw: 0, up: 0, out: 0, skew: 0, lip: 0 };
    this.cues = null;
    this.eye = 'open';
    this.cell = -1;
    this.next = 1 + Math.random() * 3; // próxima piscada
    this.lid = 0;
    root.updateWorldMatrix(true, true);
    const body = root.getWorldQuaternion(new THREE.Quaternion());
    const joint = (name) => {
      const bone = root.getObjectByName(name);
      if (!bone) return null;
      const turn = bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(body), k = 1 / bone.parent.getWorldScale(_v).x;
      const axis = (x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(turn);
      return { bone, p: bone.position.clone(), q: bone.quaternion.clone(), x: axis(1, 0, 0), dx: axis(k, 0, 0), dy: axis(0, k, 0) };
    };
    this.jaw = joint('LowerJaw');
    this.left = joint('LSideLip');
    this.right = joint('RSideLip');
    this.lips = ['UpperLip', 'LUpperLipA', 'RUpperLipA'].map(joint).filter(Boolean);
    this.maps = [];
    root.traverse((o) => {
      if (!o.isMesh || !/eye$/i.test(o.material.name)) return;
      o.material.map = o.material.map.clone(); // mesma imagem, quadro próprio
      this.maps.push(o.material.map);
    });
    this.show(0);
  }

  // rosto do movimento que começa; low: Pokémon quase caindo
  play(id, low = false) { this.cues = CUES[id] || [[0, low ? 'worry' : 'mood']]; }

  show(cell) {
    if (cell === this.cell) return;
    this.cell = cell;
    for (const map of this.maps) map.offset.set((cell >> 2) * 0.5, -(cell & 3) * 0.25);
  }

  // t: instante do movimento
  update(dt, time, t) {
    let name = 'mood';
    for (const [at, face] of this.cues || []) if (t >= at) name = face;
    const face = FACES[name] || FACES[this.mood], now = this.now, k = 1 - Math.exp(-15 * dt);
    for (const c of PARTS) now[c] += ((face[c] || 0) - now[c]) * k;
    const jaw = Math.max(0, now.jaw + (face.shake ? Math.sin(t * 15) * face.shake * Math.min(1, now.jaw / 0.2) : 0));

    if (this.jaw) this.jaw.bone.quaternion.copy(this.jaw.q).premultiply(_q.setFromAxisAngle(this.jaw.x, jaw));
    for (const [s, j] of [[1, this.left], [-1, this.right]]) if (j) j.bone.position.copy(j.p).addScaledVector(j.dy, now.up + s * now.skew).addScaledVector(j.dx, s * now.out);
    for (const j of this.lips) j.bone.position.copy(j.p).addScaledVector(j.dy, now.lip);

    // olhos: trocar de desenho passa por um quadro de pálpebra a meio
    const eye = face.eyes || 'open';
    if (eye !== this.eye) { this.eye = eye; this.lid = 0.05; }
    this.lid = Math.max(0, this.lid - dt);
    this.next -= dt;
    let cell = this.eyes[eye] ?? 0;
    if (this.lid > 0) cell = this.eyes.half;
    else if (cell !== this.eyes.shut && eye !== 'happy' && this.next < 0) {
      cell = this.next > -0.04 || this.next < -0.12 ? this.eyes.half : this.eyes.shut;
      if (this.next < -0.16) this.next = 2 + Math.random() * 4;
    }
    this.show(cell);
  }
}
