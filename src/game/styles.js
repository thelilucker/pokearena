// Jeito de cada lutador: como ele se planta na luta, o peso e o ritmo.
//
// arms   direção do braço e do antebraço em repouso (lado esquerdo; o direito
//        espelha): [para fora, para cima, para a frente]. null = pose do arquivo.
// guard  rotação somada em luta: { aL, fL, aR, fR } = braço/antebraço [x, y, z]
//        (x negativo leva para a frente, z abre para fora nos dois lados)
// width  afastamento dos pés · stagger pé esquerdo à frente (fração da altura)
// crouch corpo mais baixo · lean inclinação · tempo ritmo · bounce respiração
// sway   balanço lateral · head cabeça · reach quanto os golpes esticam o braço
// attack família de golpes do combo (attacks.js)
// squat  quanto o corpo abaixa no galope
// soft   quanto orelhas, pétalas e gavinhas balançam
// stride, lift, cadence  ajustes da passada (1 = padrão da marcha)
const BASE = {
  arms: { up: [0.40, -1, 0.04], fore: [0.24, -1, 0.34] },
  guard: { aL: [-0.52, 0, 0.14], fL: [-0.95, 0, 0], aR: [-0.30, 0, 0.20], fR: [-1.30, 0, 0] },
  width: 1.08, stagger: 0.055, crouch: 0.03, lean: 0.05, tempo: 4.4, bounce: 1, sway: 1, head: 0, reach: 1,
  stride: 1, lift: 1, cadence: 1, armSwing: 1,
};

