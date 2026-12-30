// Movimentos dos treinadores por quadros-chave. Cada chave só cita o que muda em
// relação à anterior; `home` é a postura de cada um (trainer-cast.js).
//
// Mãos que encostam no corpo usam touchL/touchR: [osso, x, y, z, cotovelo x, y, z].
// O ponto é o do pulso, medido a partir do osso; o ângulo do braço é calculado
// para o corpo de cada treinador, então a mão chega ao lugar certo em todos.

const home = (t, extra) => ({ t, home: true, ...extra });
const loop = (from, keys) => Object.assign(keys, { loop: from });
const still = (pose) => [{ t: 0, home: true, ...pose }];

// lugares de apoio das mãos
const HIP_R = ['hips', -0.43, 0.30, 0.02, -1, 0, -0.55], HIP_L = ['hips', 0.43, 0.30, 0.02, 1, 0, -0.55];
const CROSS_R = ['spine', 0.15, -0.17, 0.33, -0.8, -0.8, 0.2], CROSS_L = ['spine', -0.14, -0.07, 0.40, 0.8, -0.8, 0.2];
const FOLD_R = ['hips', -0.09, 0.16, 0.42, -1, -0.1, -0.2], FOLD_L = ['hips', 0.09, 0.12, 0.46, 1, -0.1, -0.2];
const BACK_R = ['hips', -0.10, 0.34, -0.38, -1, 0, -0.5], BACK_L = ['hips', 0.10, 0.30, -0.42, 1, 0, -0.5];
const BRIM_R = ['head', -0.40, 0.36, 0.36, -0.8, -0.7, 0.3];
const NAPE_R = ['head', -0.42, 0.16, -0.20, -1, 0.05, 0.25], NAPE_L = ['head', 0.42, 0.16, -0.20, 1, 0.05, 0.25];
const CHIN_R = ['head', -0.16, -0.27, 0.36, -0.5, -1, 0.1];
const CHEST_R = ['spine', -0.12, 0.02, 0.38, -0.9, -0.7, 0];
const BROW_R = ['head', -0.50, 0.20, 0.30, -1, -0.35, -0.1];

