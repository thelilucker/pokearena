// Movimentos dos treinadores por quadros-chave: arremesso, ordens, reações e as
// poses de espera. Cada chave só precisa citar o que muda em relação à anterior.
import { STAND, makeClip, newPose, samplePose, mixPose, applyBody } from './trainer-body.js';

export const THROW_RELEASE = 0.92; // a bola sai da mão

const THROW_KEYS = [
  { t: 0.00, fistR: 0.42, fistL: 0.3, hip: [0, -0.06, 0], yaw: -0.25, twist: 0, bend: 0.04, footL: [0.22, 0, 0.16, 0], footR: [-0.24, 0, -0.18, 0], armL: [0.30, -0.93, 0.15], foreL: [0.12, -0.80, 0.55], armR: [-0.28, -0.72, 0.62], foreR: [0.20, 0.52, 0.83] },
  { t: 0.24, hip: [0, -0.11, 0.02], yaw: -0.32, twist: -0.03, bend: 0.10, footL: [0.22, 0, 0.16, 0], footR: [-0.24, 0, -0.18, 0], armL: [0.32, -0.86, 0.35], foreL: [-0.15, 0.00, 0.95], armR: [-0.28, -0.74, 0.60], foreR: [0.32, 0.46, 0.83] },
  { t: 0.45, hip: [-0.05, -0.05, -0.16], yaw: -0.82, twist: -0.12, bend: -0.08, footL: [0.10, 0.62, 0.24, 0.25], footR: [-0.24, 0, -0.18, 0], armL: [0.38, -0.72, 0.58], foreL: [-0.55, 0.48, 0.68], armR: [-0.30, -0.76, 0.56], foreR: [0.52, 0.50, 0.70] },
  { t: 0.62, fistL: 0.08, hip: [-0.02, -0.14, -0.02], yaw: -1.05, twist: -0.22, bend: -0.16, footL: [0.20, 0.03, 0.66, -0.15], footR: [-0.24, 0, -0.20, 0], armL: [0.86, 0.12, 0.48], foreL: [0.84, 0.20, 0.50], armR: [-0.88, -0.02, -0.46], foreR: [-0.82, 0.42, -0.38] },
  { t: 0.80, hip: [0.02, -0.19, 0.20], yaw: -0.55, twist: -0.42, bend: -0.12, footL: [0.20, 0, 0.70, 0], footR: [-0.24, 0.02, -0.18, 0.15], armL: [0.66, -0.12, 0.70], foreL: [0.52, -0.25, 0.80], armR: [-0.80, 0.50, -0.30], foreR: [-0.20, 0.92, -0.40] },
  { t: 0.92, fistR: 0.1, hip: [0.04, -0.20, 0.36], yaw: 0.05, twist: 0.10, bend: 0.12, footL: [0.20, 0, 0.70, 0], footR: [-0.24, 0.05, -0.14, 0.35], armL: [0.64, -0.62, 0.05], foreL: [0.40, -0.70, 0.45], armR: [-0.40, 0.72, 0.56], foreR: [-0.08, 0.60, 0.80] },
  { t: 1.02, hip: [0.05, -0.23, 0.43], yaw: 0.36, twist: 0.30, bend: 0.42, footL: [0.20, 0, 0.70, 0], footR: [-0.23, 0.08, -0.08, 0.55], armL: [0.62, -0.52, -0.58], foreL: [0.35, -0.42, -0.84], armR: [0.14, -0.10, 0.98], foreR: [0.38, -0.48, 0.79] },
  { t: 1.17, hip: [0.06, -0.27, 0.46], yaw: 0.46, twist: 0.34, bend: 0.66, footL: [0.20, 0, 0.70, 0], footR: [-0.22, 0.10, -0.04, 0.65], armL: [0.60, -0.42, -0.68], foreL: [0.35, -0.22, -0.91], armR: [0.36, -0.78, 0.50], foreR: [0.52, -0.84, 0.10] },
  { t: 1.55, fistR: 0.35, fistL: 0.45, hip: [0.05, -0.20, 0.42], yaw: 0.32, twist: 0.20, bend: 0.40, footL: [0.20, 0, 0.70, 0], footR: [-0.22, 0.06, -0.04, 0.42], armL: [0.52, -0.76, -0.38], foreL: [0.30, -0.80, -0.50], armR: [0.12, -0.90, 0.42], foreR: [0.30, -0.80, 0.52] },
  { t: 2.05, hip: [0.02, -0.12, 0.26], yaw: -0.10, twist: 0.02, bend: 0.07, footL: [0.20, 0, 0.70, 0], footR: [-0.24, 0, -0.10, 0], armL: [0.34, -0.93, 0.05], foreL: [0.18, -0.90, 0.38], armR: [-0.34, -0.92, 0.12], foreR: [-0.12, -0.60, 0.78] },
  { t: 2.60, fistR: 0.55, fistL: 0.55, hip: [0.02, -0.12, 0.26], yaw: -0.14, twist: 0, bend: 0.04, footL: [0.20, 0, 0.70, 0], footR: [-0.24, 0, -0.10, 0], armL: [0.34, -0.93, 0.05], foreL: [0.18, -0.90, 0.38], armR: [-0.34, -0.92, 0.12], foreR: [-0.12, -0.55, 0.82] },
];

