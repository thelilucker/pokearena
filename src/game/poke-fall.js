// Derrota: cada Pokémon tem uma pose predefinida no chão. A pose diz para que lado ele
// cai e como ficam os membros; o contato (body-contact.js) apoia o tronco e deixa
// cabeça, cauda e membros moles. Sem quicar.
//
//   way   front de bruços · back de costas · side de lado · belly as patas cedem
//   pose  membros no chão (choreo.js) · twist torção final do corpo
import { playTrack } from './choreo.js';

const { sin, min, max, PI } = Math;
const clamp01 = (x) => min(1, max(0, x));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };

// de lado, os braços vão à frente do peito e o de cima cai até o chão
// de bruços, com os braços largados à frente; de costas, abertos; de lado, para a frente
const FACE = { A: [-2.3, 0, 0.55], F: [-0.25, 0, 0], T: [0.10, 0, 0.12], K: 0.12, H: [-0.35, 0.25, 0] };
const BACK = { A: [-0.15, 0, 1.05], F: [-0.35, 0, 0], T: [-0.35, 0, 0.30], K: 0.55, H: [-0.10, 0.30, 0] };
const SIDE = { A: [-1.45, 0, 0.05], F: [-0.25, 0, 0], T: [-0.45, 0, 0], u: 0.35, K: 0.60, H: [0.10, 0, 0.10], S: [0.12, 0, 0] };
const QSIDE = { A: [-0.55, 0, 0.05], F: [-0.30, 0, 0], T: [0.15, 0, -0.05], K: 0.25, H: [0.05, 0, 0.08] };
const SPLAY = { A: [-0.35, 0, 0.75], F: [-0.35, 0, 0.35], T: [0.10, 0, 0.75], K: 0.35, H: [0.25, 0.18, 0.10] };
const m = (a, b) => ({ ...a, ...b });

const FALLS = {
  pikachu: { way: 'front', pose: { A: [-0.9, 0.7, 0], T: [0.15, 0, 0.2], H: [-0.25, 0.3, 0] }, twist: 0.15 },
  charmander: { way: 'side', pose: SIDE },
  squirtle: { way: 'back', pose: m(BACK, { A: [-0.4, 0, 0.7], T: [-0.6, 0, 0.2] }), twist: 0.25 },
  bulbasaur: { way: 'side', pose: QSIDE },
  ursaring: { way: 'back', pose: m(BACK, { L: [-0.5, 0, 0.5] }), twist: -0.10 },
  heracross: { way: 'front', pose: m(FACE, { A: [-1.6, 0, 0.9], H: [-0.15, 0, 0] }), twist: -0.12 },
  noctowl: { way: 'front', pose: { A: [0, 0, 1.0], F: [0, 0, 0.2], T: [0.2, 0, 0.1], H: [-0.2, 0.4, 0] }, twist: 0.10 },
  croagunk: { way: 'side', pose: m(SIDE, { T: [-0.3, 0, 0.1] }) },
  marowak: { way: 'side', pose: SIDE },
  aggron: { way: 'side', pose: m(SIDE, { T: [-0.3, 0, 0] }) },
  scizor: { way: 'front', pose: m(FACE, { L: [0.9, 0, 0.2], K: 0.3 }), twist: -0.15 },
  mismagius: { way: 'front', pose: { A: [-0.4, 0, 0.8], H: [-0.2, 0.2, 0] }, twist: 0.2 },
  skarmory: { way: 'side', pose: { A: [0, 0, 0.35], T: [-0.3, 0, 0], K: 0.5, H: [0.2, 0, 0.1] } },
  magmortar: { way: 'side', pose: m(SIDE, { A: [-1.1, 0, 0.1], F: [0, 0, 0] }) },
  feraligatr: { way: 'side', pose: m(SIDE, { K: 0.4 }) },
  cacturne: { way: 'back', pose: { A: [0, 0, 0.35], T: [-0.1, 0, 0.12], K: 0.15, H: [-0.1, 0.2, 0.15] }, twist: 0.2 },
  elekid: { way: 'side', pose: { A: [-0.5, 0, 0.15], T: [-0.5, 0, 0.1], u: 0.4, K: 0.6 } },
  metagross: { way: 'belly', pose: { A: [0, 0, 0.55], F: [0, 0, 0.45], T: [0, 0, 0.55], K: 0 } },
  aurorus: { way: 'side', pose: QSIDE },
  salamence: { way: 'belly', pose: m(SPLAY, { W: -0.35, H: [0.75, 0.2, 0.2] }) },
  houndoom: { way: 'side', pose: QSIDE },
  granbull: { way: 'front', pose: m(FACE, { A: [-1.9, 0, 0.8] }), twist: 0.10 },
  umbreon: { way: 'side', pose: QSIDE },
};

// golpe final: recua, os joelhos cedem e o corpo tomba acelerando até o chão
export function fallPose(rig, time, { add, addSpine, out }) {
  // já vinha tombado (arremesso): termina de cair para o mesmo lado
  if (rig.fallen === undefined) { const rx = Math.atan2(sin(rig.outNow?.rx || 0), Math.cos(rig.outNow?.rx || 0)); rig.fallAs = rig.body === 'quadruped' || Math.abs(rx) < 0.7 ? null : rx < 0 ? { way: 'back', pose: BACK } : { way: 'front', pose: FACE }; }
  const F = rig.fallAs || FALLS[rig.id] || FALLS.charmander, h = rig.height, reel = smooth(time / 0.14) * (1 - smooth((time - 0.16) / 0.3));
  const tip = clamp01((time - 0.10) / 0.52), roll = tip * tip * (1.6 - 0.6 * tip), loose = smooth((time - 0.12) / 0.5);
  const keys = [[0, {}], [1, F.pose]];
  const jaw = playTrack(rig, keys, loose, { add, addSpine, out });
  addSpine(-0.20 * reel, 0, 0); add(rig.parts.head ?? -1, -0.30 * reel, 0, 0);
  const knee = sin(PI * clamp01(time / 0.6)); // dobra só no caminho
  if (F.way !== 'belly') for (const s of ['L', 'R']) { add(rig.parts[`thigh${s}`] ?? -1, -0.45 * knee); add(rig.parts[`shin${s}`] ?? -1, 0.75 * knee); }
  const turn = PI / 2 * roll;
  if (F.way === 'front') { out.rx += turn; out.z -= 0.35 * h * sin(turn); }
  if (F.way === 'back') { out.rx -= turn; out.z += 0.35 * h * sin(turn); }
  if (F.way === 'side') { out.rz += turn; out.x += 0.38 * h * sin(turn); }
  // de bruços ou de costas o corpo assenta um pouco virado, como quem caiu mesmo
  if (F.way !== 'side' && F.twist) out.ry += F.twist * roll;
  rig.fallWay = F.way;
  rig.fallen = F.way === 'belly' ? smooth(time / 0.55) : roll;
  // o "queixo" do Metagross leva os olhos junto: fica parado
  return rig.id === 'metagross' ? 0 : jaw + 0.2 * loose;
}