const STYLES = {
  // leve e elétrico: na ponta dos pés, inclinado para a frente
  pikachu: { attack: 'jab', arms: null, guard: { aL: [0.10, 0, -0.10], fL: [-0.10, 0, 0], aR: [0.22, 0, -0.05], fR: [-0.2, 0, 0] }, tempo: 6.2, bounce: 1.5, lean: 0.12, head: -0.08, crouch: 0.02 },
  charmander: { attack: 'claw', arms: { up: [0.62, -1, 0.15], fore: [0.42, -0.8, 0.75] }, guard: { aL: [-0.45, 0, 0.16], fL: [-0.45, 0, 0], aR: [-0.10, 0, 0.22], fR: [-0.65, 0, 0] }, tempo: 5.0, bounce: 1.2, stride: 0.82, lift: 0.8 },
  squirtle: { attack: 'jab', arms: null, guard: { aL: [-0.25, 0, 0.05], fL: [-0.35, 0, 0], aR: [0.05, 0, 0.05], fR: [-0.55, 0, 0] }, tempo: 4.8, bounce: 1.1, stagger: 0.07, stride: 0.82, lift: 0.8 },
  // urso: largo, braços abertos com as garras para a frente, balança devagar
  ursaring: { attack: 'claw', arms: { up: [0.62, -1, 0.05], fore: [0.38, -1, 0.42] }, guard: { aL: [-0.55, 0, 0.38], fL: [-0.70, 0, 0], aR: [-0.30, 0, 0.42], fR: [-0.95, 0, 0] }, tempo: 2.7, bounce: 0.5, sway: 1.9, lean: 0.13, width: 1.15, head: -0.08, crouch: 0.05, armSwing: 1.1, stride: 0.72, lift: 0.6 },
  // sapo malandro: corcunda, braços soltos, uma mão pronta para o golpe
  croagunk: { attack: 'jab', arms: { up: [0.50, -1, 0.10], fore: [0.30, -1, 0.45] }, guard: { aL: [-0.70, 0, 0.10], fL: [-0.85, 0, 0], aR: [0.25, 0, 0.16], fR: [-0.95, 0, 0] }, tempo: 3.4, bounce: 0.7, sway: 1.5, lean: 0.20, head: -0.20, crouch: 0.07, width: 1.12, stagger: 0.09 },
  elekid: { attack: 'jab', arms: { up: [1, -0.62, 0.05], fore: [1, -0.55, 0.30] }, guard: { aL: [0, -0.35, 0.18], fL: [0, -0.35, 0.10], aR: [0, 0.20, 0.30], fR: [0, 0.35, 0.25] }, tempo: 5.6, bounce: 1.4, sway: 1.2, width: 1.0, stagger: 0.02, crouch: 0.01 },
  // canhões baixos e abertos; sobem só para atirar
  magmortar: { attack: 'cannon', arms: { up: [0.55, -0.80, 0.42], fore: [0.42, -0.62, 1.0] }, guard: { aL: [-0.62, -0.12, 0.10], fL: [-0.40, 0, 0], aR: [-0.10, 0.12, 0.20], fR: [-0.30, 0, 0] }, tempo: 2.6, bounce: 0.4, sway: 1.7, lean: 0.08, width: 1.05, crouch: 0.04, reach: 0.7, foreGain: 0.25 },
  scizor: { attack: 'pincer', arms: { up: [0.62, -1, -0.05], fore: [0.38, -0.85, 0.80] }, guard: { aL: [-0.40, 0, 0.12], fL: [-0.28, 0, 0], aR: [0.40, 0, 0.32], fR: [-0.45, 0, 0] }, tempo: 3.8, bounce: 0.6, lean: 0.16, head: -0.10, stagger: 0.11, crouch: 0.07 },
  heracross: { soft: 0.5, attack: 'horn', arms: { up: [0.66, -1, 0.06], fore: [0.42, -1, 0.55] }, guard: { aL: [-0.50, 0, 0.22], fL: [-0.75, 0, 0], aR: [-0.20, 0, 0.28], fR: [-1.05, 0, 0] }, tempo: 3.9, bounce: 0.9, lean: 0.10, crouch: 0.03, width: 1.1 },
  marowak: { attack: 'club', arms: { up: [0.52, -1, 0.06], fore: [0.36, -0.9, 0.60] }, guard: { aL: [-0.55, 0, 0.18], fL: [-0.60, 0, 0], aR: [0.30, 0, 0.30], fR: [-0.80, 0, 0] }, tempo: 3.8, bounce: 0.8, lean: 0.12, stagger: 0.09, crouch: 0.04 },
  aggron: { soft: 0.2, attack: 'claw', arms: { up: [0.60, -1, 0.10], fore: [0.24, -1, 0.42] }, guard: { aL: [-0.45, 0, 0.22], fL: [-0.60, 0, 0], aR: [-0.20, 0, 0.28], fR: [-0.80, 0, 0] }, tempo: 2.3, bounce: 0.35, sway: 1.8, lean: 0.10, head: -0.06, crouch: 0.05, width: 1.06 },
  // jacaré: braços largos à frente, tronco baixo e passada de quem pesa
  feraligatr: { attack: 'claw', arms: { up: [0.80, -1, 0.25], fore: [0.42, -0.8, 0.75] }, guard: { aL: [-0.22, 0, 0.16], fL: [-0.12, 0, 0], aR: [0.12, 0, 0.22], fR: [-0.28, 0, 0] }, tempo: 2.8, bounce: 0.5, sway: 1.5, lean: 0.10, head: -0.06, crouch: 0.015, width: 0.96, armSwing: 0.8 },
  // espantalho: braços abertos em L, oscila como planta ao vento
  cacturne: { soft: 0.28, attack: 'whip', arms: { up: [1, -0.62, 0.05], fore: [0.72, -0.90, 0.30] }, guard: { aL: [-0.25, -0.20, 0.42], fL: [-0.70, 0, 0.55], aR: [0.05, 0.20, 0.30], fR: [-0.30, 0, -0.10] }, tempo: 2.4, bounce: 0.3, sway: 2.6, lean: 0.06, head: 0.05, width: 1.0, crouch: 0.02, armSwing: 0.8, pad: 1.1 },
  granbull: { attack: 'brawler', arms: { up: [0.95, -1, 0.10], fore: [0.30, -1, 0.55] }, guard: { aL: [-0.60, 0, 0.18], fL: [-0.70, 0, 0], aR: [-0.30, 0, 0.24], fR: [-1.00, 0, 0] }, tempo: 3.2, bounce: 0.7, sway: 1.3, lean: 0.12, head: -0.10, crouch: 0.03, width: 1.12, pad: 1.0 },
  noctowl: { soft: 0.25, attack: 'wing', arms: null, wings: true, guard: { aL: [0.05, 0, 0.62], fL: [0.10, 0, 0], aR: [0.05, 0, 0.62], fR: [0.10, 0, 0] }, tempo: 2.6, bounce: 0.35, sway: 1.1, lean: 0.06, reach: 0.7, stagger: 0.02, crouch: 0.02 },
  skarmory: { attack: 'wing', arms: null, wings: true, guard: { aL: [0, 0, -0.10], fL: [0.05, 0, -0.10], aR: [0, 0, -0.10], fR: [0.05, 0, -0.10] }, tempo: 3.0, bounce: 0.5, sway: 1.0, lean: 0.05, reach: 0.7, stagger: 0.05, crouch: 0.03 },
  mismagius: { attack: 'whip', arms: null, wings: true, guard: { aL: [-0.10, 0, 0.12], fL: [-0.10, 0, 0], aR: [0, 0, 0.12], fR: [-0.10, 0, 0] }, tempo: 2.2, bounce: 0.3, sway: 1.6, lean: 0.02, reach: 0.7 },
  bulbasaur: { squat: -0.4, arms: null, attack: 'beast', tempo: 3.4, bounce: 0.7, crouch: 0.03, stagger: 0.03 },
  // quadrúpedes: contam só ritmo, base e passada
  aurorus: { soft: 0.25, attack: 'stomp', arms: null, tempo: 2.0, bounce: 0.3, crouch: 0.02, width: 1.05, stagger: 0.02 },
  umbreon: { attack: 'beast', arms: null, tempo: 3.6, bounce: 0.8, crouch: 0.012, stagger: 0.04 },
  houndoom: { tail: [-0.50, 0.12, 0.42, 0.50], soft: 0.4, attack: 'beast', arms: null, tempo: 3.4, bounce: 0.8, crouch: 0.012, stagger: 0.05 },
  salamence: { attack: 'beast', arms: null, tempo: 2.2, bounce: 0.4, crouch: 0.02, stagger: 0.03 },
  metagross: { attack: 'stomp', arms: null, tempo: 1.9, bounce: 0.35, crouch: 0.02, width: 1.0, stagger: 0 },
};

export function styleOf(id) {
  const s = STYLES[id] || {};
  return { ...BASE, ...s, guard: { ...BASE.guard, ...(s.guard || {}) } };
}