const back = (t, extra) => ({ t, ...STAND, ...extra });

const CLIPS = {
  throw: makeClip(THROW_KEYS),

  // recolhe o punho e aponta para o rival, com um passo à frente
  point: makeClip([
    back(0),
    { t: 0.15, hip: [-0.03, -0.12, -0.08], yaw: -0.62, twist: -0.22, bend: -0.03, armR: [-0.50, -0.62, -0.60], foreR: [-0.12, 0.05, 0.99], armL: [0.42, -0.40, 0.81], foreL: [0.05, -0.05, 0.99], footL: [0.23, 0.14, 0.30, 0.1], fistR: 1, fistL: 0.3 },
    { t: 0.31, hip: [0.02, -0.20, 0.27], yaw: 0.24, twist: 0.24, bend: 0.20, armR: [-0.16, 0.16, 0.97], foreR: [-0.04, 0.15, 0.99], armL: [0.62, -0.68, -0.38], foreL: [0.25, -0.40, 0.88], footL: [0.23, 0, 0.56, 0], footR: [-0.27, 0.02, -0.16, 0.25], fistR: 0.12, fistL: 0.9 },
    { t: 0.44, hip: [0.02, -0.18, 0.25], yaw: 0.18, twist: 0.18, bend: 0.15, armR: [-0.20, 0.09, 0.97], foreR: [-0.05, 0.08, 0.99] },
    { t: 0.98, hip: [0.02, -0.16, 0.24], yaw: 0.14, twist: 0.14, bend: 0.12, armR: [-0.22, 0.05, 0.97], foreR: [-0.06, 0.02, 0.99], footR: [-0.27, 0, -0.14, 0.1] },
    back(1.5),
  ]),
  // ergue o braço e corta o ar para baixo
  chop: makeClip([
    back(0),
    { t: 0.20, hip: [-0.02, -0.03, -0.06], yaw: -0.45, twist: -0.18, bend: -0.12, armR: [-0.36, 0.88, 0.05], foreR: [-0.06, 0.96, -0.26], armL: [0.55, -0.70, 0.45], foreL: [0.05, -0.10, 0.99], fistR: 0.08 },
    { t: 0.37, hip: [0.03, -0.22, 0.22], yaw: 0.34, twist: 0.26, bend: 0.34, armR: [-0.06, -0.14, 0.98], foreR: [0.10, -0.30, 0.95], armL: [0.62, -0.60, -0.50], foreL: [0.35, -0.35, 0.60], footL: [0.23, 0, 0.50, 0], footR: [-0.27, 0.03, -0.14, 0.3], fistL: 1 },
    { t: 0.52, hip: [0.02, -0.18, 0.20], yaw: 0.26, twist: 0.20, bend: 0.24, armR: [-0.10, -0.06, 0.99], foreR: [0.04, -0.16, 0.98] },
    { t: 0.95, hip: [0.02, -0.16, 0.19], yaw: 0.20, twist: 0.14, bend: 0.18, footR: [-0.27, 0, -0.13, 0.1] },
    back(1.45),
  ]),
  // braço esquerdo cruza o peito e varre para fora
  sweep: makeClip([
    back(0),
    { t: 0.17, hip: [-0.06, -0.12, 0], yaw: 0.34, twist: 0.34, bend: 0.08, lean: 0.05, armL: [-0.18, -0.20, 0.96], foreL: [-0.90, 0.12, 0.42], armR: [-0.50, -0.84, -0.20], foreR: [-0.05, -0.30, 0.95], fistL: 0.1, fistR: 1 },
    { t: 0.36, hip: [0.12, -0.18, 0.12], yaw: -0.40, twist: -0.36, bend: 0.10, lean: -0.08, armL: [0.94, 0.10, 0.33], foreL: [0.93, 0.18, 0.32], footL: [0.36, 0, 0.32, 0], footR: [-0.27, 0.02, -0.12, 0.2] },
    { t: 0.50, armL: [0.93, 0.02, 0.36], foreL: [0.94, 0.05, 0.34], yaw: -0.34, twist: -0.30 },
    { t: 0.88, hip: [0.10, -0.15, 0.10], yaw: -0.28, twist: -0.24, armL: [0.90, -0.10, 0.42], foreL: [0.90, -0.05, 0.42], footR: [-0.27, 0, -0.12, 0] },
    back(1.35),
  ]),
  // agacha e ergue as duas mãos
  raise: makeClip([
    back(0),
    { t: 0.20, hip: [0, -0.27, -0.02], yaw: 0, bend: 0.30, armL: [0.52, -0.80, 0.30], foreL: [0.05, -0.55, 0.83], armR: [-0.52, -0.80, 0.30], foreR: [-0.05, -0.55, 0.83], fistL: 1, fistR: 1, headP: 0.08 },
    { t: 0.42, hip: [0, 0.0, 0.05], bend: -0.16, armL: [0.52, 0.83, 0.20], foreL: [0.12, 0.98, 0.14], armR: [-0.52, 0.83, 0.20], foreR: [-0.12, 0.98, 0.14], fistL: 0.05, fistR: 0.05, footL: [0.25, 0.06, 0.12, 0.35], footR: [-0.27, 0.06, -0.10, 0.35], headP: -0.10 },
    { t: 0.58, hip: [0, -0.08, 0.04], bend: -0.10, armL: [0.58, 0.78, 0.24], foreL: [0.20, 0.95, 0.22], armR: [-0.58, 0.78, 0.24], foreR: [-0.20, 0.95, 0.22], footL: [0.25, 0, 0.12, 0], footR: [-0.27, 0, -0.10, 0] },
    { t: 0.95, armL: [0.62, 0.74, 0.26], foreL: [0.26, 0.92, 0.28], armR: [-0.62, 0.74, 0.26], foreR: [-0.26, 0.92, 0.28] },
    back(1.5),
  ]),
  // ordem máxima: junta as mãos no quadril, carrega e empurra tudo para a frente
  special: makeClip([
    back(0),
    { t: 0.28, hip: [-0.08, -0.26, -0.12], yaw: -0.72, twist: -0.26, bend: 0.20, armR: [-0.42, -0.80, -0.42], foreR: [0.28, -0.12, 0.95], armL: [-0.12, -0.72, 0.68], foreL: [-0.80, -0.16, 0.58], footL: [0.22, 0, 0.34, 0], fistL: 0.35, fistR: 0.35, headP: 0.05 },
    { t: 0.56, hip: [-0.10, -0.32, -0.15], yaw: -0.82, twist: -0.32, bend: 0.25 },
    { t: 0.72, hip: [0.02, -0.24, 0.40], yaw: 0.10, twist: 0.08, bend: 0.24, armR: [-0.24, 0.02, 0.97], foreR: [0.04, 0.10, 0.99], armL: [0.24, 0.02, 0.97], foreL: [-0.04, 0.10, 0.99], footL: [0.22, 0, 0.74, 0], footR: [-0.28, 0.04, -0.12, 0.4], fistL: 0, fistR: 0, headP: -0.05 },
    { t: 0.88, hip: [0.02, -0.22, 0.36], yaw: 0.05, twist: 0.04, bend: 0.18, armR: [-0.30, 0.00, 0.95], armL: [0.30, 0.00, 0.95] },
    { t: 1.45, hip: [0.02, -0.20, 0.35], bend: 0.15, footR: [-0.28, 0, -0.10, 0.1] },
    back(2.05),
  ]),
  // soco no ar com um pulinho
  cheer: makeClip([
    back(0),
    { t: 0.14, hip: [0, -0.23, 0], yaw: -0.25, bend: 0.20, armR: [-0.46, -0.76, 0.46], foreR: [-0.02, 0.45, 0.89], armL: [0.50, -0.80, 0.30], foreL: [0.05, 0.10, 0.99], fistR: 1, fistL: 1 },
    { t: 0.32, hip: [0, 0.20, 0.02], yaw: 0.10, twist: 0.12, bend: -0.12, armR: [-0.26, 0.95, 0.16], foreR: [-0.06, 0.99, 0.10], armL: [0.62, -0.62, 0.48], foreL: [0.05, 0.55, 0.83], footL: [0.24, 0.20, 0.06, 0.4], footR: [-0.26, 0.24, -0.14, 0.5], headP: -0.12 },
    { t: 0.52, hip: [0, -0.20, 0.02], bend: 0.14, armR: [-0.40, 0.70, 0.55], foreR: [-0.05, 0.94, 0.33], footL: [0.25, 0, 0.12, 0], footR: [-0.27, 0, -0.12, 0], headP: 0 },
    { t: 0.74, hip: [0, -0.08, 0.02], bend: 0.05, armR: [-0.48, -0.40, 0.78], foreR: [0.05, 0.72, 0.69], armL: [0.52, -0.80, 0.25], foreL: [0.10, -0.10, 0.99] },
    back(1.25),
  ]),
  // recua com o susto e cerra os punhos
  hurt: makeClip([
    back(0),
    { t: 0.12, hip: [0.02, -0.12, -0.22], yaw: -0.30, bend: -0.24, armL: [0.52, -0.20, 0.83], foreL: [-0.15, 0.80, 0.58], armR: [-0.60, -0.25, 0.76], foreR: [0.10, 0.78, 0.62], footR: [-0.30, 0, -0.52, 0], footL: [0.25, 0.04, 0.10, -0.25], headP: -0.10, headR: 0.10, fistL: 0.05, fistR: 0.05 },
    { t: 0.30, hip: [0, -0.18, -0.20], bend: -0.10, footL: [0.25, 0, 0.10, 0], headR: 0.05 },
    { t: 0.58, hip: [0, -0.20, -0.08], yaw: -0.12, bend: 0.30, armL: [0.48, -0.86, 0.18], foreL: [0.05, -0.40, 0.91], armR: [-0.48, -0.86, 0.18], foreR: [-0.05, -0.40, 0.91], headP: 0.10, headR: 0, fistL: 1, fistR: 1 },
    back(1.25, { fistL: 0.9, fistR: 0.9 }),
  ]),
  // guarda alta, joelhos dobrados
  hold: makeClip([
    back(0),
    { t: 0.13, hip: [0, -0.22, -0.08], yaw: -0.25, bend: 0.16, armL: [0.30, -0.30, 0.90], foreL: [-0.42, 0.82, 0.38], armR: [-0.30, -0.42, 0.86], foreR: [0.42, 0.80, 0.42], footR: [-0.30, 0, -0.34, 0], fistL: 1, fistR: 1 },
    { t: 0.26, hip: [0, -0.18, -0.05] },
    { t: 0.62, hip: [0, -0.19, -0.05] },
    back(1.1),
  ]),
  // pulos de comemoração, alternando o braço
  win: makeClip([
    back(0),
    { t: 0.22, hip: [0, -0.26, 0], yaw: 0, bend: 0.26, armL: [0.52, -0.80, 0.30], foreL: [0.05, 0.10, 0.99], armR: [-0.52, -0.80, 0.30], foreR: [-0.05, 0.10, 0.99], fistL: 1, fistR: 1 },
    { t: 0.46, hip: [0, 0.30, 0], yaw: 0.22, bend: -0.14, armL: [0.52, 0.55, 0.62], foreL: [0.10, 0.96, 0.25], armR: [-0.30, 0.94, 0.12], foreR: [-0.06, 0.99, 0.08], footL: [0.24, 0.42, -0.10, 0.7], footR: [-0.26, 0.28, -0.05, 0.6], headP: -0.15 },
    { t: 0.70, hip: [0, -0.22, 0], yaw: 0.05, bend: 0.16, armL: [0.55, 0.20, 0.80], foreL: [0.05, 0.96, 0.28], armR: [-0.50, 0.50, 0.70], foreR: [-0.05, 0.96, 0.28], footL: [0.27, 0, 0.12, 0], footR: [-0.29, 0, -0.08, 0], headP: 0 },
    { t: 0.96, hip: [0, 0.30, 0], yaw: -0.22, bend: -0.14, armR: [-0.52, 0.55, 0.62], foreR: [-0.10, 0.96, 0.25], armL: [0.30, 0.94, 0.12], foreL: [0.06, 0.99, 0.08], footR: [-0.26, 0.42, -0.10, 0.7], footL: [0.24, 0.28, -0.05, 0.6], headP: -0.15 },
    { t: 1.20, hip: [0, -0.22, 0], yaw: -0.05, bend: 0.16, armR: [-0.55, 0.20, 0.80], foreR: [-0.05, 0.96, 0.28], armL: [0.50, 0.50, 0.70], foreL: [0.05, 0.96, 0.28], footR: [-0.29, 0, -0.08, 0], footL: [0.27, 0, 0.12, 0], headP: 0 },
    { t: 1.44, hip: [0, 0.30, 0], yaw: 0.22, bend: -0.14, armL: [0.52, 0.55, 0.62], foreL: [0.10, 0.96, 0.25], armR: [-0.30, 0.94, 0.12], foreR: [-0.06, 0.99, 0.08], footL: [0.24, 0.42, -0.10, 0.7], footR: [-0.26, 0.28, -0.05, 0.6], headP: -0.15 },
  ], { loop: 0.46 }),
  // ombros caem e a cabeça baixa
  lose: makeClip([
    back(0),
    { t: 0.25, hip: [0, -0.04, -0.06], bend: -0.12, headP: -0.12, armL: [0.44, -0.85, -0.05], foreL: [0.20, -0.80, 0.50], armR: [-0.44, -0.85, -0.05], foreR: [-0.20, -0.80, 0.50], fistL: 0.2, fistR: 0.2 },
    { t: 1.05, hip: [0, -0.20, -0.02], yaw: -0.05, bend: 0.46, headP: 0.55, armL: [0.22, -0.95, 0.20], foreL: [0.05, -0.96, 0.25], armR: [-0.22, -0.95, 0.20], foreR: [-0.05, -0.96, 0.25], fistL: 0.35, fistR: 0.35 },
    { t: 1.8, hip: [0, -0.18, -0.02], bend: 0.42, headP: 0.50, headR: 0.06, fistL: 0.9, fistR: 0.9 },
  ]),
};
// uma mesma ordem não sai sempre igual
const VARIANTS = { command: ['point', 'chop'] };