export const CLIPS = {
  // =================================================================== arremessos
  throw: [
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
],

  // por baixo, com o braço em pêndulo
  toss: [
    { t: 0.00, fistR: 0.42, fistL: 0.4, hip: [0, -0.05, 0], yaw: -0.10, twist: 0, bend: 0.03, footL: [0.16, 0, 0.12, 0], footR: [-0.17, 0, -0.10, 0], touchL: FOLD_L, armR: [-0.30, -0.80, 0.52], foreR: [0.18, 0.30, 0.93] },
    { t: 0.28, hip: [0, -0.07, 0.02], yaw: -0.18, bend: 0.06, headP: 0.10, armR: [-0.28, -0.78, 0.56], foreR: [0.22, 0.42, 0.88] },
    { t: 0.62, hip: [-0.03, -0.14, -0.10], yaw: -0.55, twist: -0.14, bend: 0.16, headP: 0, footL: [0.16, 0.05, 0.34, 0.1], armR: [-0.46, -0.72, -0.52], foreR: [-0.40, -0.70, -0.58] },
    { t: 0.80, hip: [0.01, -0.15, 0.12], yaw: -0.10, twist: 0, bend: 0.14, footL: [0.16, 0, 0.42, 0], armR: [-0.34, -0.90, 0.28], foreR: [-0.26, -0.80, 0.54] },
    { t: 0.92, fistR: 0.1, hip: [0.02, -0.10, 0.22], yaw: 0.14, twist: 0.08, bend: 0.02, footR: [-0.17, 0.02, -0.08, 0.2], armR: [-0.30, -0.20, 0.93], foreR: [-0.18, 0.40, 0.90] },
    { t: 1.14, hip: [0.02, -0.05, 0.27], yaw: 0.22, twist: 0.12, bend: -0.05, headP: -0.08, footR: [-0.17, 0.05, -0.04, 0.4], armR: [-0.30, 0.62, 0.72], foreR: [-0.16, 0.86, 0.48] },
    { t: 1.60, hip: [0.02, -0.05, 0.25], armR: [-0.34, 0.50, 0.79], foreR: [-0.18, 0.78, 0.60] },
    { t: 2.15, hip: [0.01, -0.07, 0.16], yaw: 0, twist: 0, bend: 0.02, headP: 0, footR: [-0.17, 0, -0.02, 0], armR: [-0.34, -0.86, 0.38], foreR: [0.02, -0.30, 0.95] },
    { t: 2.60, touchR: FOLD_R, fistR: 0.4 },
  ],
  // de lado, rodando o corpo inteiro
  sling: [
    { t: 0.00, fistR: 0.42, fistL: 0.5, hip: [0, -0.08, 0], yaw: -0.25, twist: 0, bend: 0.05, footL: [0.25, 0, 0.14, 0], footR: [-0.27, 0, -0.16, 0], touchL: HIP_L, armR: [-0.36, -0.74, 0.56], foreR: [0.10, 0.62, 0.78] },
    { t: 0.26, hip: [0, -0.09, 0], yaw: -0.30, headR: 0.05, armR: [-0.40, -0.70, 0.58], foreR: [0.06, 0.70, 0.71] },
    { t: 0.60, fistL: 0.15, hip: [-0.08, -0.24, -0.12], yaw: -0.85, twist: -0.36, bend: 0.18, lean: 0.06, headR: 0, footL: [0.28, 0.03, 0.40, 0], armL: [0.55, -0.12, 0.83], foreL: [0.25, 0.10, 0.96], armR: [-0.72, -0.40, -0.56], foreR: [-0.42, -0.10, -0.90] },
    { t: 0.79, hip: [0.02, -0.26, 0.16], yaw: -0.36, twist: -0.16, bend: 0.18, footL: [0.26, 0, 0.62, 0], armL: [0.86, -0.28, 0.42], foreL: [0.72, -0.10, 0.68], armR: [-0.95, -0.16, -0.10], foreR: [-0.88, -0.02, 0.46] },
    { t: 0.92, fistR: 0.1, hip: [0.06, -0.24, 0.34], yaw: 0.16, twist: 0.12, bend: 0.20, footR: [-0.26, 0.04, -0.12, 0.3], armL: [0.78, -0.56, -0.26], foreL: [0.60, -0.50, 0.62], armR: [-0.62, 0.06, 0.78], foreR: [-0.34, 0.14, 0.93] },
    { t: 1.10, hip: [0.08, -0.24, 0.40], yaw: 0.52, twist: 0.34, bend: 0.24, lean: -0.05, footR: [-0.24, 0.08, -0.04, 0.5], armR: [0.06, 0.04, 0.99], foreR: [0.72, 0.12, 0.68], armL: [0.62, -0.60, -0.50], foreL: [0.40, -0.70, -0.58] },
    { t: 1.50, hip: [0.07, -0.20, 0.38], yaw: 0.46, twist: 0.28, bend: 0.18, armR: [0.04, -0.12, 0.99], foreR: [0.74, -0.02, 0.67] },
    { t: 2.10, hip: [0.02, -0.12, 0.26], yaw: -0.06, twist: 0, bend: 0.05, lean: 0, footL: [0.26, 0, 0.60, 0], footR: [-0.27, 0, -0.06, 0], armR: [-0.40, -0.90, 0.16], foreR: [-0.12, -0.56, 0.82], touchL: HIP_L, fistL: 0.6, fistR: 0.6 },
    { t: 2.60, yaw: -0.12 },
  ],

  // ======================================================================= ordens
  // recolhe o punho e aponta para o rival, com um passo à frente
  point: [
    home(0),
    { t: 0.15, hip: [-0.03, -0.12, -0.08], yaw: -0.62, twist: -0.22, bend: -0.03, armR: [-0.50, -0.62, -0.60], foreR: [-0.12, 0.05, 0.99], armL: [0.42, -0.40, 0.81], foreL: [0.05, -0.05, 0.99], footL: [0.23, 0.14, 0.30, 0.1], fistR: 1, fistL: 0.3 },
    { t: 0.31, hip: [0.02, -0.20, 0.27], yaw: 0.24, twist: 0.24, bend: 0.20, armR: [-0.16, 0.16, 0.97], foreR: [-0.04, 0.15, 0.99], armL: [0.62, -0.68, -0.38], foreL: [0.25, -0.40, 0.88], footL: [0.23, 0, 0.56, 0], footR: [-0.27, 0.02, -0.16, 0.25], fistR: 0.12, fistL: 0.9 },
    { t: 0.44, hip: [0.02, -0.18, 0.25], yaw: 0.18, twist: 0.18, bend: 0.15, armR: [-0.20, 0.09, 0.97], foreR: [-0.05, 0.08, 0.99] },
    { t: 0.98, hip: [0.02, -0.16, 0.24], yaw: 0.14, twist: 0.14, bend: 0.12, armR: [-0.22, 0.05, 0.97], foreR: [-0.06, 0.02, 0.99], footR: [-0.27, 0, -0.14, 0.1] },
    home(1.5),
  ],
  // ergue o braço e corta o ar para baixo
  chop: [
    home(0),
    { t: 0.20, hip: [-0.02, -0.03, -0.06], yaw: -0.45, twist: -0.18, bend: -0.12, armR: [-0.36, 0.88, 0.05], foreR: [-0.06, 0.96, -0.26], armL: [0.55, -0.70, 0.45], foreL: [0.05, -0.10, 0.99], fistR: 0.08 },
    { t: 0.37, hip: [0.03, -0.22, 0.22], yaw: 0.34, twist: 0.26, bend: 0.34, armR: [-0.06, -0.14, 0.98], foreR: [0.10, -0.30, 0.95], armL: [0.62, -0.60, -0.50], foreL: [0.35, -0.35, 0.60], footL: [0.23, 0, 0.50, 0], footR: [-0.27, 0.03, -0.14, 0.3], fistL: 1 },
    { t: 0.52, hip: [0.02, -0.18, 0.20], yaw: 0.26, twist: 0.20, bend: 0.24, armR: [-0.10, -0.06, 0.99], foreR: [0.04, -0.16, 0.98] },
    { t: 0.95, hip: [0.02, -0.16, 0.19], yaw: 0.20, twist: 0.14, bend: 0.18, footR: [-0.27, 0, -0.13, 0.1] },
    home(1.45),
  ],
  // braço esquerdo cruza o peito e varre para fora
  sweep: [
    home(0),
    { t: 0.17, hip: [-0.06, -0.12, 0], yaw: 0.34, twist: 0.34, bend: 0.08, lean: 0.05, armL: [-0.18, -0.20, 0.96], foreL: [-0.90, 0.12, 0.42], armR: [-0.50, -0.84, -0.20], foreR: [-0.05, -0.30, 0.95], fistL: 0.1, fistR: 1 },
    { t: 0.36, hip: [0.12, -0.18, 0.12], yaw: -0.40, twist: -0.36, bend: 0.10, lean: -0.08, armL: [0.94, 0.10, 0.33], foreL: [0.93, 0.18, 0.32], footL: [0.36, 0, 0.32, 0], footR: [-0.27, 0.02, -0.12, 0.2] },
    { t: 0.50, armL: [0.93, 0.02, 0.36], foreL: [0.94, 0.05, 0.34], yaw: -0.34, twist: -0.30 },
    { t: 0.88, hip: [0.10, -0.15, 0.10], yaw: -0.28, twist: -0.24, armL: [0.90, -0.10, 0.42], foreL: [0.90, -0.05, 0.42], footR: [-0.27, 0, -0.12, 0] },
    home(1.35),
  ],
  // agacha e ergue as duas mãos
  raise: [
    home(0),
    { t: 0.20, hip: [0, -0.27, -0.02], yaw: 0, bend: 0.30, armL: [0.52, -0.80, 0.30], foreL: [0.05, -0.55, 0.83], armR: [-0.52, -0.80, 0.30], foreR: [-0.05, -0.55, 0.83], fistL: 1, fistR: 1, headP: 0.08 },
    { t: 0.42, hip: [0, 0.0, 0.05], bend: -0.16, armL: [0.52, 0.83, 0.20], foreL: [0.12, 0.98, 0.14], armR: [-0.52, 0.83, 0.20], foreR: [-0.12, 0.98, 0.14], fistL: 0.05, fistR: 0.05, footL: [0.25, 0.06, 0.12, 0.35], footR: [-0.27, 0.06, -0.10, 0.35], headP: -0.10 },
    { t: 0.58, hip: [0, -0.08, 0.04], bend: -0.10, armL: [0.58, 0.78, 0.24], foreL: [0.20, 0.95, 0.22], armR: [-0.58, 0.78, 0.24], foreR: [-0.20, 0.95, 0.22], footL: [0.25, 0, 0.12, 0], footR: [-0.27, 0, -0.10, 0] },
    { t: 0.95, armL: [0.62, 0.74, 0.26], foreL: [0.26, 0.92, 0.28], armR: [-0.62, 0.74, 0.26], foreR: [-0.26, 0.92, 0.28] },
    home(1.5),
  ],
  // ordem máxima: junta as mãos no quadril, carrega e empurra tudo para a frente
  special: [
    home(0),
    { t: 0.28, hip: [-0.08, -0.26, -0.12], yaw: -0.72, twist: -0.26, bend: 0.20, armR: [-0.42, -0.80, -0.42], foreR: [0.28, -0.12, 0.95], armL: [-0.12, -0.72, 0.68], foreL: [-0.80, -0.16, 0.58], footL: [0.22, 0, 0.34, 0], fistL: 0.35, fistR: 0.35, headP: 0.05 },
    { t: 0.56, hip: [-0.10, -0.32, -0.15], yaw: -0.82, twist: -0.32, bend: 0.25 },
    { t: 0.72, hip: [0.02, -0.24, 0.40], yaw: 0.10, twist: 0.08, bend: 0.24, armR: [-0.24, 0.02, 0.97], foreR: [0.04, 0.10, 0.99], armL: [0.24, 0.02, 0.97], foreL: [-0.04, 0.10, 0.99], footL: [0.22, 0, 0.74, 0], footR: [-0.28, 0.04, -0.12, 0.4], fistL: 0, fistR: 0, headP: -0.05 },
    { t: 0.88, hip: [0.02, -0.22, 0.36], yaw: 0.05, twist: 0.04, bend: 0.18, armR: [-0.30, 0.00, 0.95], armL: [0.30, 0.00, 0.95] },
    { t: 1.45, hip: [0.02, -0.20, 0.35], bend: 0.15, footR: [-0.28, 0, -0.10, 0.1] },
    home(2.05),
  ],
  // soco no ar com um pulinho
  cheer: [
    home(0),
    { t: 0.14, hip: [0, -0.23, 0], yaw: -0.25, bend: 0.20, armR: [-0.46, -0.76, 0.46], foreR: [-0.02, 0.45, 0.89], armL: [0.50, -0.80, 0.30], foreL: [0.05, 0.10, 0.99], fistR: 1, fistL: 1 },
    { t: 0.32, hip: [0, 0.20, 0.02], yaw: 0.10, twist: 0.12, bend: -0.12, armR: [-0.26, 0.95, 0.16], foreR: [-0.06, 0.99, 0.10], armL: [0.62, -0.62, 0.48], foreL: [0.05, 0.55, 0.83], footL: [0.24, 0.20, 0.06, 0.4], footR: [-0.26, 0.24, -0.14, 0.5], headP: -0.12 },
    { t: 0.52, hip: [0, -0.20, 0.02], bend: 0.14, armR: [-0.40, 0.70, 0.55], foreR: [-0.05, 0.94, 0.33], footL: [0.25, 0, 0.12, 0], footR: [-0.27, 0, -0.12, 0], headP: 0 },
    { t: 0.74, hip: [0, -0.08, 0.02], bend: 0.05, armR: [-0.48, -0.40, 0.78], foreR: [0.05, 0.72, 0.69], armL: [0.52, -0.80, 0.25], foreL: [0.10, -0.10, 0.99] },
    home(1.25),
  ],
  // recua com o susto e cerra os punhos
  hurt: [
    home(0),
    { t: 0.12, hip: [0.02, -0.12, -0.22], yaw: -0.30, bend: -0.24, armL: [0.52, -0.20, 0.83], foreL: [-0.15, 0.80, 0.58], armR: [-0.60, -0.25, 0.76], foreR: [0.10, 0.78, 0.62], footR: [-0.30, 0, -0.52, 0], footL: [0.25, 0.04, 0.10, -0.25], headP: -0.10, headR: 0.10, fistL: 0.05, fistR: 0.05 },
    { t: 0.30, hip: [0, -0.18, -0.20], bend: -0.10, footL: [0.25, 0, 0.10, 0], headR: 0.05 },
    { t: 0.58, hip: [0, -0.20, -0.08], yaw: -0.12, bend: 0.30, armL: [0.48, -0.86, 0.18], foreL: [0.05, -0.40, 0.91], armR: [-0.48, -0.86, 0.18], foreR: [-0.05, -0.40, 0.91], headP: 0.10, headR: 0, fistL: 1, fistR: 1 },
    home(1.25, { fistL: 0.9, fistR: 0.9 }),
  ],
  // guarda alta, joelhos dobrados
  hold: [
    home(0),
    { t: 0.13, hip: [0, -0.22, -0.08], yaw: -0.25, bend: 0.16, armL: [0.30, -0.30, 0.90], foreL: [-0.42, 0.82, 0.38], armR: [-0.30, -0.42, 0.86], foreR: [0.42, 0.80, 0.42], footR: [-0.30, 0, -0.34, 0], fistL: 1, fistR: 1 },
    { t: 0.26, hip: [0, -0.18, -0.05] },
    { t: 0.62, hip: [0, -0.19, -0.05] },
    home(1.1),
  ],
  // pulos de comemoração, alternando o braço
  win: loop(0.46, [
    home(0),
    { t: 0.22, hip: [0, -0.26, 0], yaw: 0, bend: 0.26, armL: [0.52, -0.80, 0.30], foreL: [0.05, 0.10, 0.99], armR: [-0.52, -0.80, 0.30], foreR: [-0.05, 0.10, 0.99], fistL: 1, fistR: 1 },
    { t: 0.46, hip: [0, 0.30, 0], yaw: 0.22, bend: -0.14, armL: [0.52, 0.55, 0.62], foreL: [0.10, 0.96, 0.25], armR: [-0.30, 0.94, 0.12], foreR: [-0.06, 0.99, 0.08], footL: [0.24, 0.42, -0.10, 0.7], footR: [-0.26, 0.28, -0.05, 0.6], headP: -0.15 },
    { t: 0.70, hip: [0, -0.22, 0], yaw: 0.05, bend: 0.16, armL: [0.55, 0.20, 0.80], foreL: [0.05, 0.96, 0.28], armR: [-0.50, 0.50, 0.70], foreR: [-0.05, 0.96, 0.28], footL: [0.27, 0, 0.12, 0], footR: [-0.29, 0, -0.08, 0], headP: 0 },
    { t: 0.96, hip: [0, 0.30, 0], yaw: -0.22, bend: -0.14, armR: [-0.52, 0.55, 0.62], foreR: [-0.10, 0.96, 0.25], armL: [0.30, 0.94, 0.12], foreL: [0.06, 0.99, 0.08], footR: [-0.26, 0.42, -0.10, 0.7], footL: [0.24, 0.28, -0.05, 0.6], headP: -0.15 },
    { t: 1.20, hip: [0, -0.22, 0], yaw: -0.05, bend: 0.16, armR: [-0.55, 0.20, 0.80], foreR: [-0.05, 0.96, 0.28], armL: [0.50, 0.50, 0.70], foreL: [0.05, 0.96, 0.28], footR: [-0.29, 0, -0.08, 0], footL: [0.27, 0, 0.12, 0], headP: 0 },
    { t: 1.44, hip: [0, 0.30, 0], yaw: 0.22, bend: -0.14, armL: [0.52, 0.55, 0.62], foreL: [0.10, 0.96, 0.25], armR: [-0.30, 0.94, 0.12], foreR: [-0.06, 0.99, 0.08], footL: [0.24, 0.42, -0.10, 0.7], footR: [-0.26, 0.28, -0.05, 0.6], headP: -0.15 },
  ]),
  // ombros caem e a cabeça baixa
  lose: [
    home(0),
    { t: 0.25, hip: [0, -0.04, -0.06], bend: -0.12, headP: -0.12, armL: [0.44, -0.85, -0.05], foreL: [0.20, -0.80, 0.50], armR: [-0.44, -0.85, -0.05], foreR: [-0.20, -0.80, 0.50], fistL: 0.2, fistR: 0.2 },
    { t: 1.05, hip: [0, -0.20, -0.02], yaw: -0.05, bend: 0.46, headP: 0.55, armL: [0.22, -0.95, 0.20], foreL: [0.05, -0.96, 0.25], armR: [-0.22, -0.95, 0.20], foreR: [-0.05, -0.96, 0.25], fistL: 0.35, fistR: 0.35 },
    { t: 1.8, hip: [0, -0.18, -0.02], bend: 0.42, headP: 0.50, headR: 0.06, fistL: 0.9, fistR: 0.9 },
  ],

  // mão no peito que se abre para a frente
  fan: [
    home(0),
    { t: 0.19, hip: [-0.03, -0.10, -0.05], yaw: -0.38, twist: -0.12, bend: 0.04, touchR: ['spine', 0.10, 0.10, 0.40, -1, -0.3, 0.2], fistR: 0.1, fistL: 0.3 },
    { t: 0.42, hip: [0.02, -0.11, 0.15], yaw: 0.10, twist: 0.10, bend: 0.06, armR: [-0.44, 0.10, 0.89], foreR: [-0.32, 0.16, 0.93], footL: [0.20, 0, 0.36, 0], footR: [-0.22, 0.01, -0.12, 0.15] },
    { t: 0.58, hip: [0.02, -0.10, 0.14], armR: [-0.48, 0.03, 0.88], foreR: [-0.38, 0.08, 0.92] },
    { t: 1.00, yaw: 0.06, armR: [-0.50, -0.02, 0.87], foreR: [-0.40, 0.04, 0.92], footR: [-0.22, 0, -0.12, 0] },
    home(1.5),
  ],
  // soco à frente, com o peso no golpe
  jab: [
    home(0),
    { t: 0.16, hip: [-0.03, -0.22, -0.06], yaw: -0.62, twist: -0.26, bend: 0.12, armR: [-0.52, -0.74, -0.42], foreR: [-0.05, -0.05, 0.99], armL: [0.30, -0.35, 0.89], foreL: [-0.30, 0.85, 0.43], footL: [0.24, 0.02, 0.26, 0], fistR: 1, fistL: 1 },
    { t: 0.31, hip: [0.02, -0.27, 0.28], yaw: 0.36, twist: 0.30, bend: 0.22, armR: [-0.10, 0.02, 0.99], foreR: [0.02, 0.05, 0.99], armL: [0.62, -0.68, -0.38], foreL: [0.05, 0.25, 0.97], footL: [0.24, 0, 0.58, 0], footR: [-0.27, 0.03, -0.16, 0.3] },
    { t: 0.45, hip: [0.02, -0.25, 0.26], yaw: 0.30, twist: 0.25, bend: 0.18, armR: [-0.13, -0.02, 0.99] },
    { t: 0.90, hip: [0.02, -0.22, 0.24], yaw: 0.24, twist: 0.20, footR: [-0.27, 0, -0.14, 0.1] },
    home(1.4),
  ],
  // passa a mão no cabelo e solta a ordem de lado, sem esforço
  flick: [
    home(0),
    { t: 0.26, hip: [-0.07, -0.05, 0], yaw: -0.28, lean: 0.04, headR: 0.07, headP: -0.04, touchR: BROW_R, touchL: HIP_L, fistR: 0.35, fistL: 0.7 },
    { t: 0.45, hip: [0.03, -0.08, 0.08], yaw: 0.02, twist: 0.08, lean: 0, headR: -0.03, armR: [-0.40, 0.18, 0.90], foreR: [-0.26, 0.24, 0.93], fistR: 0.15, footL: [0.26, 0, 0.26, 0] },
    { t: 0.60, armR: [-0.44, 0.08, 0.89], foreR: [-0.30, 0.12, 0.95] },
    { t: 1.00, yaw: -0.02, headR: 0.03 },
    home(1.45),
  ],
  // braço ao alto e depois à frente, como quem controla o trânsito
  signal: [
    home(0),
    { t: 0.20, hip: [0, -0.02, 0], yaw: -0.12, bend: -0.05, armR: [-0.20, 0.97, 0.10], foreR: [-0.04, 0.99, 0.08], touchL: HIP_L, fistR: 0.05, fistL: 0.7, headP: -0.05 },
    { t: 0.36, armR: [-0.18, 0.98, 0.08], foreR: [-0.02, 1, 0.06] },
    { t: 0.55, hip: [0.02, -0.11, 0.16], yaw: 0.16, twist: 0.14, bend: 0.10, headP: 0, armR: [-0.18, 0.08, 0.98], foreR: [-0.04, 0.08, 0.99], footL: [0.20, 0, 0.38, 0], footR: [-0.22, 0.01, -0.12, 0.15] },
    { t: 1.02, armR: [-0.20, 0.04, 0.98], footR: [-0.22, 0, -0.12, 0] },
    home(1.5),
  ],

  // ================================================================= comemorações
  // puxa o punho para o quadril
  pump: [
    home(0),
    { t: 0.17, hip: [0, -0.10, 0], yaw: -0.10, bend: 0.06, armR: [-0.34, -0.30, 0.89], foreR: [-0.05, 0.72, 0.69], fistR: 1, fistL: 0.9 },
    { t: 0.34, hip: [0, -0.20, 0.03], yaw: 0.12, twist: 0.10, bend: 0.16, headP: 0.05, armR: [-0.46, -0.82, -0.34], foreR: [0.05, 0.30, 0.95], armL: [0.46, -0.86, -0.20], foreL: [0, 0.05, 0.99], fistL: 1 },
    { t: 0.52, hip: [0, -0.17, 0.02], bend: 0.12 },
    { t: 0.80, hip: [0, -0.14, 0.01], yaw: 0.06, twist: 0.05, bend: 0.08, headP: 0 },
    home(1.2),
  ],
  clap: [
    home(0),
    { t: 0.20, hip: [0, -0.06, 0.02], yaw: -0.04, bend: 0.05, touchR: ['spine', -0.22, 0.04, 0.40, -0.45, -1, -0.5], touchL: ['spine', 0.22, 0.04, 0.40, 0.45, -1, -0.5], fistR: 0.05, fistL: 0.05 },
    ...[0.31, 0.53, 0.75].flatMap((t, i) => [
      { t, touchR: ['spine', -0.13, 0.05, 0.38, -0.45, -1, -0.5], touchL: ['spine', 0.13, 0.05, 0.38, 0.45, -1, -0.5], headR: i % 2 ? -0.05 : 0.05 },
      { t: t + 0.11, touchR: ['spine', -0.22, 0.04, 0.40, -0.45, -1, -0.5], touchL: ['spine', 0.22, 0.04, 0.40, 0.45, -1, -0.5] },
    ]),
    home(1.3),
  ],
  // braços cruzados e um aceno de cabeça
  nod: [
    home(0),
    { t: 0.32, hip: [0, -0.04, -0.02], yaw: -0.08, bend: -0.03, touchR: CROSS_R, touchL: CROSS_L, fistR: 0.35, fistL: 0.35 },
    { t: 0.55, headP: 0.20 },
    { t: 0.76, headP: -0.03 },
    { t: 1.05, headP: 0 },
    home(1.55),
  ],
  // aceno contido, com a mão no peito
  nodCane: [
    home(0),
    { t: 0.32, hip: [0, -0.05, 0], yaw: 0, touchR: CHEST_R, fistR: 0.2 },
    { t: 0.60, bend: 0.12, headP: 0.14 },
    { t: 0.90, bend: 0, headP: -0.03 },
    home(1.4),
  ],
  // gargalhada com as mãos na cintura
  laugh: [
    home(0),
    { t: 0.26, hip: [0, -0.06, 0], yaw: -0.04, bend: 0.06, touchR: HIP_R, touchL: HIP_L, fistR: 0.6, fistL: 0.6 },
    { t: 0.50, hip: [0, -0.03, 0.05], bend: -0.20, headP: -0.20 },
    { t: 0.70, bend: -0.13, headP: -0.12 },
    { t: 0.90, bend: -0.21, headP: -0.21 },
    { t: 1.10, bend: -0.14, headP: -0.13 },
    { t: 1.26, bend: -0.16, headP: -0.14 },
    home(1.75),
  ],
  wave: [
    home(0),
    { t: 0.24, hip: [0.04, -0.04, 0], yaw: 0, lean: -0.05, headR: 0.06, armR: [-0.55, 0.60, 0.58], foreR: [-0.42, 0.88, 0.20], fistR: 0.05 },
    { t: 0.42, foreR: [0.20, 0.95, 0.20] },
    { t: 0.60, foreR: [-0.42, 0.88, 0.20] },
    { t: 0.78, foreR: [0.20, 0.95, 0.20] },
    { t: 0.94, foreR: [-0.30, 0.92, 0.20] },
    home(1.4),
  ],

  // ===================================================================== reações
  // abre os braços com o susto
  flinch: [
    home(0),
    { t: 0.13, hip: [0.02, -0.12, -0.20], yaw: -0.08, bend: -0.16, headP: -0.06, armL: [0.82, -0.12, 0.55], foreL: [0.55, 0.72, 0.42], armR: [-0.82, -0.12, 0.55], foreR: [-0.55, 0.72, 0.42], footR: [-0.30, 0, -0.44, 0], fistL: 0, fistR: 0 },
    { t: 0.34, hip: [0.01, -0.15, -0.18], bend: -0.08, armL: [0.80, -0.28, 0.52], armR: [-0.80, -0.28, 0.52] },
    { t: 0.68, hip: [0, -0.14, -0.10], bend: 0.12, headP: 0.06, armL: [0.50, -0.84, 0.20], foreL: [0.15, -0.35, 0.92], armR: [-0.50, -0.84, 0.20], foreR: [-0.15, -0.35, 0.92], fistL: 0.5, fistR: 0.5 },
    home(1.25),
  ],
  // mãos na cabeça, sem acreditar
  ohno: [
    home(0),
    { t: 0.32, hip: [0, -0.13, -0.08], yaw: 0, bend: 0.06, headP: 0.06, touchR: NAPE_R, touchL: NAPE_L, fistR: 0.15, fistL: 0.15 },
    { t: 0.54, headY: 0.16, bend: 0.12, headP: 0.12 },
    { t: 0.76, headY: -0.16 },
    { t: 0.96, headY: 0 },
    home(1.4),
  ],
  // vira o rosto e se protege com o antebraço
  shield: [
    home(0),
    { t: 0.14, hip: [0, -0.16, -0.18], yaw: 0.34, bend: 0.06, headP: 0.14, headY: 0.16, touchR: ['head', 0.10, 0.06, 0.46, -0.8, -0.8, 0.3], armL: [0.55, -0.80, -0.22], foreL: [0.25, -0.40, 0.88], footR: [-0.30, 0, -0.46, 0], fistR: 0.9, fistL: 0.9 },
    { t: 0.46, hip: [0, -0.18, -0.16], bend: 0.10 },
    { t: 0.72, hip: [0, -0.12, -0.08], yaw: 0.05, headP: 0, headY: 0, armR: [-0.44, -0.72, 0.54], foreR: [0.12, 0.35, 0.93] },
    home(1.2),
  ],
  // leva a mão à boca
  gasp: [
    home(0),
    { t: 0.20, hip: [0, -0.07, -0.12], yaw: -0.05, bend: -0.05, headP: 0.02, touchR: ['head', -0.15, -0.19, 0.36, -0.5, -1, 0.1], touchL: ['spine', 0.10, -0.12, 0.36, 1, -0.6, 0], fistR: 0.25, fistL: 0.4 },
    { t: 0.60, hip: [0, -0.09, -0.10], bend: 0.05, headP: 0.10, headR: 0.06 },
    { t: 0.86 },
    home(1.35),
  ],
  // bate o pé, de punhos cerrados
  stomp: [
    home(0),
    { t: 0.16, hip: [-0.05, -0.05, 0], yaw: -0.04, bend: 0.10, footL: [0.22, 0.26, 0.22, 0.1], armL: [0.52, -0.82, -0.22], foreL: [0.30, -0.70, 0.64], armR: [-0.52, -0.82, -0.22], foreR: [-0.30, -0.70, 0.64], fistL: 1, fistR: 1 },
    { t: 0.28, hip: [0.02, -0.14, 0.04], bend: 0.22, footL: [0.22, 0, 0.24, 0] },
    { t: 0.46, hip: [-0.05, -0.06, 0], bend: 0.12, footL: [0.22, 0.22, 0.22, 0.1] },
    { t: 0.58, hip: [0.02, -0.14, 0.04], bend: 0.24, headP: 0.05, footL: [0.22, 0, 0.24, 0] },
    { t: 0.82, bend: 0.18 },
    home(1.25),
  ],
  // palma à frente: aguenta firme
  brace: [
    home(0),
    { t: 0.14, hip: [0, -0.19, -0.05], yaw: -0.22, bend: 0.12, armR: [-0.26, 0.08, 0.96], foreR: [-0.08, 0.36, 0.93], armL: [0.48, -0.84, -0.20], foreL: [0.10, -0.15, 0.98], footR: [-0.28, 0, -0.32, 0], fistR: 0, fistL: 1 },
    { t: 0.28, hip: [0, -0.16, -0.03] },
    { t: 0.66, hip: [0, -0.17, -0.03] },
    home(1.1),
  ],

  // ===================================================================== vitória
  // abaixa a aba, espera e ergue o punho
  capWin: loop(1.45, [
    home(0),
    { t: 0.42, hip: [-0.05, -0.06, 0], bend: 0.05, headP: 0.20, touchR: BRIM_R, fistR: 0.35, fistL: 0.9 },
    { t: 0.90, headP: 0.24 },
    { t: 1.45, hip: [0.02, -0.03, 0.03], yaw: 0.06, twist: 0.08, bend: -0.08, headP: -0.06, armR: [-0.26, 0.95, 0.18], foreR: [-0.05, 0.99, 0.10], fistR: 1 },
    { t: 2.60, armR: [-0.30, 0.93, 0.22], foreR: [-0.08, 0.98, 0.16], headP: -0.02 },
    { t: 3.75, armR: [-0.26, 0.95, 0.18], foreR: [-0.05, 0.99, 0.10], headP: -0.06 },
  ]),
  proud: loop(1.5, [
    home(0),
    { t: 0.42, hip: [0, -0.04, -0.03], yaw: -0.10, bend: -0.06, touchR: CROSS_R, touchL: CROSS_L, fistR: 0.35, fistL: 0.35 },
    { t: 0.86, headP: 0.22 },
    { t: 1.14, headP: -0.05 },
    { t: 1.50, headP: -0.04 },
    { t: 2.90, headR: 0.05, headP: 0.02 },
    { t: 4.30, headR: 0, headP: -0.04 },
  ]),
  clapWin: loop(0.40, [
    home(0),
    ...[0.40, 0.92].flatMap((t, i) => [
      { t, hip: [i ? -0.05 : 0.05, -0.05, 0.02], yaw: 0, lean: i ? 0.04 : -0.04, bend: -0.03, headP: -0.05, headR: i ? -0.06 : 0.06, touchR: ['spine', -0.24, 0.12, 0.40, -0.45, -1, -0.5], touchL: ['spine', 0.24, 0.12, 0.40, 0.45, -1, -0.5], fistR: 0.05, fistL: 0.05 },
      { t: t + 0.13, touchR: ['spine', -0.13, 0.12, 0.38, -0.45, -1, -0.5], touchL: ['spine', 0.13, 0.12, 0.38, 0.45, -1, -0.5] },
      { t: t + 0.26, touchR: ['spine', -0.24, 0.12, 0.40, -0.45, -1, -0.5], touchL: ['spine', 0.24, 0.12, 0.40, 0.45, -1, -0.5] },
      { t: t + 0.39, touchR: ['spine', -0.13, 0.12, 0.38, -0.45, -1, -0.5], touchL: ['spine', 0.13, 0.12, 0.38, 0.45, -1, -0.5] },
    ]),
    { t: 1.44, hip: [0.05, -0.05, 0.02], lean: -0.04, headR: 0.06, touchR: ['spine', -0.24, 0.12, 0.40, -0.45, -1, -0.5], touchL: ['spine', 0.24, 0.12, 0.40, 0.45, -1, -0.5] },
  ]),
  salute: [
    home(0),
    { t: 0.40, hip: [0, -0.01, 0], yaw: 0, twist: 0, bend: -0.06, headP: -0.04, touchR: BROW_R, fistR: 0, footL: [0.13, 0, 0.02, 0], footR: [-0.13, 0, 0, 0], armL: [0.20, -0.98, 0], foreL: [0.05, -0.99, 0.10], fistL: 0.4 },
  ],
  // tira o chapéu com a mão e se curva
  tip: [
    home(0),
    { t: 0.46, hip: [0, -0.04, 0], yaw: 0, headP: 0.08, touchR: BRIM_R, fistR: 0.4 },
    { t: 1.00, hip: [0, -0.10, -0.10], bend: 0.42, headP: 0.16 },
    { t: 1.45, bend: 0.44 },
    { t: 2.05, hip: [0, -0.04, 0], bend: -0.02, headP: 0 },
    { t: 2.50, touchR: CHEST_R, fistR: 0.5, headP: -0.05 },
    { t: 3.05, touchR: BACK_R, fistR: 0.6 },
  ],
  // capa: recolhe o braço sobre o peito e abre a capa num gesto largo
  mantle: [
    home(0),
    { t: 0.42, hip: [0, -0.10, -0.04], yaw: 0.10, twist: 0.38, bend: 0.12, headP: 0.12, touchR: ['spine', 0.14, 0.04, 0.38, -0.9, -0.6, 0.2], fistR: 0.8 },
    { t: 0.58, twist: 0.42, bend: 0.13 },
    { t: 0.96, hip: [0, -0.05, 0.05], yaw: -0.12, twist: -0.34, bend: -0.05, headP: -0.06, headY: 0.10, armR: [-0.94, -0.16, 0.30], foreR: [-0.93, 0.02, 0.36], fistR: 0.15 },
    { t: 1.55, twist: -0.30 },
    { t: 2.15, hip: [0, -0.04, 0], yaw: 0, twist: 0, bend: -0.03, headY: 0, headP: -0.05, touchR: HIP_R, fistR: 0.6 },
  ],
  // aceita a derrota: baixa a cabeça, punho fechado, e volta a encarar
  capeDown: [
    home(0),
    { t: 0.60, hip: [0, -0.10, -0.05], yaw: 0, bend: 0.16, headP: 0.34, armR: [-0.40, -0.90, 0.16], foreR: [-0.06, -0.84, 0.54], fistR: 1, fistL: 1 },
    { t: 1.70, bend: 0.18, headP: 0.36 },
    { t: 2.50, hip: [0, -0.06, 0], bend: 0.02, headP: 0.04, touchR: CHEST_R, fistR: 0.35, fistL: 0.5 },
  ],
  laughWin: loop(0.50, [
    home(0),
    { t: 0.26, hip: [0, -0.08, 0], yaw: 0, bend: 0.08, touchR: HIP_R, touchL: HIP_L, fistR: 0.6, fistL: 0.6 },
    { t: 0.50, hip: [0, -0.03, 0.05], bend: -0.22, headP: -0.22 },
    { t: 0.71, bend: -0.14, headP: -0.13 },
    { t: 0.92, bend: -0.23, headP: -0.23, headR: 0.04 },
    { t: 1.13, bend: -0.15, headP: -0.14, headR: 0 },
    { t: 1.34, bend: -0.22, headP: -0.22, headR: -0.04 },
    { t: 1.55, bend: -0.14, headP: -0.13 },
    { t: 1.90, bend: -0.06, headP: 0, headR: 0 },
    { t: 2.60, bend: -0.05, headP: 0.02 },
    { t: 2.95, bend: -0.22, headP: -0.22 },
  ]),
  // pulinhos acenando com os dois braços
  waveWin: loop(0.45, [
    home(0),
    { t: 0.20, hip: [0, -0.22, 0], yaw: 0, bend: 0.18, armL: [0.52, -0.80, 0.30], foreL: [0.05, 0.10, 0.99], armR: [-0.52, -0.80, 0.30], foreR: [-0.05, 0.10, 0.99] },
    { t: 0.45, hip: [0, 0.18, 0], bend: -0.10, headP: -0.12, armL: [0.55, 0.80, 0.24], foreL: [0.60, 0.78, 0.18], armR: [-0.55, 0.80, 0.24], foreR: [0.10, 0.98, 0.18], footL: [0.22, 0.24, 0.02, 0.6], footR: [-0.22, 0.18, -0.10, 0.5], fistL: 0, fistR: 0 },
    { t: 0.70, hip: [0, -0.17, 0], bend: 0.08, headP: -0.02, foreL: [-0.10, 0.98, 0.18], foreR: [-0.60, 0.78, 0.18], footL: [0.24, 0, 0.10, 0], footR: [-0.24, 0, -0.08, 0] },
    { t: 0.95, hip: [0, 0.18, 0], bend: -0.10, headP: -0.12, foreL: [0.60, 0.78, 0.18], foreR: [0.10, 0.98, 0.18], footL: [0.22, 0.18, -0.10, 0.5], footR: [-0.22, 0.24, 0.02, 0.6] },
    { t: 1.20, hip: [0, -0.17, 0], bend: 0.08, headP: -0.02, foreL: [-0.10, 0.98, 0.18], foreR: [-0.60, 0.78, 0.18], footL: [0.24, 0, 0.10, 0], footR: [-0.24, 0, -0.08, 0] },
    { t: 1.45, hip: [0, 0.18, 0], bend: -0.10, headP: -0.12, foreL: [0.60, 0.78, 0.18], foreR: [0.10, 0.98, 0.18], footL: [0.22, 0.24, 0.02, 0.6], footR: [-0.22, 0.18, -0.10, 0.5] },
  ]),
  // mão na cintura e punho erguido na altura do rosto
  pose: loop(0.95, [
    home(0),
    { t: 0.24, hip: [0, -0.12, 0], yaw: -0.30, twist: -0.10, bend: 0.08, armR: [-0.46, -0.80, 0.36], foreR: [0.10, 0.10, 0.99], fistR: 1 },
    { t: 0.60, hip: [-0.08, -0.05, 0.02], yaw: 0.16, twist: 0.10, bend: -0.04, lean: 0.05, headR: 0.07, touchL: HIP_L, armR: [-0.42, -0.22, 0.88], foreR: [-0.12, 0.92, 0.38], fistL: 0.7, footL: [0.30, 0, 0.20, 0] },
    { t: 0.95, armR: [-0.44, -0.28, 0.85], foreR: [-0.14, 0.90, 0.42] },
    { t: 2.30, headR: 0.02, headP: -0.04 },
    { t: 3.65, headR: 0.07, headP: 0 },
  ]),

  // ===================================================================== derrota
  // coça a nuca, sem graça
  scratch: loop(0.95, [
    home(0),
    { t: 0.24, hip: [0, -0.03, -0.06], bend: -0.10, headP: -0.08, armL: [0.44, -0.85, -0.05], foreL: [0.20, -0.80, 0.50], fistR: 0.2 },
    { t: 0.72, hip: [-0.05, -0.08, -0.02], yaw: 0.10, bend: 0.06, headP: 0.14, headR: -0.10, touchR: NAPE_R, fistR: 0.45, armL: [0.34, -0.94, 0.05], foreL: [0.12, -0.92, 0.36] },
    { t: 0.95, touchR: ['head', -0.42, 0.20, -0.18, -1, 0.05, 0.25] },
    { t: 1.15, touchR: ['head', -0.43, 0.12, -0.20, -1, 0.05, 0.25] },
    { t: 1.35, touchR: ['head', -0.42, 0.20, -0.18, -1, 0.05, 0.25] },
    { t: 1.55, touchR: ['head', -0.43, 0.12, -0.20, -1, 0.05, 0.25] },
    { t: 2.60, headR: -0.05, headP: 0.18 },
    { t: 3.60, touchR: ['head', -0.42, 0.20, -0.18, -1, 0.05, 0.25], headR: -0.10, headP: 0.14 },
  ]),
  // puxa a aba sobre os olhos
  capDown: [
    home(0),
    { t: 0.26, hip: [0, -0.04, -0.06], bend: -0.08, headP: -0.06, fistL: 0.3 },
    { t: 0.76, hip: [0, -0.08, -0.02], yaw: -0.05, bend: 0.12, headP: 0.24, touchR: BRIM_R, fistR: 0.4 },
    { t: 1.25, hip: [0, -0.12, -0.02], bend: 0.20, headP: 0.46, armL: [0.26, -0.96, 0.08], foreL: [0.08, -0.96, 0.24], fistL: 1 },
  ],
  // apoia as mãos nos joelhos para tomar fôlego
  knees: loop(1.10, [
    home(0),
    { t: 0.28, hip: [0, -0.05, -0.06], bend: -0.12, headP: -0.10, armL: [0.60, -0.60, 0.50], foreL: [0.40, 0.20, 0.89], armR: [-0.60, -0.60, 0.50], foreR: [-0.40, 0.20, 0.89], fistL: 0, fistR: 0 },
    { t: 1.10, hip: [0, -0.30, -0.22], yaw: 0, bend: 0.86, headP: 0.30, footL: [0.28, 0, 0.04, 0], footR: [-0.28, 0, 0, 0], touchL: ['shinL', 0.02, 0.22, 0.12, 1, 0, -0.4], touchR: ['shinR', -0.02, 0.22, 0.12, -1, 0, -0.4], fistL: 0.3, fistR: 0.3 },
    { t: 1.75, bend: 0.80, headP: 0.24 },
    { t: 2.40, bend: 0.86, headP: 0.30 },
  ]),
  // vira de lado, de braços cruzados
  pout: [
    home(0),
    { t: 0.24, hip: [0, -0.04, -0.05], bend: -0.08, armL: [0.50, -0.82, -0.10], foreL: [0.30, -0.60, 0.74], armR: [-0.50, -0.82, -0.10], foreR: [-0.30, -0.60, 0.74], fistL: 1, fistR: 1 },
    { t: 0.85, hip: [0.04, -0.06, 0], yaw: 0.62, bend: 0.04, headP: 0.02, headY: 0.55, headR: -0.06, touchR: CROSS_R, touchL: CROSS_L, fistR: 0.4, fistL: 0.4 },
    { t: 1.35, headP: 0.14 },
  ],
  // mão no peito e uma reverência
  bow: [
    home(0),
    { t: 0.24, hip: [0, -0.04, -0.04], bend: -0.05, headP: -0.04 },
    { t: 0.80, hip: [0, -0.05, -0.02], yaw: 0, bend: 0.04, headP: 0.12, touchR: CHEST_R, fistR: 0.15 },
    { t: 1.45, hip: [0, -0.07, -0.08], bend: 0.36, headP: 0.24 },
    { t: 2.10 },
    { t: 2.80, hip: [0, -0.06, -0.02], bend: 0.08, headP: 0.22, headR: 0.05 },
  ],
  // perde a pose: braços ao alto, mãos na cabeça e despenca
  panic: loop(1.90, [
    home(0),
    { t: 0.24, hip: [0, -0.02, -0.10], yaw: 0, bend: -0.18, headP: -0.14, armL: [0.62, 0.62, 0.48], foreL: [0.40, 0.90, 0.18], armR: [-0.62, 0.62, 0.48], foreR: [-0.40, 0.90, 0.18], fistL: 0, fistR: 0, footR: [-0.30, 0, -0.32, 0] },
    { t: 0.62, hip: [0, -0.16, -0.06], bend: 0.16, headP: 0.12, touchR: NAPE_R, touchL: NAPE_L, fistL: 0.2, fistR: 0.2 },
    { t: 0.86, headY: 0.18 },
    { t: 1.10, headY: -0.18 },
    { t: 1.90, hip: [0, -0.30, -0.24], headY: 0, bend: 0.86, headP: 0.30, footL: [0.28, 0, 0.04, 0], footR: [-0.28, 0, -0.06, 0], touchL: ['shinL', 0.02, 0.22, 0.12, 1, 0, -0.4], touchR: ['shinR', -0.02, 0.22, 0.12, -1, 0, -0.4] },
    { t: 2.60, bend: 0.80, headP: 0.24 },
    { t: 3.30, bend: 0.86, headP: 0.30 },
  ]),
  // agacha com as mãos na cabeça
  crouch: loop(1.05, [
    home(0),
    { t: 0.24, hip: [0, -0.03, -0.05], bend: -0.10, headP: -0.08, fistL: 0.1, fistR: 0.1 },
    { t: 0.55, hip: [0, -0.24, -0.08], bend: 0.16, headP: 0.12, touchR: NAPE_R, touchL: NAPE_L, footL: [0.20, 0, 0.06, 0], footR: [-0.20, 0, 0, 0] },
    { t: 1.05, hip: [0, -0.72, -0.16], yaw: 0, bend: 0.46, headP: 0.30, footL: [0.20, 0, 0.10, 0.35], footR: [-0.20, 0, 0.04, 0.35] },
    { t: 1.90, headR: 0.06, bend: 0.42 },
    { t: 2.75, headR: 0, bend: 0.46 },
  ]),
  // vira o rosto e dá de ombros
  shrug: [
    home(0),
    { t: 0.30, hip: [0, -0.10, -0.02], yaw: 0, bend: 0.06, headP: 0.08 },
    { t: 0.68, hip: [0.03, -0.04, 0], bend: -0.04, headP: -0.02, headR: 0.12, headY: -0.12, armL: [0.50, -0.86, 0.10], foreL: [0.78, 0.16, 0.60], armR: [-0.50, -0.86, 0.10], foreR: [-0.78, 0.16, 0.60], fistL: 0.05, fistR: 0.05 },
    { t: 1.35, headR: 0.09 },
    { t: 2.05, hip: [-0.06, -0.06, 0], yaw: 0.35, headY: 0.30, headR: -0.03, headP: 0.12, touchL: HIP_L, armR: [-0.34, -0.93, 0.05], foreR: [-0.12, -0.92, 0.36], fistL: 0.7, fistR: 0.6 },
  ],

  // ===================================================================== espera
  ready: still({}),
  hip: still({ hip: [-0.07, -0.05, 0], yaw: -0.08, lean: 0.05, headR: -0.05, touchL: HIP_L, fistL: 0.7, footL: [0.32, 0, 0.16, 0], armR: [-0.36, -0.92, 0.08], foreR: [-0.12, -0.90, 0.42] }),
  hips: still({ hip: [0.03, -0.05, 0], yaw: -0.06, lean: -0.02, touchL: HIP_L, touchR: HIP_R, fistL: 0.65, fistR: 0.65 }),
  watch: still({ hip: [0.02, -0.17, 0.05], yaw: -0.30, bend: 0.20, armL: [0.48, -0.80, 0.36], foreL: [-0.10, 0.02, 0.99], armR: [-0.52, -0.84, 0.12], foreR: [-0.05, -0.12, 0.99], fistL: 1, fistR: 1, footL: [0.27, 0, 0.26, 0], footR: [-0.32, 0, -0.22, 0] }),
  shift: still({ hip: [0.08, -0.06, 0], yaw: -0.24, lean: -0.05, headR: 0.05, footR: [-0.36, 0, 0.02, 0], armR: [-0.52, -0.84, 0.16], foreR: [-0.08, -0.62, 0.78] }),
  cross: still({ hip: [0, -0.04, -0.02], yaw: -0.14, bend: -0.03, touchR: CROSS_R, touchL: CROSS_L, fistR: 0.35, fistL: 0.35 }),
  folded: still({ hip: [0.02, -0.04, 0], yaw: -0.06, touchR: FOLD_R, touchL: FOLD_L, fistR: 0.3, fistL: 0.3, headR: 0.03 }),
  behind: still({ hip: [-0.04, -0.03, 0], yaw: -0.04, bend: -0.03, lean: 0.03, touchR: BACK_R, touchL: BACK_L, fistR: 0.4, fistL: 0.4, headR: -0.05 }),
  nape: still({ hip: [0.05, -0.04, 0], yaw: -0.10, bend: -0.05, lean: -0.03, touchR: NAPE_R, touchL: NAPE_L, fistR: 0.3, fistL: 0.3, headR: 0.04 }),
  think: still({ hip: [0.05, -0.05, 0], yaw: -0.16, bend: 0.04, touchR: CHIN_R, touchL: ['spine', -0.10, -0.24, 0.40, 1, -0.7, 0], fistR: 0.75, fistL: 0.4, headR: 0.06, headP: 0.05 }),
  backHand: still({ hip: [0.03, -0.04, 0], yaw: 0.04, bend: -0.04, touchR: BACK_R, fistR: 0.6 }),
  stroke: still({ hip: [-0.04, -0.05, 0], yaw: -0.10, touchR: CHIN_R, fistR: 0.55, headR: 0.04, headP: 0.04 }),
  // punhos fechados, torcendo por uma virada
  tense: still({ hip: [0, -0.15, 0.02], yaw: -0.14, bend: 0.20, armL: [0.40, -0.86, 0.32], foreL: [-0.10, 0.45, 0.89], armR: [-0.40, -0.86, 0.32], foreR: [0.10, 0.45, 0.89], fistL: 1, fistR: 1, footR: [-0.30, 0, -0.18, 0] }),
  // ajeita a aba do boné e volta
  cap: [
    home(0),
    { t: 0.42, bend: 0.02, headP: 0.10, touchR: BRIM_R, fistR: 0.35, hip: [-0.05, -0.06, 0] },
    { t: 0.70, headP: 0.18 },
    { t: 0.92, headP: 0.02, headR: -0.04 },
    { t: 1.15 },
    home(1.65),
  ],
  // joga o cabelo para trás
  hair: [
    home(0),
    { t: 0.45, hip: [-0.06, -0.05, 0], yaw: 0, headR: 0.08, headP: 0.03, touchR: BROW_R, fistR: 0.2 },
    { t: 0.80, headR: -0.05, headP: -0.05, headY: 0.10, touchR: NAPE_R, fistR: 0.1 },
    { t: 1.05, armR: [-0.80, -0.20, 0.20], foreR: [-0.66, 0.30, 0.50] },
    home(1.7),
  ],
  // mão sobre os olhos, procurando a luta
  look: [
    home(0),
    { t: 0.45, hip: [0.06, -0.08, 0.06], bend: 0.14, lean: -0.06, touchR: BROW_R, fistR: 0, headR: 0.05 },
    { t: 1.10, headY: 0.18 },
    { t: 1.80, headY: -0.14, lean: 0.03, hip: [-0.02, -0.08, 0.06] },
    { t: 2.20, headY: 0 },
    home(2.8),
  ],
  // bate a ponta do pé no chão
  tap: [
    home(0),
    { t: 0.40, hip: [-0.07, -0.04, -0.02], yaw: 0, touchR: CROSS_R, touchL: CROSS_L, fistR: 0.35, fistL: 0.35, footL: [0.26, 0, 0.26, 0] },
    ...[0.62, 0.98, 1.34, 1.70].flatMap((t) => [{ t, footL: [0.26, 0.01, 0.26, -0.28] }, { t: t + 0.18, footL: [0.26, 0, 0.26, 0] }]),
    { t: 2.10 },
    home(2.7),
  ],
};