// Poses de espera. O treinador passa de uma para outra a cada poucos segundos.
const still = (pose) => makeClip([{ t: 0, ...pose }]);
const WAITS = {
  ready: still({}),
  hip: still({ hip: [-0.07, -0.05, 0], yaw: -0.08, lean: 0.05, headR: -0.05, armL: [0.82, -0.56, -0.12], foreL: [-0.74, -0.56, 0.37], fistL: 0.75, footL: [0.32, 0, 0.16, 0], armR: [-0.36, -0.92, 0.08], foreR: [-0.12, -0.90, 0.42] }),
  watch: still({ hip: [0.02, -0.17, 0.05], yaw: -0.30, bend: 0.20, armL: [0.48, -0.80, 0.36], foreL: [-0.10, 0.02, 0.99], armR: [-0.52, -0.84, 0.12], foreR: [-0.05, -0.12, 0.99], fistL: 1, fistR: 1, footL: [0.27, 0, 0.26, 0], footR: [-0.32, 0, -0.22, 0] }),
  shift: still({ hip: [0.08, -0.06, 0], yaw: -0.24, lean: -0.05, headR: 0.05, footR: [-0.36, 0, 0.02, 0], armR: [-0.52, -0.84, 0.16], foreR: [-0.08, -0.62, 0.78] }),
  // ajeita a aba do boné e volta
  cap: makeClip([
    back(0),
    { t: 0.42, bend: 0.02, headP: 0.12, armR: [-0.31, 0.59, 0.75], foreR: [0.82, 0.55, 0.15], fistR: 0.35, hip: [-0.05, -0.06, 0] },
    { t: 0.70, headP: 0.20, armR: [-0.31, 0.54, 0.78], foreR: [0.82, 0.54, 0.18] },
    { t: 0.92, headP: 0.02, headR: -0.04, armR: [-0.31, 0.60, 0.74], foreR: [0.82, 0.56, 0.13] },
    { t: 1.15 },
    back(1.65),
  ]),
};
const ORDER = { player: ['ready', 'hip', 'watch', 'cap', 'shift'], rival: ['watch', 'shift', 'ready', 'hip', 'cap'] };

const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

// Toca os movimentos no modelo, sempre partindo da pose em que o corpo está.
export class TrainerBody {
  constructor(root, side, front) {
    this.root = root;
    this.side = side;
    this.front = front;
    this.now = newPose(); this.from = newPose(); this.next = newPose();
    this.waitIndex = 0;
    this.aim = 0;
    this.wait();
    this.blend = 0;
  }

  start(clip, blend) {
    mixPose(this.now, this.now, 0, this.from);
    this.clip = clip;
    this.t = 0;
    this.blend = blend;
  }

  play(name) {
    const list = VARIANTS[name], id = list ? list[(this.pick = (this.pick || 0) + 1 + (Math.random() < 0.3)) % list.length] : name;
    this.waiting = false;
    // golpes pedem resposta rápida: a antecipação já começa durante a mistura
    this.start(CLIPS[id] || CLIPS.point, 0.13);
  }

  wait() {
    const order = ORDER[this.side], id = order[this.waitIndex++ % order.length];
    this.start(WAITS[id], this.waiting ? 0.75 : 0.45);
    this.waiting = true;
    this.waitFor = id === 'cap' ? 1.7 : 3.2 + Math.random() * 3;
  }

  // arremesso da entrada, com o tempo ditado pela cena
  scrub(t) {
    this.waiting = false;
    this.clip = CLIPS.throw;
    samplePose(this.clip, t, this.now);
    return this.now;
  }

  update(dt, time, busy, aim) {
    this.t += dt;
    if (!busy && (!this.waiting || this.t > this.waitFor)) this.wait();
    samplePose(this.clip, this.t, this.next);
    mixPose(this.from, this.next, this.blend ? smooth(this.t / this.blend) : 1, this.now);
    this.aim += (Math.max(-0.7, Math.min(0.7, aim)) - this.aim) * (1 - Math.exp(-4 * dt));
    applyBody(this.root, this.now, this.front, time, this.aim);
  }
}
