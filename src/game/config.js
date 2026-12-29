// ---------------------------------------------------------------------------
// PokéArena — Prisma da Liga :: dados de jogo
// ---------------------------------------------------------------------------

export const ARENA_RADIUS = 25;
export const GRAVITY = 30;
export const BATTLE_TIME = 180;
export const TURN_SPEED = 13;

// Defesa ativa: a guarda absorve ataques frontais, mas a barra se esgota.
export const GUARD = {
  max: 100,
  drain: 1.7,       // multiplicador de dano convertido em desgaste da guarda
  drainFlat: 3,
  chip: 0.14,       // fração do dano que passa pela guarda
  regen: 26,        // pontos por segundo fora da guarda
  regenDelay: 1.05, // espera até começar a regenerar
  breakStun: 0.95,
  breakVuln: 1.2,   // dano extra no golpe que quebra a guarda
  moveMult: 0.38,
};

// Regras do corpo a corpo: quem acerta primeiro interrompe o outro, golpes ao mesmo
// tempo se chocam, e errar ou bater na guarda deixa a pessoa aberta.
export const COMBAT = {
  vitality: 1.7,     // multiplica a vida de todos: é o que define a duração da luta
  healing: 0.55,     // multiplica toda cura: em luta longa ela se repete e decidia sozinha
  link: 0.05,        // folga (s) para o próximo golpe da sequência encaixar
  clash: 0.07,       // golpes que sairiam com até esta diferença se chocam
  parry: 0.16,       // guarda erguida até este tempo antes do golpe: defesa perfeita
  parryStun: 0.62,   // quanto o atacante fica aberto depois dela
  whiff: [0.12, 0.12, 0.30],   // recuperação extra de cada golpe que não acerta
  blocked: [0.03, 0.05, 0.24], // e de cada golpe que bate na guarda
  scaling: [1, 1, 0.92, 0.80, 0.68, 0.56, 0.46], // dano dentro da mesma sequência
  chainMax: 6,       // depois disso o alvo é lançado e fica protegido
  getUp: 0.42,       // proteção ao cair depois de ser lançado
};

// Obstáculos e objetos quebráveis (battle-obstacles.js, obstacles.js).
export const PROPS = {
  respawn: 22,       // segundos até um objeto quebrado voltar
  slamSpeed: 2.6,    // velocidade mínima do arremesso para contar como impacto
  slamBreak: 6,      // dano ao atravessar um objeto quebrável
  slamSolid: 8,      // dano ao bater em um obstáculo sólido
  boomRadius: 4,
  boomDamage: 10,
  throwBoost: 1.45,  // força extra do empurrão nos golpes que lançam
  throwDrag: 1.3,    // atrito de quem está no ar após um golpe (menor = voa mais longe)
};

// Altura de cada um em unidades do jogo (um treinador tem perto de 2,7), em três
// faixas: pequenos 1–2, médios 2,5–3,5 e grandes 4–5.
export const HEIGHTS = {
  pikachu: 1.5, squirtle: 1.5, bulbasaur: 1.5, charmander: 2, elekid: 2,
  marowak: 2.5, noctowl: 2.5, umbreon: 2.5, croagunk: 2.5,
  heracross: 3, scizor: 3, mismagius: 3, cacturne: 3, houndoom: 3, skarmory: 3.5, granbull: 3.5,
  ursaring: 4, feraligatr: 4, magmortar: 4, salamence: 4, aurorus: 4.5, metagross: 4.5, aggron: 4.5,
};

// Ajuste fino do equilíbrio: [vida, dano], medido em torneios bot contra bot.
export const BALANCE = {
  pikachu: [1.12, 1.31], charmander: [1.01, 1.02], squirtle: [0.89, 0.77], bulbasaur: [0.92, 0.79], ursaring: [0.93, 0.84], heracross: [0.99, 0.99],
  noctowl: [1.08, 1.15], croagunk: [1.10, 1.25], marowak: [1.01, 1.10], aggron: [0.94, 0.87], scizor: [1.03, 1.08], mismagius: [0.96, 0.82],
  skarmory: [1.08, 1.19], magmortar: [0.99, 1.00], feraligatr: [1.01, 1.01], cacturne: [0.96, 0.88], elekid: [1.14, 1.35], metagross: [0.96, 0.92],
  aurorus: [0.98, 0.91], salamence: [1.00, 1.01], houndoom: [1.04, 1.11], granbull: [0.98, 0.92], umbreon: [1.03, 1.11],
};

export const GRAB = {
  range: 3.15,
  cooldown: 3.5,
  whiffCooldown: 1.2,
  throwOut: 2,       // força do arremesso para longe (multiplica `throw` de grab-moves.js)
  throwUp: 1.15,     // e para cima
  throwMin: 17,      // ninguém arremessa mais fraco do que isto
};

export const TYPES = {
  eletrico: { name: 'Elétrico', color: '#ffd21c', glow: '#fff29a', dark: '#5c4300' },
  fogo: { name: 'Fogo', color: '#ff6b2c', glow: '#ffc07a', dark: '#541a05' },
  agua: { name: 'Água', color: '#38a8ff', glow: '#a9e2ff', dark: '#062d55' },
  planta: { name: 'Planta', color: '#4fd46b', glow: '#b9ffb1', dark: '#0e3d1c' },
  normal: { name: 'Normal', color: '#b8b08a', glow: '#f1ecd2', dark: '#3b3728' },
  lutador: { name: 'Lutador', color: '#e0553a', glow: '#ffc4a8', dark: '#4a130e' },
  voador: { name: 'Voador', color: '#a98ff3', glow: '#e0d4ff', dark: '#34275c' },
  veneno: { name: 'Veneno', color: '#b455b3', glow: '#eab0ee', dark: '#421541' },
  terrestre: { name: 'Terrestre', color: '#e2bf65', glow: '#fff0bf', dark: '#574315' },
  inseto: { name: 'Inseto', color: '#a6b91a', glow: '#e9f58e', dark: '#3d4507' },
  pedra: { name: 'Pedra', color: '#b6a136', glow: '#f0e3a0', dark: '#443c12' },
  fantasma: { name: 'Fantasma', color: '#8a6bbd', glow: '#d6c4fa', dark: '#2e1f4d' },
  aco: { name: 'Aço', color: '#b7b7ce', glow: '#e9eaf7', dark: '#3f4052' },
  psiquico: { name: 'Psíquico', color: '#f95587', glow: '#ffc2d6', dark: '#5c1830' },
  gelo: { name: 'Gelo', color: '#96d9d6', glow: '#d9fbfa', dark: '#2e5352' },
  dragao: { name: 'Dragão', color: '#7a4bff', glow: '#c5a9ff', dark: '#281069' },
  sombrio: { name: 'Sombrio', color: '#9a7660', glow: '#d8bfa9', dark: '#2c1e16' },
  fada: { name: 'Fada', color: '#d685ad', glow: '#ffd0e4', dark: '#54243a' },
};

// Efetividade de tipo desativada: todos os golpes causam dano neutro.
// Os tipos continuam valendo para visuais, partículas e anúncios. Para
// reativar "super/pouco efetivo", basta mudar a flag para true.
export const TYPE_ADVANTAGE_ENABLED = false;

// atacante -> defensor
const TYPE_CHART = {
  fogo: { planta: 1.35, agua: 0.8, fogo: 0.85 },
  agua: { fogo: 1.35, planta: 0.8, eletrico: 0.8 },
  planta: { agua: 1.35, fogo: 0.8, eletrico: 0.9 },
  eletrico: { agua: 1.35, planta: 0.75, eletrico: 0.85 },
};

export function typeMultiplier(attackType, defenderType) {
  if (!TYPE_ADVANTAGE_ENABLED) return 1;
  return TYPE_CHART[attackType]?.[defenderType] ?? 1;
}

export const DIFFICULTIES = {
  treino: {
    id: 'treino', name: 'Treino', desc: 'Prática livre sem pressão da IA',
    reaction: 1, aggression: 0, abilityRate: 0, dodgeChance: 0, comboChain: 0,
    damageScale: 0.6, specialCdScale: 1.25, castGap: 3.5, guardChance: 0, grabChance: 0,
  },
  facil: {
    id: 'facil', name: 'Fácil', desc: 'Rival mais lento e gentil',
    reaction: 0.52, aggression: 0.45, abilityRate: 0.5, dodgeChance: 0.16, comboChain: 0.5,
    damageScale: 0.8, specialCdScale: 1.15, castGap: 2.1, guardChance: 0.22, grabChance: 0.28,
  },
  normal: {
    id: 'normal', name: 'Normal', desc: 'A batalha equilibrada',
    reaction: 0.28, aggression: 0.72, abilityRate: 0.78, dodgeChance: 0.38, comboChain: 0.82,
    damageScale: 0.95, specialCdScale: 1.0, castGap: 1.55, guardChance: 0.48, grabChance: 0.55,
  },
  dificil: {
    id: 'dificil', name: 'Difícil', desc: 'Rival esperto e impiedoso',
    reaction: 0.15, aggression: 0.95, abilityRate: 0.96, dodgeChance: 0.62, comboChain: 0.96,
    damageScale: 1.08, specialCdScale: 0.9, castGap: 1.15, guardChance: 0.72, grabChance: 0.82,
  },
};

export const CHARACTERS = {
  pikachu: {
    id: 'pikachu',
    name: 'Pikachu',
    type: 'eletrico',
    maxHp: 100,
    speed: 8.8,
    jumpVel: 11.4,
    radius: 0.55,
    blurb: 'Velocista de combo rápido. Encurta distância num piscar e pune quem tenta fugir.',
    stats: { velocidade: 5, ataque: 3, alcance: 4, vida: 3 },
    ai: { minRange: 2.6, maxRange: 6.5, hop: 0.08 },
    basic: {
      name: 'Combo Trovão',
      steps: [
        { damage: 6.0, reach: 2.7, arc: 2.0, lunge: 1.1, hitTime: 0.09, dur: 0.3, knockback: 1.5, stun: 0.15, hitstop: 0.022 },
        { damage: 6.0, reach: 2.7, arc: 2.0, lunge: 1.1, hitTime: 0.09, dur: 0.3, knockback: 1.8, stun: 0.15, hitstop: 0.022 },
        { damage: 9.5, reach: 3.1, arc: 2.4, lunge: 1.8, hitTime: 0.14, dur: 0.47, knockback: 5.8, launch: 5.4, stun: 0.34, hitstop: 0.065, heavy: true, spin: true },
      ],
    },
    grab: {
      name: 'Trovão Devastador', line: 'Pikachu prende o rival, eletriza o ar e desce com tudo.',
      damage: 30, color: '#ffe14d', colors: ['#fff7b0', '#ffd21c', '#7df9ff'], vfx: 'lightning',
    },
    abilities: [
      {
        key: 'Q', slot: 0, name: 'Choque do Trovão', icon: 'bolt', kind: 'projectile', cooldown: 3.4, castTime: 0.2,
        desc: 'Raio veloz que persegue o alvo. Ótimo para abrir combo.',
        speed: 32, radius: 0.55, damage: 11, knockback: 3.2, stun: 0.22, life: 1.1, homing: 5.4,
        explosionRadius: 0.9, hitstop: 0.032, vfx: 'lightning', color: '#ffe14d', colors: ['#fff7b0', '#ffd21c', '#7df9ff'],
      },
      {
        key: 'E', slot: 1, name: 'Cauda de Ferro', icon: 'slash', kind: 'dashStrike', cooldown: 6.5, castTime: 0,
        desc: 'Avanço cortante que atravessa o oponente e interrompe canais.',
        distance: 5.8, duration: 0.24, radius: 1.95, damage: 15, knockback: 7.6, launch: 2.6, stun: 0.35,
        hitstop: 0.06, heavy: true, interrupt: true, iframes: 0.25, vfx: 'steel', color: '#ffe14d',
      },
      {
        key: 'R', slot: 2, name: 'Tempestade', icon: 'storm', kind: 'aoeTarget', cooldown: 14, castTime: 0.3,
        desc: 'Três raios caem sobre o alvo. O último lança para cima.',
        radius: 3.7, range: 24, delay: 0.42, pulses: 3, interval: 0.34, damage: 9.5, knockback: 2.2,
        launchLast: 4.8, stun: 0.16, hitstop: 0.032, heavyLast: true, interruptLast: true,
        vfx: 'lightningStorm', color: '#ffe14d', announce: 'first',
      },
      {
        key: 'F', slot: 3, name: 'Agilidade', icon: 'speed', kind: 'buff', cooldown: 9, castTime: 0.2,
        desc: 'Aumenta a velocidade em 50% por 4,5s e recarrega o dash.',
        speedMult: 1.5, duration: 4.5, dashReset: true, vfx: 'aura', color: '#ffe14d',
      },
    ],
  },

  charmander: {
    id: 'charmander',
    name: 'Charmander',
    type: 'fogo',
    maxHp: 102,
    speed: 8.3,
    jumpVel: 11.0,
    radius: 0.58,
    blurb: 'Atacante explosivo de alcance médio. Pressão constante com projéteis e investidas flamejantes.',
    stats: { velocidade: 4, ataque: 5, alcance: 3, vida: 3 },
    ai: { minRange: 3.5, maxRange: 8.5, hop: 0.05 },
    basic: {
      name: 'Garras Ígneas',
      steps: [
        { damage: 7.0, reach: 2.9, arc: 1.9, lunge: 1.0, hitTime: 0.11, dur: 0.34, knockback: 1.8, stun: 0.16, hitstop: 0.026 },
        { damage: 7.5, reach: 2.9, arc: 1.9, lunge: 1.0, hitTime: 0.11, dur: 0.34, knockback: 2.0, stun: 0.16, hitstop: 0.026 },
        { damage: 11.0, reach: 3.3, arc: 2.3, lunge: 1.7, hitTime: 0.16, dur: 0.52, knockback: 6.2, launch: 5.6, stun: 0.36, hitstop: 0.07, heavy: true, spin: true },
      ],
    },
    grab: {
      name: 'Fúria Flamejante', line: 'Charmander gira o rival no ar e o arremessa numa explosão de chamas.',
      damage: 33, color: '#ff7a2a', colors: ['#fff1a8', '#ff9a2e', '#ff3b1f'], vfx: 'fire',
    },
    abilities: [
      {
        key: 'Q', slot: 0, name: 'Bola de Fogo', icon: 'fire', kind: 'projectile', cooldown: 3.0, castTime: 0.24,
        desc: 'Lança uma bola de fogo que explode em área.',
        speed: 24, radius: 0.62, damage: 12, knockback: 4, stun: 0.24, life: 1.5, homing: 2.6,
        explosionRadius: 1.75, hitstop: 0.036, vfx: 'fire', color: '#ff7a2a', colors: ['#fff1a8', '#ff9a2e', '#ff3b1f'],
      },
      {
        key: 'E', slot: 1, name: 'Garra de Fogo', icon: 'claw', kind: 'dashStrike', cooldown: 7, castTime: 0,
        desc: 'Investida longa com garras flamejantes. Interrompe canais.',
        distance: 7.2, duration: 0.3, radius: 2.15, damage: 18, knockback: 8.5, launch: 3, stun: 0.38,
        hitstop: 0.07, heavy: true, interrupt: true, iframes: 0.16, vfx: 'fireSlash', color: '#ff7a2a',
      },
      {
        key: 'R', slot: 2, name: 'Explosão Solar', icon: 'burst', kind: 'aoeTarget', cooldown: 15, castTime: 0.34,
        desc: 'Ergue uma coluna de fogo devastadora sob o alvo.',
        radius: 5.2, range: 22, delay: 0.72, pulses: 1, interval: 0.5, damage: 29, knockback: 9.5,
        launchLast: 7.2, stun: 0.46, hitstop: 0.1, heavyLast: true, interruptLast: true,
        vfx: 'firePillar', color: '#ff5a1f', announce: 'first',
      },
      {
        key: 'F', slot: 3, name: 'Chama Vital', icon: 'flame', kind: 'buff', cooldown: 10, castTime: 0.24,
        desc: 'Aumenta o dano em 35% por 5s e recupera 10 de vida.',
        damageMult: 1.35, duration: 5, heal: 10, speedMult: 1, vfx: 'flameAura', color: '#ffb347',
      },
    ],
  },

  squirtle: {
    id: 'squirtle',
    name: 'Squirtle',
    type: 'agua',
    maxHp: 114,
    speed: 8.0,
    jumpVel: 10.8,
    radius: 0.58,
    blurb: 'Tanque com escudo, giro de repulsão e um canhão de água que derrete quem fica parado.',
    stats: { velocidade: 3, ataque: 3, alcance: 4, vida: 5 },
    ai: { minRange: 2.4, maxRange: 5.5, hop: 0.04 },
    basic: {
      name: 'Punhos de Maré',
      steps: [
        { damage: 6.5, reach: 2.9, arc: 1.9, lunge: 1.0, hitTime: 0.11, dur: 0.34, knockback: 1.8, stun: 0.16, hitstop: 0.025 },
        { damage: 6.5, reach: 2.9, arc: 1.9, lunge: 1.0, hitTime: 0.11, dur: 0.34, knockback: 2.0, stun: 0.16, hitstop: 0.025 },
        { damage: 10.0, reach: 3.3, arc: 2.3, lunge: 1.6, hitTime: 0.16, dur: 0.52, knockback: 6.0, launch: 5.2, stun: 0.36, hitstop: 0.068, heavy: true, spin: true },
      ],
    },
    grab: {
      name: 'Maremoto', line: 'Squirtle agarra o rival e o esmaga numa onda gigante.',
      damage: 31, color: '#38a8ff', colors: ['#e8fbff', '#54c2ff', '#1864d8'], vfx: 'water',
    },
    abilities: [
      {
        key: 'Q', slot: 0, name: 'Jato d\'Água', icon: 'water', kind: 'projectile', cooldown: 3.2, castTime: 0.22,
        desc: 'Projétil de água que empurra e reduz a velocidade do alvo.',
        speed: 27, radius: 0.62, damage: 11, knockback: 5.5, stun: 0.24, life: 1.25, homing: 3.4,
        explosionRadius: 1.2, hitstop: 0.036, vfx: 'water', color: '#38a8ff', colors: ['#e8fbff', '#54c2ff', '#1864d8'],
        slow: { mult: 0.6, dur: 1.6 },
      },
      {
        key: 'E', slot: 1, name: 'Bolha Protetora', icon: 'shield', kind: 'shield', cooldown: 8, castTime: 0.22,
        desc: 'Gera um escudo de 32 e repele quem estiver perto.',
        shield: 32, duration: 4.5, burstRadius: 3.6, burstDamage: 8, knockback: 7.5, stun: 0.3,
        hitstop: 0.055, interrupt: true, color: '#48c6ff',
      },
      {
        key: 'R', slot: 2, name: 'Hidro Canhão', icon: 'beam', kind: 'beam', cooldown: 14, castTime: 0.1,
        desc: 'Feixe contínuo que persegue o alvo. Dashing para o lado é a defesa.',
        range: 26, width: 2.0, duration: 1.15, chargeTime: 0.18, tickInterval: 0.19, tickDamage: 5.4,
        trackSpeed: 1.05, finalKnockback: 10, finalLaunch: 4, finalStun: 0.4, moveMult: 0.22,
        hitstop: 0.016, vfx: 'waterBeam', color: '#2e9bff', coreColor: '#e6f7ff', announce: 'first',
      },
      {
        key: 'F', slot: 3, name: 'Redemoinho', icon: 'vortex', kind: 'spinAoe', cooldown: 9, castTime: 0.28,
        desc: 'Gira em um redemoinho que empurra inimigos e reduz o dano recebido.',
        radius: 3.45, damage: 14, knockback: 8.2, launch: 1.6, stun: 0.32, hitstop: 0.06, heavy: true,
        interrupt: true, guard: 0.65, guardDur: 1.8, color: '#4fc3ff',
      },
    ],
  },

  bulbasaur: {
    id: 'bulbasaur',
    name: 'Bulbasaur',
    type: 'planta',
    maxHp: 110,
    speed: 7.9,
    jumpVel: 10.9,
    radius: 0.66,
    blurb: 'Controla o ritmo com chicotadas, drena vida e finaliza com um possante Raio Solar.',
    stats: { velocidade: 2, ataque: 4, alcance: 5, vida: 4 },
    ai: { minRange: 6.0, maxRange: 10.5, hop: 0.04 },
    basic: {
      name: 'Chicote de Cipó',
      steps: [
        { damage: 7.0, reach: 3.2, arc: 2.2, lunge: 0.9, hitTime: 0.12, dur: 0.36, knockback: 1.8, stun: 0.17, hitstop: 0.026 },
        { damage: 7.0, reach: 3.2, arc: 2.2, lunge: 0.9, hitTime: 0.12, dur: 0.36, knockback: 2.0, stun: 0.17, hitstop: 0.026 },
        { damage: 10.5, reach: 3.6, arc: 2.6, lunge: 1.5, hitTime: 0.17, dur: 0.54, knockback: 6.4, launch: 5.4, stun: 0.36, hitstop: 0.07, heavy: true, spin: true },
      ],
    },
    grab: {
      name: 'Prisão de Vinhas', line: 'Bulbasaur prende o rival com cipós e o arremessa contra o chão.',
      damage: 32, color: '#62e07a', colors: ['#f0ffd0', '#86ff70', '#2fae55'], vfx: 'vine',
    },
    abilities: [
      {
        key: 'Q', slot: 0, name: 'Chicote de Cipó', icon: 'vine', kind: 'meleeArc', cooldown: 3.5, castTime: 0.24,
        desc: 'Açoite longo em cone que puxa o adversário para perto.',
        range: 7, halfAngle: 0.62, damage: 11, knockback: 2.2, pull: 2.0, stun: 0.24, hitstop: 0.036,
        interrupt: true, color: '#62e07a',
      },
      {
        key: 'E', slot: 1, name: 'Semente Sanguessuga', icon: 'seed', kind: 'drainProjectile', cooldown: 7.5, castTime: 0.26,
        desc: 'Semente teleguiada que causa dano e cura Bulbasaur.',
        speed: 18, radius: 0.6, damage: 13, knockback: 2.5, stun: 0.2, life: 1.9, homing: 4.2,
        explosionRadius: 1.2, drain: 10, hitstop: 0.036, interrupt: true, color: '#7be36a', colors: ['#f0ffd0', '#7be36a', '#1d8f4a'],
      },
      {
        key: 'R', slot: 2, name: 'Raio Solar', icon: 'solar', kind: 'beam', cooldown: 15, castTime: 0.1,
        desc: 'Concentra energia e dispara um feixe solar colossal.',
        range: 28, width: 2.2, duration: 1.4, chargeTime: 0.42, tickInterval: 0.21, tickDamage: 5.6,
        trackSpeed: 1.2, finalKnockback: 11, finalLaunch: 5, finalStun: 0.42, moveMult: 0.15,
        hitstop: 0.016, vfx: 'solarBeam', color: '#86ff70', coreColor: '#fbffe0', announce: 'first',
      },
      {
        key: 'F', slot: 3, name: 'Síntese', icon: 'heal', kind: 'heal', cooldown: 11.5, castTime: 0.26,
        desc: 'Absorve a luz da arena e recupera 18 de vida.',
        heal: 18, vfx: 'heal', color: '#86ff70',
      },
    ],
  },

  // -------------------------------------------------------------------------
  // Segunda geração de lutadores (18 tipos únicos, um por tipo).
  // A efetividade de tipo está desligada em TYPE_ADVANTAGE_ENABLED; os tipos
  // continuam valendo para visuais, partículas e interface.
  // -------------------------------------------------------------------------

  ursaring: {
    id: 'ursaring',
    name: 'Ursaring',
    type: 'normal',
    maxHp: 128,
    speed: 7.3,
    jumpVel: 10.5,
    radius: 0.74,
    blurb: 'Gigante equilibrado de golpes pesados. Aguenta pressão e responde com investidas e um estrondo que abala a arena.',
    stats: { velocidade: 2, ataque: 5, alcance: 2, vida: 5 },
    ai: { minRange: 2.4, maxRange: 5.5, hop: 0.04 },
    basic: {
      name: 'Combo do Urso',
      steps: [
        { damage: 8.0, reach: 3.0, arc: 2.0, lunge: 1.0, hitTime: 0.12, dur: 0.36, knockback: 2.1, stun: 0.18, hitstop: 0.03 },
        { damage: 8.0, reach: 3.0, arc: 2.0, lunge: 1.0, hitTime: 0.12, dur: 0.36, knockback: 2.3, stun: 0.18, hitstop: 0.03 },
        { damage: 12.0, reach: 3.5, arc: 2.4, lunge: 1.6, hitTime: 0.18, dur: 0.56, knockback: 7.0, launch: 5.8, stun: 0.38, hitstop: 0.078, heavy: true, spin: true },
      ],
    },
    grab: {
      name: 'Abraço Esmagador', line: 'Ursaring prende o rival num abraço de urso e o arremessa de costas no chão.',
      damage: 36, color: '#f1ecd2', colors: ['#ffffff', '#d9d0a8', '#8b7f52'], vfx: 'generic',
    },
    abilities: [
      {
        key: 'Q', slot: 0, name: 'Garras Demolidoras', icon: 'claw', kind: 'dashStrike', cooldown: 6.2, castTime: 0,
        desc: 'Avanço curto com garras pesadas que atravessa e interrompe o rival.',
        distance: 5.4, duration: 0.28, radius: 2.2, damage: 17, knockback: 8.4, launch: 2.8, stun: 0.38,
        hitstop: 0.07, heavy: true, interrupt: true, iframes: 0.14, vfx: 'generic', color: '#f1ecd2',
        colors: ['#ffffff', '#f1ecd2', '#8b7f52'],
      },
      {
        key: 'E', slot: 1, name: 'Grito de Guerra', icon: 'burst', kind: 'buff', cooldown: 11, castTime: 0.24,
        desc: 'Ruge para aumentar o dano em 30% por 5s e recuperar 8 de vida.',
        damageMult: 1.3, speedMult: 1, duration: 5, heal: 8, vfx: 'aura', color: '#f1ecd2',
      },
      {
        key: 'R', slot: 2, name: 'Estrondo Sísmico', icon: 'burst', kind: 'aoeTarget', cooldown: 15, castTime: 0.34,
        desc: 'Soca o solo e provoca uma onda de choque que lança o rival pelos ares.',
        radius: 4.8, range: 16, delay: 0.66, pulses: 1, interval: 0.5, damage: 27, knockback: 9.2,
        launchLast: 6.6, stun: 0.44, hitstop: 0.098, heavyLast: true, interruptLast: true,
        vfx: 'generic', color: '#f1ecd2', announce: 'first',
      },
      {
        key: 'F', slot: 3, name: 'Segundo Fôlego', icon: 'heal', kind: 'heal', cooldown: 14, castTime: 0.28,
        desc: 'Recupera 28 de vida e volta à luta.',
        heal: 28, vfx: 'heal', color: '#f1ecd2',
      },
    ],
  },

  heracross: {
    id: 'heracross',
    name: 'Heracross',
    type: 'lutador',
    maxHp: 108,
    speed: 8.5,
    jumpVel: 11.2,
    radius: 0.64,
    blurb: 'Guerreiro de chifre afiado. Vive na cara do rival, encadeia investidas e cresce quando a briga esquenta.',
    stats: { velocidade: 4, ataque: 5, alcance: 2, vida: 3 },
    ai: { minRange: 2.2, maxRange: 5.2, hop: 0.06 },
    basic: {
      name: 'Golpes de Chifre',
      steps: [
        { damage: 7.5, reach: 2.8, arc: 1.9, lunge: 1.1, hitTime: 0.1, dur: 0.32, knockback: 1.8, stun: 0.15, hitstop: 0.026 },
        { damage: 7.5, reach: 2.8, arc: 1.9, lunge: 1.1, hitTime: 0.1, dur: 0.32, knockback: 2.0, stun: 0.15, hitstop: 0.026 },
        { damage: 10.5, reach: 3.2, arc: 2.3, lunge: 1.8, hitTime: 0.15, dur: 0.5, knockback: 6.2, launch: 5.6, stun: 0.35, hitstop: 0.068, heavy: true, spin: true },
      ],
    },
    grab: {
      name: 'Chifre Arremessador', line: 'Heracross empala o rival no chifre, gira e o arremessa longe.',
      damage: 33, color: '#ffc4a8', colors: ['#fff0e6', '#ffb08c', '#b23a22'], vfx: 'generic',
    },
    abilities: [
      {
        key: 'Q', slot: 0, name: 'Chifre Lança', icon: 'dash', kind: 'dashStrike', cooldown: 5.8, castTime: 0,
        desc: 'Investida em linha reta com o chifre. Atravessa o rival e interrompe canais.',
        distance: 6.8, duration: 0.26, radius: 2.05, damage: 18, knockback: 8.4, launch: 2.8, stun: 0.38,
        hitstop: 0.066, heavy: true, interrupt: true, iframes: 0.2, vfx: 'steel', color: '#ffc4a8',
        colors: ['#fff0e6', '#ffb08c', '#b23a22'],
      },
      {
        key: 'E', slot: 1, name: 'Fúria de Batalha', icon: 'burst', kind: 'buff', cooldown: 10.5, castTime: 0.22,
        desc: 'Aumenta o dano em 32% e a velocidade em 15% por 4,5s; recarrega o dash.',
        damageMult: 1.32, speedMult: 1.15, duration: 4.5, dashReset: true, vfx: 'aura', color: '#ffc4a8',
      },
      {
        key: 'R', slot: 2, name: 'Queda do Besouro', icon: 'burst', kind: 'aoeTarget', cooldown: 14, castTime: 0.3,
        desc: 'Salta e desce de chifre sobre o alvo, lançando quem estiver perto.',
        radius: 4.2, range: 16, delay: 0.6, pulses: 1, interval: 0.5, damage: 24, knockback: 8.6,
        launchLast: 6.0, stun: 0.4, hitstop: 0.09, heavyLast: true, interruptLast: true,
        vfx: 'generic', color: '#ffc4a8', announce: 'first',
      },
      {
        key: 'F', slot: 3, name: 'Onda de Choque', icon: 'burst', kind: 'projectile', cooldown: 7.5, castTime: 0.22,
        desc: 'Soco tão forte que lança uma onda de choque em linha reta.',
        speed: 26, radius: 0.68, damage: 12, knockback: 5.0, stun: 0.26, life: 1.15, homing: 0.8,
        explosionRadius: 1.5, hitstop: 0.036, interrupt: true, vfx: 'generic', color: '#ffc4a8',
        colors: ['#fff0e6', '#ffc4a8', '#b23a22'],
      },
    ],
  },

  noctowl: {
    id: 'noctowl',
    name: 'Noctowl',
    type: 'voador',
    maxHp: 102,
    speed: 8.2,
    jumpVel: 12.0,
    radius: 0.62,
    blurb: 'Estrategista dos céus. Controla a distância com rajadas de vento, ciclones e um voo rasante de bico afiado.',
    stats: { velocidade: 3, ataque: 3, alcance: 5, vida: 3 },
    ai: { minRange: 4.2, maxRange: 8.5, hop: 0.06 },
    basic: {
      name: 'Bicadas Noturnas',
      steps: [
        { damage: 6.5, reach: 2.9, arc: 1.9, lunge: 1.0, hitTime: 0.11, dur: 0.33, knockback: 1.7, stun: 0.16, hitstop: 0.025 },
        { damage: 6.5, reach: 2.9, arc: 1.9, lunge: 1.0, hitTime: 0.11, dur: 0.33, knockback: 1.9, stun: 0.16, hitstop: 0.025 },
        { damage: 9.5, reach: 3.3, arc: 2.3, lunge: 1.5, hitTime: 0.16, dur: 0.5, knockback: 6.0, launch: 5.4, stun: 0.35, hitstop: 0.066, heavy: true, spin: true },
      ],
    },
    grab: {
      name: 'Voo Noturno', line: 'Noctowl agarra o rival pelos ares, gira e o solta em queda livre.',
      damage: 30, color: '#a98ff3', colors: ['#f1ecff', '#a98ff3', '#5e48b8'], vfx: 'generic',
    },
    abilities: [
      {
        key: 'Q', slot: 0, name: 'Rajada de Vento', icon: 'dash', kind: 'projectile', cooldown: 3.2, castTime: 0.22,
        desc: 'Bola de vento veloz que desacelera o alvo ao acertar.',
        speed: 26, radius: 0.66, damage: 11, knockback: 5.0, stun: 0.24, life: 1.3, homing: 3.0,
        explosionRadius: 1.5, hitstop: 0.034, vfx: 'generic', color: '#a98ff3',
        colors: ['#f1ecff', '#a98ff3', '#5e48b8'], slow: { mult: 0.65, dur: 1.5 },
      },
      {
        key: 'E', slot: 1, name: 'Voo Rasante', icon: 'slash', kind: 'dashStrike', cooldown: 6.4, castTime: 0,
        desc: 'Mergulha de asas abertas, atravessa o rival e interrompe canais.',
        distance: 7.0, duration: 0.3, radius: 2.05, damage: 16, knockback: 7.6, launch: 3.2, stun: 0.36,
        hitstop: 0.06, heavy: true, interrupt: true, iframes: 0.24, vfx: 'generic', color: '#a98ff3',
        colors: ['#f1ecff', '#a98ff3', '#5e48b8'],
      },
      {
        key: 'R', slot: 2, name: 'Ciclone', icon: 'storm', kind: 'aoeTarget', cooldown: 14.5, castTime: 0.32,
        desc: 'Convoca um ciclone que gira três vezes sobre o alvo; a última rajada lança para cima.',
        radius: 4.2, range: 22, delay: 0.6, pulses: 3, interval: 0.32, damage: 8.5, knockback: 2.2,
        launchLast: 5.2, stun: 0.16, hitstop: 0.03, heavyLast: true, interruptLast: true,
        vfx: 'generic', color: '#a98ff3', announce: 'first',
      },
      {
        key: 'F', slot: 3, name: 'Penas Curativas', icon: 'heal', kind: 'heal', cooldown: 15, castTime: 0.28,
        desc: 'Envolve-se em penas brilhantes e recupera 26 de vida.',
        heal: 26, vfx: 'heal', color: '#a98ff3',
      },
    ],
  },

  croagunk: {
    id: 'croagunk',
    name: 'Croagunk',
    type: 'veneno',
    maxHp: 104,
    speed: 8.3,
    jumpVel: 11.4,
    radius: 0.58,
    blurb: 'Trapaceiro ágil que envenena o campo com bombas de lodo, investidas traiçoeiras e uma fuga relâmpago.',
    stats: { velocidade: 4, ataque: 3, alcance: 4, vida: 3 },
    ai: { minRange: 4.5, maxRange: 9.0, hop: 0.07 },
    basic: {
      name: 'Mãos Tóxicas',
      steps: [
        { damage: 6.5, reach: 2.8, arc: 1.9, lunge: 1.0, hitTime: 0.1, dur: 0.32, knockback: 1.8, stun: 0.15, hitstop: 0.025 },
        { damage: 6.5, reach: 2.8, arc: 1.9, lunge: 1.0, hitTime: 0.1, dur: 0.32, knockback: 2.0, stun: 0.15, hitstop: 0.025 },
        { damage: 9.0, reach: 3.1, arc: 2.2, lunge: 1.5, hitTime: 0.15, dur: 0.48, knockback: 5.6, launch: 5.0, stun: 0.33, hitstop: 0.062, heavy: true, spin: true },
      ],
    },
    grab: {
      name: 'Abraço Venenoso', line: 'Croagunk gruda no rival, injeta veneno e o arremessa de lado.',
      damage: 29, color: '#b455b3', colors: ['#f8dcfa', '#b455b3', '#5a1c5c'], vfx: 'generic',
    },
    abilities: [
      {
        key: 'Q', slot: 0, name: 'Bomba de Lodo', icon: 'seed', kind: 'projectile', cooldown: 3.0, castTime: 0.22,
        desc: 'Arremessa uma bomba de lodo que explode ao acertar e reduz a velocidade do alvo.',
        speed: 23, radius: 0.64, damage: 12, knockback: 3.8, stun: 0.24, life: 1.4, homing: 2.4,
        explosionRadius: 1.8, hitstop: 0.036, vfx: 'generic', color: '#b455b3',
        colors: ['#f8dcfa', '#b455b3', '#5a1c5c'], slow: { mult: 0.62, dur: 1.6 },
      },
      {
        key: 'E', slot: 1, name: 'Golpe Traiçoeiro', icon: 'claw', kind: 'dashStrike', cooldown: 5.6, castTime: 0,
        desc: 'Passada rápida e rasteira que surpreende o rival e interrompe canais.',
        distance: 5.6, duration: 0.22, radius: 1.95, damage: 14, knockback: 7.2, launch: 2.4, stun: 0.34,
        hitstop: 0.056, interrupt: true, iframes: 0.24, vfx: 'generic', color: '#b455b3',
        colors: ['#f8dcfa', '#b455b3', '#5a1c5c'],
      },
      {
        key: 'R', slot: 2, name: 'Nuvem Venenosa', icon: 'vortex', kind: 'aoeTarget', cooldown: 13, castTime: 0.3,
        desc: 'Cobre a área do alvo com uma nuvem tóxica que pulsa três vezes; a última lança para cima.',
        radius: 4.6, range: 20, delay: 0.55, pulses: 3, interval: 0.36, damage: 7.5, knockback: 1.8,
        launchLast: 4.4, stun: 0.16, hitstop: 0.028, heavyLast: true, interruptLast: true,
        vfx: 'generic', color: '#b455b3', announce: 'first',
      },
      {
        key: 'F', slot: 3, name: 'Camuflagem', icon: 'speed', kind: 'buff', cooldown: 10, castTime: 0.18,
        desc: 'Fica 40% mais rápido por 4,2s e recarrega o dash.',
        speedMult: 1.4, duration: 4.2, dashReset: true, vfx: 'aura', color: '#b455b3',
      },
    ],
  },

  marowak: {
    id: 'marowak',
    name: 'Marowak',
    type: 'terrestre',
    maxHp: 110,
    speed: 8.1,
    jumpVel: 11.0,
    radius: 0.62,
    blurb: 'Guerreiro ossudo de alcance surpreendente. Lança o bumerangue, treme o chão e entra na dança.',
    stats: { velocidade: 3, ataque: 4, alcance: 4, vida: 4 },
    ai: { minRange: 3.6, maxRange: 8.2, hop: 0.05 },
    basic: {
      name: 'Dança dos Ossos',
      steps: [
        { damage: 7.0, reach: 2.9, arc: 2.0, lunge: 1.0, hitTime: 0.11, dur: 0.34, knockback: 1.9, stun: 0.16, hitstop: 0.026 },
        { damage: 7.0, reach: 2.9, arc: 2.0, lunge: 1.0, hitTime: 0.11, dur: 0.34, knockback: 2.1, stun: 0.16, hitstop: 0.026 },
        { damage: 10.0, reach: 3.4, arc: 2.4, lunge: 1.6, hitTime: 0.16, dur: 0.52, knockback: 6.2, launch: 5.4, stun: 0.36, hitstop: 0.07, heavy: true, spin: true },
      ],
    },
    grab: {
      name: 'Marretada de Osso', line: 'Marowak prende o rival e o acerta com o osso como um bastão.',
      damage: 33, color: '#e2bf65', colors: ['#fff6d8', '#e2bf65', '#7a5a1c'], vfx: 'generic',
    },
    abilities: [
      {
        key: 'Q', slot: 0, name: 'Bumerangue de Osso', icon: 'slash', kind: 'projectile', cooldown: 3.2, castTime: 0.22,
        desc: 'Arremessa um osso giratório que persegue o alvo e explode ao acertar.',
        speed: 25, radius: 0.62, damage: 12, knockback: 4.4, stun: 0.24, life: 1.5, homing: 2.4,
        explosionRadius: 1.35, hitstop: 0.034, vfx: 'generic', color: '#e2bf65',
        colors: ['#fff6d8', '#e2bf65', '#7a5a1c'],
      },
      {
        key: 'E', slot: 1, name: 'Dança do Osso', icon: 'dash', kind: 'dashStrike', cooldown: 6.2, castTime: 0,
        desc: 'Gira o osso e avança cortando, atravessando e interrompendo o rival.',
        distance: 6.0, duration: 0.24, radius: 2.05, damage: 16, knockback: 8.0, launch: 2.8, stun: 0.36,
        hitstop: 0.06, heavy: true, interrupt: true, iframes: 0.22, vfx: 'steel', color: '#e2bf65',
        colors: ['#fff6d8', '#e2bf65', '#7a5a1c'],
      },
      {
        key: 'R', slot: 2, name: 'Terremoto', icon: 'burst', kind: 'aoeTarget', cooldown: 15, castTime: 0.36,
        desc: 'Golpeia o chão e abre uma fenda sísmica sob o alvo, lançando quem estiver perto.',
        radius: 5.0, range: 16, delay: 0.7, pulses: 1, interval: 0.5, damage: 27, knockback: 9.0,
        launchLast: 6.8, stun: 0.44, hitstop: 0.095, heavyLast: true, interruptLast: true,
        vfx: 'generic', color: '#e2bf65', announce: 'first',
      },
      {
        key: 'F', slot: 3, name: 'Fúria Ancestral', icon: 'burst', kind: 'buff', cooldown: 11.5, castTime: 0.22,
        desc: 'Canaliza a força dos antepassados: +30% de dano e +15% de velocidade por 5s.',
        damageMult: 1.3, speedMult: 1.15, duration: 5, vfx: 'aura', color: '#e2bf65',
      },
    ],
  },

  aggron: {
    id: 'aggron',
    name: 'Aggron',
    type: 'pedra',
    maxHp: 132,
    speed: 7.0,
    jumpVel: 10.3,
    radius: 0.76,
    blurb: 'Fortaleza de pedra e aço. Tem a maior vida do elenco, dispara rochas e esmaga com investidas blindadas.',
    stats: { velocidade: 1, ataque: 5, alcance: 3, vida: 5 },
    ai: { minRange: 4.1, maxRange: 9.2, hop: 0.03 },
    basic: {
      name: 'Golpes de Placa',
      steps: [
        { damage: 8.0, reach: 3.1, arc: 2.1, lunge: 1.0, hitTime: 0.13, dur: 0.38, knockback: 2.2, stun: 0.18, hitstop: 0.032 },
        { damage: 8.0, reach: 3.1, arc: 2.1, lunge: 1.0, hitTime: 0.13, dur: 0.38, knockback: 2.4, stun: 0.18, hitstop: 0.032 },
        { damage: 12.5, reach: 3.6, arc: 2.5, lunge: 1.6, hitTime: 0.19, dur: 0.6, knockback: 7.4, launch: 6.0, stun: 0.4, hitstop: 0.082, heavy: true, spin: true },
      ],
    },
    grab: {
      name: 'Prensa de Aço', line: 'Aggron esmaga o rival entre as placas de aço e o enterra no chão.',
      damage: 37, color: '#b6a136', colors: ['#fff4c2', '#b6a136', '#5c4c12'], vfx: 'generic',
    },
    abilities: [
      {
        key: 'Q', slot: 0, name: 'Rocha Veloz', icon: 'burst', kind: 'projectile', cooldown: 3.2, castTime: 0.24,
        desc: 'Dispara um fragmento de rocha que explode ao acertar o alvo.',
        speed: 24, radius: 0.68, damage: 12, knockback: 4.6, stun: 0.24, life: 1.45, homing: 1.8,
        explosionRadius: 1.6, hitstop: 0.038, vfx: 'generic', color: '#b6a136',
        colors: ['#fff4c2', '#b6a136', '#5c4c12'],
      },
      {
        key: 'E', slot: 1, name: 'Investida de Aço', icon: 'dash', kind: 'dashStrike', cooldown: 6.8, castTime: 0,
        desc: 'Avança como um trem blindado, derrubando e interrompendo o rival.',
        distance: 6.2, duration: 0.3, radius: 2.3, damage: 19, knockback: 9.2, launch: 3.0, stun: 0.42,
        hitstop: 0.078, heavy: true, interrupt: true, iframes: 0.12, vfx: 'steel', color: '#b6a136',
        colors: ['#fff4c2', '#b6a136', '#5c4c12'],
      },
      {
        key: 'R', slot: 2, name: 'Deslizamento de Rochas', icon: 'burst', kind: 'aoeTarget', cooldown: 15.5, castTime: 0.38,
        desc: 'Provoca uma avalanche de pedras sob o alvo, arremessando quem estiver na área.',
        radius: 5.4, range: 17, delay: 0.76, pulses: 1, interval: 0.5, damage: 30, knockback: 10.0,
        launchLast: 7.2, stun: 0.48, hitstop: 0.1, heavyLast: true, interruptLast: true,
        vfx: 'generic', color: '#b6a136', announce: 'first',
      },
      {
        key: 'F', slot: 3, name: 'Pele de Ferro', icon: 'shield', kind: 'buff', cooldown: 12, castTime: 0.24,
        desc: 'Endurece a carapaça: +25% de dano por 5,5s e recupera 12 de vida.',
        damageMult: 1.25, speedMult: 1, duration: 5.5, heal: 12, vfx: 'aura', color: '#b6a136',
      },
    ],
  },

  scizor: {
    id: 'scizor',
    name: 'Scizor',
    type: 'inseto',
    maxHp: 106,
    speed: 8.7,
    jumpVel: 11.4,
    radius: 0.66,
    blurb: 'Ceifador de aço veloz. Prende o rival com as pinças, dispara lâminas de vento e entra em fúria cortante.',
    stats: { velocidade: 5, ataque: 4, alcance: 3, vida: 3 },
    ai: { minRange: 2.4, maxRange: 5.6, hop: 0.07 },
    basic: {
      name: 'Pinça Cortante',
      steps: [
        { damage: 7.2, reach: 2.9, arc: 2.0, lunge: 1.1, hitTime: 0.1, dur: 0.32, knockback: 1.9, stun: 0.15, hitstop: 0.026 },
        { damage: 7.2, reach: 2.9, arc: 2.0, lunge: 1.1, hitTime: 0.1, dur: 0.32, knockback: 2.1, stun: 0.15, hitstop: 0.026 },
        { damage: 10.2, reach: 3.3, arc: 2.4, lunge: 1.8, hitTime: 0.15, dur: 0.5, knockback: 6.4, launch: 5.6, stun: 0.35, hitstop: 0.068, heavy: true, spin: true },
      ],
    },
    grab: {
      name: 'Tesoura de Aço', line: 'Scizor prende o rival entre as pinças e fecha com um corte relâmpago.',
      damage: 32, color: '#a6b91a', colors: ['#f4fbc8', '#a6b91a', '#4a520c'], vfx: 'generic',
    },
    abilities: [
      {
        key: 'Q', slot: 0, name: 'Investida de Pinça', icon: 'slash', kind: 'dashStrike', cooldown: 5.8, castTime: 0,
        desc: 'Avanço cortante que atravessa e interrompe o rival com as pinças de aço.',
        distance: 6.4, duration: 0.24, radius: 2.15, damage: 18, knockback: 8.4, launch: 2.8, stun: 0.38,
        hitstop: 0.068, heavy: true, interrupt: true, iframes: 0.2, vfx: 'steel', color: '#a6b91a',
        colors: ['#f4fbc8', '#a6b91a', '#4a520c'],
      },
      {
        key: 'E', slot: 1, name: 'Lâmina de Vento', icon: 'dash', kind: 'projectile', cooldown: 3.4, castTime: 0.2,
        desc: 'Agita as asas e lança uma lâmina de vento teleguiada.',
        speed: 30, radius: 0.58, damage: 11, knockback: 3.8, stun: 0.22, life: 1.2, homing: 3.2,
        explosionRadius: 1.1, hitstop: 0.032, vfx: 'generic', color: '#a6b91a',
        colors: ['#f4fbc8', '#a6b91a', '#4a520c'],
      },
      {
        key: 'R', slot: 2, name: 'Fúria de Aço', icon: 'burst', kind: 'aoeTarget', cooldown: 14.5, castTime: 0.3,
        desc: 'Dois golpes de pinça consecutivos abalam a área do alvo; o segundo lança para cima.',
        radius: 4.2, range: 16, delay: 0.6, pulses: 2, interval: 0.34, damage: 12.5, knockback: 4.2,
        launchLast: 5.6, stun: 0.3, hitstop: 0.06, heavyLast: true, interruptLast: true,
        vfx: 'generic', color: '#a6b91a', announce: 'first',
      },
      {
        key: 'F', slot: 3, name: 'Instinto Selvagem', icon: 'speed', kind: 'buff', cooldown: 11, castTime: 0.2,
        desc: 'Desperta o instinto de caça: +35% de velocidade e +20% de dano por 4,5s; recarrega o dash.',
        speedMult: 1.35, damageMult: 1.2, duration: 4.5, dashReset: true, vfx: 'aura', color: '#a6b91a',
      },
    ],
  },

  mismagius: {
    id: 'mismagius',
    name: 'Mismagius',
    type: 'fantasma',
    maxHp: 98,
    speed: 8.4,
    jumpVel: 11.6,
    radius: 0.58,
    blurb: 'Feiticeira etérea que flutua pela arena. Encanta com projéteis teleguiados, drena vida e amaldiçoa o rival.',
    stats: { velocidade: 4, ataque: 4, alcance: 5, vida: 2 },
    ai: { minRange: 5.6, maxRange: 10.8, hop: 0.07 },
    basic: {
      name: 'Garras Espectrais',
      steps: [
        { damage: 6.2, reach: 2.8, arc: 1.9, lunge: 1.0, hitTime: 0.1, dur: 0.3, knockback: 1.6, stun: 0.15, hitstop: 0.024 },
        { damage: 6.2, reach: 2.8, arc: 1.9, lunge: 1.0, hitTime: 0.1, dur: 0.3, knockback: 1.8, stun: 0.15, hitstop: 0.024 },
        { damage: 9.2, reach: 3.2, arc: 2.2, lunge: 1.4, hitTime: 0.15, dur: 0.48, knockback: 5.8, launch: 5.2, stun: 0.34, hitstop: 0.064, heavy: true, spin: true },
      ],
    },
    grab: {
      name: 'Maldição Eterna', line: 'Mismagius envolve o rival em energia sombria e o arremessa no vazio.',
      damage: 30, color: '#8a6bbd', colors: ['#efe6ff', '#8a6bbd', '#4a2c7a'], vfx: 'generic',
    },
    abilities: [
      {
        key: 'Q', slot: 0, name: 'Esfera Sombria', icon: 'burst', kind: 'projectile', cooldown: 3.2, castTime: 0.24,
        desc: 'Conjura uma esfera fantasma que persegue o alvo e explode ao acertar.',
        speed: 22, radius: 0.66, damage: 12, knockback: 3.4, stun: 0.24, life: 1.6, homing: 5.0,
        explosionRadius: 1.6, hitstop: 0.036, vfx: 'generic', color: '#8a6bbd',
        colors: ['#efe6ff', '#8a6bbd', '#4a2c7a'],
      },
      {
        key: 'E', slot: 1, name: 'Canto Sombrio', icon: 'heal', kind: 'drainProjectile', cooldown: 7.5, castTime: 0.26,
        desc: 'Lança um orbe que drena a energia do rival e cura Mismagius.',
        speed: 19, radius: 0.64, damage: 13, knockback: 2.8, stun: 0.22, life: 1.8, homing: 4.6,
        explosionRadius: 1.25, drain: 10, hitstop: 0.036, interrupt: true, vfx: 'generic', color: '#8a6bbd',
        colors: ['#efe6ff', '#8a6bbd', '#4a2c7a'],
      },
      {
        key: 'R', slot: 2, name: 'Maldição', icon: 'vortex', kind: 'aoeTarget', cooldown: 15, castTime: 0.34,
        desc: 'Uma explosão de energia fantasma atinge a área do alvo e o lança pelos ares.',
        radius: 4.4, range: 20, delay: 0.66, pulses: 1, interval: 0.5, damage: 26, knockback: 6.0,
        launchLast: 4.2, stun: 0.46, hitstop: 0.095, heavyLast: true, interruptLast: true,
        vfx: 'generic', color: '#8a6bbd', announce: 'first',
      },
      {
        key: 'F', slot: 3, name: 'Bênção Fúnebre', icon: 'heal', kind: 'heal', cooldown: 15, castTime: 0.28,
        desc: 'Recupera 26 de vida com um sussurro reconfortante.',
        heal: 26, vfx: 'heal', color: '#8a6bbd',
      },
    ],
  },

  skarmory: {
    id: 'skarmory',
    name: 'Skarmory',
    type: 'aco',
    maxHp: 104,
    speed: 8.9,
    jumpVel: 11.6,
    radius: 0.64,
    blurb: 'Lâmina alada. Voa baixo cortando tudo com as asas de aço e castiga à distância com penas-metralha.',
    stats: { velocidade: 5, ataque: 4, alcance: 3, vida: 3 },
    ai: { minRange: 3.0, maxRange: 7.5, hop: 0.08 },
    basic: {
      name: 'Corte de Asa',
      steps: [
        { damage: 6.8, reach: 2.9, arc: 2.0, lunge: 1.1, hitTime: 0.09, dur: 0.3, knockback: 1.8, stun: 0.15, hitstop: 0.026 },
        { damage: 6.8, reach: 2.9, arc: 2.0, lunge: 1.1, hitTime: 0.09, dur: 0.3, knockback: 2.0, stun: 0.15, hitstop: 0.026 },
        { damage: 9.8, reach: 3.3, arc: 2.4, lunge: 1.8, hitTime: 0.14, dur: 0.46, knockback: 6.2, launch: 5.4, stun: 0.34, hitstop: 0.066, heavy: true, spin: true },
      ],
    },
    grab: {
      name: 'Broca de Aço', line: 'Skarmory prende o rival entre as asas e o corta em pleno voo.',
      damage: 32, color: '#b7b7ce', colors: ['#f4f5ff', '#b7b7ce', '#6e7088'], vfx: 'generic',
    },
    abilities: [
      {
        key: 'Q', slot: 0, name: 'Penas-Metralha', icon: 'dash', kind: 'projectile', cooldown: 3.0, castTime: 0.2,
        desc: 'Dispara penas de aço velozes que perseguem o alvo.',
        speed: 31, radius: 0.55, damage: 11, knockback: 4.0, stun: 0.22, life: 1.25, homing: 4.2,
        explosionRadius: 1.1, hitstop: 0.034, vfx: 'steel', color: '#b7b7ce', colors: ['#ffffff', '#b7b7ce', '#6e7088'],
      },
      {
        key: 'E', slot: 1, name: 'Voo Cortante', icon: 'slash', kind: 'dashStrike', cooldown: 6.2, castTime: 0,
        desc: 'Cruza a arena cortando com as asas de aço; interrompe canais.',
        distance: 7.2, duration: 0.26, radius: 2.1, damage: 17, knockback: 8.4, launch: 2.8, stun: 0.36,
        hitstop: 0.066, heavy: true, interrupt: true, iframes: 0.22, vfx: 'steel', color: '#b7b7ce',
        colors: ['#f4f5ff', '#b7b7ce', '#6e7088'],
      },
      {
        key: 'R', slot: 2, name: 'Chuva de Espinhos', icon: 'storm', kind: 'aoeTarget', cooldown: 14, castTime: 0.3,
        desc: 'Uma saraivada de penas de aço cai três vezes sobre o alvo; a última lança para cima.',
        radius: 4.3, range: 21, delay: 0.56, pulses: 3, interval: 0.3, damage: 8.5, knockback: 2.2,
        launchLast: 4.8, stun: 0.16, hitstop: 0.03, heavyLast: true, interruptLast: true,
        vfx: 'generic', color: '#b7b7ce', announce: 'first',
      },
      {
        key: 'F', slot: 3, name: 'Plumagem Blindada', icon: 'speed', kind: 'buff', cooldown: 10, castTime: 0.2,
        desc: 'Endurece as penas: +28% de velocidade por 4,5s e recarrega o dash.',
        speedMult: 1.28, duration: 4.5, dashReset: true, vfx: 'aura', color: '#b7b7ce',
      },
    ],
  },

  magmortar: {
    id: 'magmortar',
    name: 'Magmortar',
    type: 'fogo',
    maxHp: 108,
    speed: 7.5,
    jumpVel: 10.6,
    radius: 0.72,
    blurb: 'Artilharia ambulante. Bombardeia de longe com bolas de fogo, colunas de magma e um hálito incandescente.',
    stats: { velocidade: 2, ataque: 5, alcance: 5, vida: 3 },
    ai: { minRange: 5.2, maxRange: 10.2, hop: 0.03 },
    basic: {
      name: 'Golpes Incandescentes',
      steps: [
        { damage: 7.5, reach: 3.0, arc: 2.0, lunge: 1.0, hitTime: 0.12, dur: 0.36, knockback: 2.0, stun: 0.17, hitstop: 0.03 },
        { damage: 7.5, reach: 3.0, arc: 2.0, lunge: 1.0, hitTime: 0.12, dur: 0.36, knockback: 2.2, stun: 0.17, hitstop: 0.03 },
        { damage: 11.2, reach: 3.5, arc: 2.4, lunge: 1.5, hitTime: 0.18, dur: 0.56, knockback: 6.8, launch: 5.6, stun: 0.38, hitstop: 0.074, heavy: true, spin: true },
      ],
    },
    grab: {
      name: 'Fornalha Viva', line: 'Magmortar aquece o rival nas mãos em brasa e o arremessa envolto em fogo.',
      damage: 34, color: '#ff6b2c', colors: ['#fff1a8', '#ff9a2e', '#ff3b1f'], vfx: 'fire',
    },
    abilities: [
      {
        key: 'Q', slot: 0, name: 'Bala de Fogo', icon: 'fire', kind: 'projectile', cooldown: 3.0, castTime: 0.24,
        desc: 'Dispara uma bola de fogo que explode ao acertar o alvo.',
        speed: 25, radius: 0.66, damage: 13, knockback: 4.6, stun: 0.24, life: 1.5, homing: 2.6,
        explosionRadius: 1.85, hitstop: 0.04, vfx: 'fire', color: '#ff6b2c', colors: ['#fff1a8', '#ff9a2e', '#ff3b1f'],
      },
      {
        key: 'E', slot: 1, name: 'Investida Flamejante', icon: 'flame', kind: 'dashStrike', cooldown: 7, castTime: 0,
        desc: 'Avança envolto em chamas, atravessando e interrompendo o rival.',
        distance: 5.8, duration: 0.3, radius: 2.2, damage: 18, knockback: 8.6, launch: 3.0, stun: 0.38,
        hitstop: 0.07, heavy: true, interrupt: true, iframes: 0.16, vfx: 'fireSlash', color: '#ff6b2c',
        colors: ['#fff1a8', '#ff9a2e', '#ff3b1f'],
      },
      {
        key: 'R', slot: 2, name: 'Coluna de Magma', icon: 'burst', kind: 'aoeTarget', cooldown: 15.5, castTime: 0.36,
        desc: 'Ergue uma coluna de magma devastadora sob o alvo.',
        radius: 5.0, range: 22, delay: 0.74, pulses: 1, interval: 0.5, damage: 29, knockback: 9.2,
        launchLast: 7.0, stun: 0.44, hitstop: 0.1, heavyLast: true, interruptLast: true,
        vfx: 'firePillar', color: '#ff5a1f', announce: 'first',
      },
      {
        key: 'F', slot: 3, name: 'Fogo Interior', icon: 'flame', kind: 'buff', cooldown: 10.5, castTime: 0.24,
        desc: 'Acende a fornalha interna: +35% de dano por 5s e recupera 10 de vida.',
        damageMult: 1.35, speedMult: 1, duration: 5, heal: 10, vfx: 'flameAura', color: '#ffb347',
      },
    ],
  },

  feraligatr: {
    id: 'feraligatr',
    name: 'Feraligatr',
    type: 'agua',
    maxHp: 118,
    speed: 7.9,
    jumpVel: 10.8,
    radius: 0.68,
    blurb: 'Predador das águas. Morde, empurra com jatos e varre a arena com um jorro torrencial.',
    stats: { velocidade: 3, ataque: 5, alcance: 4, vida: 4 },
    ai: { minRange: 3.8, maxRange: 9.2, hop: 0.04 },
    basic: {
      name: 'Mandíbula de Aço',
      steps: [
        { damage: 7.8, reach: 3.0, arc: 2.0, lunge: 1.1, hitTime: 0.12, dur: 0.36, knockback: 2.1, stun: 0.17, hitstop: 0.03 },
        { damage: 7.8, reach: 3.0, arc: 2.0, lunge: 1.1, hitTime: 0.12, dur: 0.36, knockback: 2.3, stun: 0.17, hitstop: 0.03 },
        { damage: 11.5, reach: 3.5, arc: 2.4, lunge: 1.6, hitTime: 0.17, dur: 0.54, knockback: 6.8, launch: 5.6, stun: 0.38, hitstop: 0.076, heavy: true, spin: true },
      ],
    },
    grab: {
      name: 'Rolo Compressor', line: 'Feraligatr morde, gira o rival como um jacaré e o arremessa longe.',
      damage: 35, color: '#38a8ff', colors: ['#e8fbff', '#54c2ff', '#1864d8'], vfx: 'water',
    },
    abilities: [
      {
        key: 'Q', slot: 0, name: 'Jato d\'Água', icon: 'water', kind: 'projectile', cooldown: 3.2, castTime: 0.22,
        desc: 'Projétil de água que empurra e reduz a velocidade do alvo.',
        speed: 27, radius: 0.64, damage: 11, knockback: 5.4, stun: 0.24, life: 1.3, homing: 3.4,
        explosionRadius: 1.35, hitstop: 0.036, vfx: 'water', color: '#38a8ff', colors: ['#e8fbff', '#54c2ff', '#1864d8'],
        slow: { mult: 0.62, dur: 1.5 },
      },
      {
        key: 'E', slot: 1, name: 'Mordida Aquática', icon: 'claw', kind: 'dashStrike', cooldown: 6.6, castTime: 0,
        desc: 'Avança como um torpedo e morde o rival, interrompendo canais.',
        distance: 6.4, duration: 0.26, radius: 2.2, damage: 18, knockback: 8.8, launch: 3.0, stun: 0.38,
        hitstop: 0.07, heavy: true, interrupt: true, iframes: 0.16, vfx: 'water', color: '#38a8ff',
        colors: ['#e8fbff', '#54c2ff', '#1864d8'],
      },
      {
        key: 'R', slot: 2, name: 'Jorro Torrencial', icon: 'beam', kind: 'beam', cooldown: 14.5, castTime: 0.1,
        desc: 'Feixe de água contínuo que persegue o alvo e termina num empurrão devastador.',
        range: 26, width: 2.2, duration: 1.2, chargeTime: 0.22, tickInterval: 0.2, tickDamage: 5.3,
        trackSpeed: 1.0, finalKnockback: 10.5, finalLaunch: 4.2, finalStun: 0.42, moveMult: 0.2,
        hitstop: 0.016, vfx: 'waterBeam', color: '#2e9bff', coreColor: '#e6f7ff', announce: 'first',
      },
      {
        key: 'F', slot: 3, name: 'Fúria do Jacaré', icon: 'burst', kind: 'buff', cooldown: 11, castTime: 0.22,
        desc: 'Ergue-se enfurecido: +25% de dano e +25% de velocidade por 4,5s; recarrega o dash.',
        speedMult: 1.25, damageMult: 1.25, duration: 4.5, dashReset: true, vfx: 'aura', color: '#38a8ff',
      },
    ],
  },

  cacturne: {
    id: 'cacturne',
    name: 'Cacturne',
    type: 'planta',
    maxHp: 106,
    speed: 7.8,
    jumpVel: 10.8,
    radius: 0.66,
    blurb: 'Espantalho do deserto. Açoita de longe, drena energia com espinhos e floresce na resistência.',
    stats: { velocidade: 2, ataque: 4, alcance: 5, vida: 3 },
    ai: { minRange: 6.0, maxRange: 10.5, hop: 0.04 },
    basic: {
      name: 'Espinhos Rasteiros',
      steps: [
        { damage: 7.0, reach: 3.2, arc: 2.2, lunge: 0.9, hitTime: 0.12, dur: 0.36, knockback: 1.8, stun: 0.17, hitstop: 0.026 },
        { damage: 7.0, reach: 3.2, arc: 2.2, lunge: 0.9, hitTime: 0.12, dur: 0.36, knockback: 2.0, stun: 0.17, hitstop: 0.026 },
        { damage: 10.5, reach: 3.6, arc: 2.6, lunge: 1.5, hitTime: 0.17, dur: 0.54, knockback: 6.4, launch: 5.4, stun: 0.36, hitstop: 0.07, heavy: true, spin: true },
      ],
    },
    grab: {
      name: 'Abraço de Espinhos', line: 'Cacturne prende o rival nos espinhos e o arremessa contra o chão.',
      damage: 31, color: '#4fd46b', colors: ['#eaffd0', '#7be36a', '#1d8f4a'], vfx: 'vine',
    },
    abilities: [
      {
        key: 'Q', slot: 0, name: 'Chicote de Espinhos', icon: 'vine', kind: 'meleeArc', cooldown: 3.6, castTime: 0.24,
        desc: 'Açoite longo em cone que puxa o rival para perto.',
        range: 7, halfAngle: 0.6, damage: 11.5, knockback: 2.2, pull: 1.9, stun: 0.24,
        hitstop: 0.036, interrupt: true, color: '#4fd46b',
      },
      {
        key: 'E', slot: 1, name: 'Espinhos Sanguessugas', icon: 'seed', kind: 'drainProjectile', cooldown: 7.5, castTime: 0.26,
        desc: 'Dispara um espinho teleguiado que causa dano e cura Cacturne.',
        speed: 19, radius: 0.6, damage: 13, knockback: 2.6, stun: 0.2, life: 1.9, homing: 4.2,
        explosionRadius: 1.25, drain: 10, hitstop: 0.036, interrupt: true, vfx: 'seed', color: '#7be36a',
        colors: ['#f0ffd0', '#7be36a', '#1d8f4a'],
      },
      {
        key: 'R', slot: 2, name: 'Tempestade de Espinhos', icon: 'storm', kind: 'aoeTarget', cooldown: 14, castTime: 0.3,
        desc: 'Espinhos caem três vezes sobre a área do alvo; a última onda lança para cima.',
        radius: 4.8, range: 20, delay: 0.58, pulses: 3, interval: 0.34, damage: 8.5, knockback: 2.0,
        launchLast: 4.6, stun: 0.18, hitstop: 0.03, heavyLast: true, interruptLast: true,
        vfx: 'generic', color: '#4fd46b', announce: 'first',
      },
      {
        key: 'F', slot: 3, name: 'Fotossíntese', icon: 'heal', kind: 'heal', cooldown: 13, castTime: 0.26,
        desc: 'Absorve a luz da arena e recupera 18 de vida.',
        heal: 18, vfx: 'heal', color: '#86ff70',
      },
    ],
  },

  elekid: {
    id: 'elekid',
    name: 'Elekid',
    type: 'eletrico',
    maxHp: 96,
    speed: 8.9,
    jumpVel: 11.7,
    radius: 0.54,
    blurb: 'Pequeno e elétrico. Corre mais que todo mundo e dispara choques até de mais.',
    stats: { velocidade: 5, ataque: 3, alcance: 4, vida: 2 },
    ai: { minRange: 3.0, maxRange: 7.2, hop: 0.1 },
    basic: {
      name: 'Faísca Veloz',
      steps: [
        { damage: 5.8, reach: 2.6, arc: 1.9, lunge: 1.1, hitTime: 0.09, dur: 0.28, knockback: 1.5, stun: 0.14, hitstop: 0.022 },
        { damage: 5.8, reach: 2.6, arc: 1.9, lunge: 1.1, hitTime: 0.09, dur: 0.28, knockback: 1.7, stun: 0.14, hitstop: 0.022 },
        { damage: 8.8, reach: 3.0, arc: 2.3, lunge: 1.8, hitTime: 0.14, dur: 0.45, knockback: 5.6, launch: 5.4, stun: 0.33, hitstop: 0.062, heavy: true, spin: true },
      ],
    },
    grab: {
      name: 'Descarga em Cascata', line: 'Elekid agarra o rival, solta faíscas sem parar e o arremessa eletrizado.',
      damage: 28, color: '#ffd21c', colors: ['#fff7b0', '#ffd21c', '#7df9ff'], vfx: 'lightning',
    },
    abilities: [
      {
        key: 'Q', slot: 0, name: 'Choque Rápido', icon: 'bolt', kind: 'projectile', cooldown: 3.0, castTime: 0.18,
        desc: 'Faísca veloz que persegue o alvo. Ótima para abrir combo.',
        speed: 33, radius: 0.5, damage: 10, knockback: 3.0, stun: 0.2, life: 1.05, homing: 5.2,
        explosionRadius: 0.9, hitstop: 0.03, vfx: 'lightning', color: '#ffd21c', colors: ['#fff7b0', '#ffd21c', '#7df9ff'],
      },
      {
        key: 'E', slot: 1, name: 'Investida Elétrica', icon: 'dash', kind: 'dashStrike', cooldown: 5.8, castTime: 0,
        desc: 'Avanço relâmpago que atravessa o rival e interrompe canais.',
        distance: 6.0, duration: 0.22, radius: 1.9, damage: 15, knockback: 7.6, launch: 2.6, stun: 0.34,
        hitstop: 0.058, heavy: true, interrupt: true, iframes: 0.24, vfx: 'lightning', color: '#ffd21c',
        colors: ['#fff7b0', '#ffd21c', '#7df9ff'],
      },
      {
        key: 'R', slot: 2, name: 'Raio Caçador', icon: 'storm', kind: 'aoeTarget', cooldown: 13.5, castTime: 0.28,
        desc: 'Dois raios caem sobre o alvo; o segundo o lança para cima.',
        radius: 3.3, range: 22, delay: 0.4, pulses: 2, interval: 0.32, damage: 9.2, knockback: 2.0,
        launchLast: 4.6, stun: 0.16, hitstop: 0.03, heavyLast: true, interruptLast: true,
        vfx: 'lightningStorm', color: '#ffd21c', announce: 'first',
      },
      {
        key: 'F', slot: 3, name: 'Pilha Recarregada', icon: 'speed', kind: 'buff', cooldown: 10, castTime: 0.18,
        desc: 'Carrega as bochechas: +35% de velocidade e +20% de dano por 4,2s; recarrega o dash.',
        speedMult: 1.35, damageMult: 1.2, duration: 4.2, dashReset: true, vfx: 'aura', color: '#ffd21c',
      },
    ],
  },

  metagross: {
    id: 'metagross',
    name: 'Metagross',
    type: 'psiquico',
    maxHp: 126,
    speed: 7.6,
    jumpVel: 10.6,
    radius: 0.78,
    blurb: 'Computador de batalha em corpo de aço. Calcula cada golpe, dispara ondas psíquicas e esmaga com todo o seu peso.',
    stats: { velocidade: 2, ataque: 5, alcance: 4, vida: 5 },
    ai: { minRange: 4.2, maxRange: 9.5, hop: 0.03 },
    basic: {
      name: 'Garras Mentais',
      steps: [
        { damage: 8.0, reach: 3.1, arc: 2.1, lunge: 1.0, hitTime: 0.13, dur: 0.38, knockback: 2.2, stun: 0.18, hitstop: 0.032 },
        { damage: 8.0, reach: 3.1, arc: 2.1, lunge: 1.0, hitTime: 0.13, dur: 0.38, knockback: 2.4, stun: 0.18, hitstop: 0.032 },
        { damage: 12.0, reach: 3.6, arc: 2.5, lunge: 1.6, hitTime: 0.19, dur: 0.58, knockback: 7.2, launch: 5.8, stun: 0.4, hitstop: 0.08, heavy: true, spin: true },
      ],
    },
    grab: {
      name: 'Compressão Psíquica', line: 'Metagross prende o rival com a mente, fecha as quatro garras e o arremessa.',
      damage: 36, color: '#f95587', colors: ['#ffe0ea', '#f95587', '#a0224c'], vfx: 'generic',
    },
    abilities: [
      {
        key: 'Q', slot: 0, name: 'Onda Psíquica', icon: 'burst', kind: 'projectile', cooldown: 3.2, castTime: 0.24,
        desc: 'Esfera telecinética que persegue o alvo e explode ao acertar.',
        speed: 24, radius: 0.7, damage: 12.5, knockback: 4.2, stun: 0.24, life: 1.5, homing: 3.6,
        explosionRadius: 1.7, hitstop: 0.038, vfx: 'generic', color: '#f95587', colors: ['#ffe0ea', '#f95587', '#a0224c'],
      },
      {
        key: 'E', slot: 1, name: 'Investida Meteórica', icon: 'dash', kind: 'dashStrike', cooldown: 6.8, castTime: 0,
        desc: 'Lança o corpo de aço para frente, esmagando e interrompendo o rival.',
        distance: 6.2, duration: 0.3, radius: 2.3, damage: 19, knockback: 9.0, launch: 3.0, stun: 0.42,
        hitstop: 0.076, heavy: true, interrupt: true, iframes: 0.12, vfx: 'steel', color: '#f95587',
        colors: ['#ffe0ea', '#f95587', '#a0224c'],
      },
      {
        key: 'R', slot: 2, name: 'Explosão Psíquica', icon: 'burst', kind: 'aoeTarget', cooldown: 15, castTime: 0.36,
        desc: 'Concentra energia e detona uma explosão psíquica na área do alvo.',
        radius: 5.0, range: 22, delay: 0.7, pulses: 1, interval: 0.5, damage: 28, knockback: 8.8,
        launchLast: 5.4, stun: 0.44, hitstop: 0.1, heavyLast: true, interruptLast: true,
        vfx: 'generic', color: '#f95587', announce: 'first',
      },
      {
        key: 'F', slot: 3, name: 'Cálculo Frio', icon: 'speed', kind: 'buff', cooldown: 11.5, castTime: 0.22,
        desc: 'Processa a luta em alta velocidade: +30% de dano e +15% de velocidade por 5s; recarrega o dash.',
        damageMult: 1.3, speedMult: 1.15, duration: 5, dashReset: true, vfx: 'aura', color: '#f95587',
      },
    ],
  },

  aurorus: {
    id: 'aurorus',
    name: 'Aurorus',
    type: 'gelo',
    maxHp: 122,
    speed: 7.0,
    jumpVel: 10.2,
    radius: 0.76,
    blurb: 'Gigante glacial de pescoço longo. Castiga de longe com gelo, avalanches e um raio congelante.',
    stats: { velocidade: 1, ataque: 4, alcance: 5, vida: 5 },
    ai: { minRange: 5.0, maxRange: 9.0, hop: 0.02 },
    basic: {
      name: 'Cauda Glacial',
      steps: [
        { damage: 7.8, reach: 3.2, arc: 2.2, lunge: 0.9, hitTime: 0.13, dur: 0.38, knockback: 2.1, stun: 0.18, hitstop: 0.03 },
        { damage: 7.8, reach: 3.2, arc: 2.2, lunge: 0.9, hitTime: 0.13, dur: 0.38, knockback: 2.3, stun: 0.18, hitstop: 0.03 },
        { damage: 11.2, reach: 3.7, arc: 2.6, lunge: 1.4, hitTime: 0.19, dur: 0.6, knockback: 7.0, launch: 5.6, stun: 0.4, hitstop: 0.08, heavy: true, spin: true },
      ],
    },
    grab: {
      name: 'Inverno Eterno', line: 'Aurorus envolve o rival em gelo e o arremessa numa avalanche.',
      damage: 35, color: '#96d9d6', colors: ['#f0fffe', '#96d9d6', '#3f8c8a'], vfx: 'generic',
    },
    abilities: [
      {
        key: 'Q', slot: 0, name: 'Rajada de Gelo', icon: 'snow', kind: 'projectile', cooldown: 3.2, castTime: 0.24,
        desc: 'Lança um cristal de gelo que explode ao acertar e congela a velocidade do alvo.',
        speed: 25, radius: 0.66, damage: 12, knockback: 4.0, stun: 0.24, life: 1.45, homing: 3.0,
        explosionRadius: 1.5, hitstop: 0.036, vfx: 'generic', color: '#96d9d6', colors: ['#f0fffe', '#96d9d6', '#3f8c8a'],
        slow: { mult: 0.58, dur: 1.8 },
      },
      {
        key: 'E', slot: 1, name: 'Avalanche', icon: 'burst', kind: 'aoeTarget', cooldown: 14, castTime: 0.34,
        desc: 'Duas ondas de gelo esmagam a área do alvo; a segunda lança para cima.',
        radius: 4.6, range: 20, delay: 0.68, pulses: 2, interval: 0.36, damage: 11.5, knockback: 3.6,
        launchLast: 5.2, stun: 0.28, hitstop: 0.06, heavyLast: true, interruptLast: true,
        vfx: 'generic', color: '#96d9d6', announce: 'first',
      },
      {
        key: 'R', slot: 2, name: 'Raio Congelante', icon: 'beam', kind: 'beam', cooldown: 15, castTime: 0.1,
        desc: 'Feixe de frio extremo que persegue o alvo e termina em explosão de gelo.',
        range: 28, width: 2.0, duration: 1.3, chargeTime: 0.32, tickInterval: 0.2, tickDamage: 5.0,
        trackSpeed: 1.1, finalKnockback: 9.5, finalLaunch: 3.6, finalStun: 0.46, moveMult: 0.16,
        hitstop: 0.016, vfx: 'waterBeam', color: '#96d9d6', coreColor: '#f2ffff', announce: 'first',
      },
      {
        key: 'F', slot: 3, name: 'Aurora Curativa', icon: 'heal', kind: 'heal', cooldown: 14, castTime: 0.28,
        desc: 'Sob uma aurora gelada, recupera 26 de vida.',
        heal: 26, vfx: 'heal', color: '#96d9d6',
      },
    ],
  },

  salamence: {
    id: 'salamence',
    name: 'Salamence',
    type: 'dragao',
    maxHp: 112,
    speed: 8.6,
    jumpVel: 11.8,
    radius: 0.74,
    blurb: 'Dragão impetuoso. Encurta distância num voo rasante, cospe fogo de dragão e devasta de perto.',
    stats: { velocidade: 4, ataque: 5, alcance: 4, vida: 3 },
    ai: { minRange: 3.6, maxRange: 8.6, hop: 0.06 },
    basic: {
      name: 'Garras do Dragão',
      steps: [
        { damage: 7.8, reach: 3.0, arc: 2.0, lunge: 1.1, hitTime: 0.11, dur: 0.34, knockback: 2.0, stun: 0.16, hitstop: 0.028 },
        { damage: 7.8, reach: 3.0, arc: 2.0, lunge: 1.1, hitTime: 0.11, dur: 0.34, knockback: 2.2, stun: 0.16, hitstop: 0.028 },
        { damage: 11.5, reach: 3.5, arc: 2.4, lunge: 1.7, hitTime: 0.16, dur: 0.52, knockback: 6.8, launch: 5.8, stun: 0.37, hitstop: 0.074, heavy: true, spin: true },
      ],
    },
    grab: {
      name: 'Fúria do Dragão', line: 'Salamence agarra o rival, sobe pelos ares e o desce em disparada.',
      damage: 35, color: '#7a4bff', colors: ['#efe6ff', '#7a4bff', '#3a188f'], vfx: 'generic',
    },
    abilities: [
      {
        key: 'Q', slot: 0, name: 'Presas de Dragão', icon: 'slash', kind: 'dashStrike', cooldown: 6.2, castTime: 0,
        desc: 'Mergulha com as presas e garras à frente, atravessando e interrompendo o rival.',
        distance: 7.2, duration: 0.26, radius: 2.2, damage: 19, knockback: 8.6, launch: 3.2, stun: 0.38,
        hitstop: 0.07, heavy: true, interrupt: true, iframes: 0.18, vfx: 'generic', color: '#7a4bff',
        colors: ['#efe6ff', '#7a4bff', '#3a188f'],
      },
      {
        key: 'E', slot: 1, name: 'Sopro do Dragão', icon: 'flame', kind: 'projectile', cooldown: 3.4, castTime: 0.26,
        desc: 'Cospe uma bola de fogo de dragão que persegue o alvo e explode ao acertar.',
        speed: 24, radius: 0.72, damage: 14, knockback: 4.8, stun: 0.26, life: 1.5, homing: 2.8,
        explosionRadius: 2.0, hitstop: 0.044, vfx: 'fire', color: '#7a4bff', colors: ['#efe6ff', '#7a4bff', '#3a188f'],
      },
      {
        key: 'R', slot: 2, name: 'Ira do Dragão', icon: 'burst', kind: 'aoeTarget', cooldown: 15.5, castTime: 0.36,
        desc: 'Cai como um meteoro sobre o alvo, devastando a área.',
        radius: 5.2, range: 20, delay: 0.7, pulses: 1, interval: 0.5, damage: 30, knockback: 9.8,
        launchLast: 7.2, stun: 0.46, hitstop: 0.1, heavyLast: true, interruptLast: true,
        vfx: 'generic', color: '#7a4bff', announce: 'first',
      },
      {
        key: 'F', slot: 3, name: 'Asas do Dragão', icon: 'speed', kind: 'buff', cooldown: 11, castTime: 0.2,
        desc: 'Abre as asas: +40% de velocidade por 4,5s e recarrega o dash.',
        speedMult: 1.4, duration: 4.5, dashReset: true, vfx: 'aura', color: '#c5a9ff',
      },
    ],
  },

  houndoom: {
    id: 'houndoom',
    name: 'Houndoom',
    type: 'sombrio',
    maxHp: 104,
    speed: 9.1,
    jumpVel: 11.3,
    radius: 0.64,
    blurb: 'Caçador rápido e implacável. Persegue com chamas sombrias, morde e desaparece antes do troco.',
    stats: { velocidade: 5, ataque: 4, alcance: 4, vida: 3 },
    ai: { minRange: 3.4, maxRange: 8.0, hop: 0.08 },
    basic: {
      name: 'Mordidas Ardentes',
      steps: [
        { damage: 6.8, reach: 2.9, arc: 1.9, lunge: 1.1, hitTime: 0.1, dur: 0.31, knockback: 1.8, stun: 0.15, hitstop: 0.026 },
        { damage: 6.8, reach: 2.9, arc: 1.9, lunge: 1.1, hitTime: 0.1, dur: 0.31, knockback: 2.0, stun: 0.15, hitstop: 0.026 },
        { damage: 9.8, reach: 3.3, arc: 2.3, lunge: 1.8, hitTime: 0.15, dur: 0.48, knockback: 6.2, launch: 5.6, stun: 0.35, hitstop: 0.066, heavy: true, spin: true },
      ],
    },
    grab: {
      name: 'Cerco de Fogo Negro', line: 'Houndoom cerca o rival em chamas negras e o arrasta até o arremesso final.',
      damage: 32, color: '#9a7660', colors: ['#ffe1c4', '#c98a5e', '#3a2218'], vfx: 'fire',
    },
    abilities: [
      {
        key: 'Q', slot: 0, name: 'Lança-Chamas Sombrio', icon: 'fire', kind: 'projectile', cooldown: 3.0, castTime: 0.22,
        desc: 'Cospe uma bola de fogo sombrio que persegue o alvo.',
        speed: 28, radius: 0.6, damage: 12, knockback: 4.0, stun: 0.22, life: 1.35, homing: 3.6,
        explosionRadius: 1.45, hitstop: 0.036, vfx: 'fire', color: '#b86a3c', colors: ['#ffe1c4', '#e08a4a', '#3a2218'],
      },
      {
        key: 'E', slot: 1, name: 'Mordida Sombria', icon: 'claw', kind: 'dashStrike', cooldown: 5.8, castTime: 0,
        desc: 'Salta como uma sombra e morde o rival, interrompendo canais.',
        distance: 6.8, duration: 0.24, radius: 2.0, damage: 17, knockback: 8.2, launch: 2.8, stun: 0.36,
        hitstop: 0.064, heavy: true, interrupt: true, iframes: 0.24, vfx: 'generic', color: '#9a7660',
        colors: ['#ffe1c4', '#c98a5e', '#3a2218'],
      },
      {
        key: 'R', slot: 2, name: 'Fogo Fátuo', icon: 'flame', kind: 'aoeTarget', cooldown: 14, castTime: 0.3,
        desc: 'Chamas sombrias irrompem duas vezes sob o alvo; a segunda explosão lança para cima.',
        radius: 4.6, range: 20, delay: 0.6, pulses: 2, interval: 0.34, damage: 12.5, knockback: 3.8,
        launchLast: 5.2, stun: 0.3, hitstop: 0.06, heavyLast: true, interruptLast: true,
        vfx: 'generic', color: '#b86a3c', announce: 'first',
      },
      {
        key: 'F', slot: 3, name: 'Instinto de Caça', icon: 'speed', kind: 'buff', cooldown: 10.5, castTime: 0.2,
        desc: 'Acelera a caçada: +35% de velocidade e +15% de dano por 4,4s; recarrega o dash.',
        speedMult: 1.35, damageMult: 1.15, duration: 4.4, dashReset: true, vfx: 'aura', color: '#c98a5e',
      },
    ],
  },

  umbreon: {
    id: 'umbreon',
    name: 'Umbreon',
    type: 'sombrio',
    maxHp: 106,
    speed: 8.2,
    jumpVel: 10.9,
    radius: 0.62,
    blurb: 'Predador lunar veloz e resistente. Pressiona com sombras, contra-ataca e usa a escuridão para recuperar fôlego.',
    stats: { velocidade: 4, ataque: 4, alcance: 3, vida: 4 },
    ai: { minRange: 2.5, maxRange: 6.2, hop: 0.06 },
    basic: {
      name: 'Golpes da Lua Negra',
      steps: [
        { damage: 7.0, reach: 2.8, arc: 2.0, lunge: 1.1, hitTime: 0.10, dur: 0.32, knockback: 1.8, stun: 0.16, hitstop: 0.025 },
        { damage: 7.2, reach: 2.8, arc: 2.0, lunge: 1.1, hitTime: 0.10, dur: 0.32, knockback: 2.0, stun: 0.16, hitstop: 0.025 },
        { damage: 11.5, reach: 3.2, arc: 2.4, lunge: 1.7, hitTime: 0.16, dur: 0.52, knockback: 7.0, launch: 5.2, stun: 0.36, hitstop: 0.072, heavy: true, spin: true },
      ],
    },
    grab: {
      name: 'Cerco Lunar', line: 'Umbreon prende o rival na noite escura e o arremessa com uma investida sombria.',
      damage: 31, color: '#b8a4ff', colors: ['#eee8ff', '#9b75ff', '#32195f'], vfx: 'generic',
    },
    abilities: [
      {
        key: 'Q', slot: 0, name: 'Orbe Sombria', icon: 'vortex', kind: 'projectile', cooldown: 3.4, castTime: 0.22,
        desc: 'Dispara uma esfera de energia sombria que persegue e atinge o alvo.',
        speed: 26, radius: 0.58, damage: 12, knockback: 3.5, stun: 0.24, life: 1.35, homing: 4.2,
        explosionRadius: 1.25, hitstop: 0.04, vfx: 'generic', color: '#9b75ff', colors: ['#eee8ff', '#9b75ff', '#32195f'],
      },
      {
        key: 'E', slot: 1, name: 'Investida Noturna', icon: 'speed', kind: 'dashStrike', cooldown: 6.2, castTime: 0,
        desc: 'Cruza a arena em uma investida veloz envolta pela escuridão.',
        distance: 5.8, duration: 0.24, radius: 1.9, damage: 16, knockback: 7.8, launch: 2.6, stun: 0.34,
        hitstop: 0.06, heavy: true, interrupt: true, iframes: 0.22, vfx: 'generic', color: '#9b75ff', colors: ['#eee8ff', '#9b75ff', '#32195f'],
      },
      {
        key: 'R', slot: 2, name: 'Círculo Lunar', icon: 'burst', kind: 'aoeTarget', cooldown: 13.5, castTime: 0.32,
        desc: 'Cria uma área sombria sob o rival e ergue a última explosão.',
        radius: 4.2, range: 16, delay: 0.58, pulses: 3, interval: 0.28, damage: 9, knockback: 2.4,
        launchLast: 5.2, stun: 0.18, hitstop: 0.035, heavyLast: true, interruptLast: true,
        vfx: 'generic', color: '#9b75ff', announce: 'first',
      },
      {
        key: 'F', slot: 3, name: 'Sangue Frio', icon: 'speed', kind: 'buff', cooldown: 10, castTime: 0.2,
        desc: 'Aumenta velocidade em 35% e dano em 15% por 5 segundos.',
        speedMult: 1.35, damageMult: 1.15, duration: 5, dashReset: true, vfx: 'aura', color: '#9b75ff',
      },
    ],
  },

  granbull: {
    id: 'granbull',
    name: 'Granbull',
    type: 'fada',
    maxHp: 120,
    speed: 7.6,
    jumpVel: 10.7,
    radius: 0.7,
    blurb: 'Brutamontes de coração doce. Enorme e resistente, morde com presas encantadas e pisoteia quem chega perto.',
    stats: { velocidade: 2, ataque: 5, alcance: 2, vida: 5 },
    ai: { minRange: 2.4, maxRange: 5.6, hop: 0.04 },
    basic: {
      name: 'Presas Encantadas',
      steps: [
        { damage: 8.0, reach: 3.0, arc: 2.0, lunge: 1.0, hitTime: 0.12, dur: 0.36, knockback: 2.1, stun: 0.18, hitstop: 0.03 },
        { damage: 8.0, reach: 3.0, arc: 2.0, lunge: 1.0, hitTime: 0.12, dur: 0.36, knockback: 2.3, stun: 0.18, hitstop: 0.03 },
        { damage: 12.0, reach: 3.4, arc: 2.4, lunge: 1.6, hitTime: 0.18, dur: 0.56, knockback: 7.0, launch: 5.8, stun: 0.38, hitstop: 0.078, heavy: true, spin: true },
      ],
    },
    grab: {
      name: 'Abraço de Contos de Fada', line: 'Granbull esmaga o rival num abraço carinhoso - e o arremessa logo depois.',
      damage: 35, color: '#d685ad', colors: ['#fff0f6', '#d685ad', '#7a2f52'], vfx: 'generic',
    },
    abilities: [
      {
        key: 'Q', slot: 0, name: 'Presas Encantadas', icon: 'claw', kind: 'dashStrike', cooldown: 6.4, castTime: 0,
        desc: 'Avança de presas abertas, atravessando e interrompendo o rival.',
        distance: 5.8, duration: 0.26, radius: 2.1, damage: 17, knockback: 8.2, launch: 2.8, stun: 0.36,
        hitstop: 0.066, heavy: true, interrupt: true, iframes: 0.2, vfx: 'generic', color: '#d685ad',
        colors: ['#fff0f6', '#d685ad', '#7a2f52'],
      },
      {
        key: 'E', slot: 1, name: 'Sopro Feérico', icon: 'burst', kind: 'projectile', cooldown: 3.2, castTime: 0.24,
        desc: 'Sopra uma estrela feérica que persegue o alvo e explode ao acertar.',
        speed: 23, radius: 0.68, damage: 12, knockback: 3.8, stun: 0.26, life: 1.45, homing: 3.8,
        explosionRadius: 1.85, hitstop: 0.038, vfx: 'generic', color: '#d685ad', colors: ['#fff0f6', '#d685ad', '#7a2f52'],
      },
      {
        key: 'R', slot: 2, name: 'Pisotear', icon: 'burst', kind: 'aoeTarget', cooldown: 14.5, castTime: 0.34,
        desc: 'Um pisão tão forte que faz a arena tremer e lança o rival pelos ares.',
        radius: 4.8, range: 15, delay: 0.66, pulses: 1, interval: 0.5, damage: 26, knockback: 9.4,
        launchLast: 6.4, stun: 0.42, hitstop: 0.095, heavyLast: true, interruptLast: true,
        vfx: 'generic', color: '#d685ad', announce: 'first',
      },
      {
        key: 'F', slot: 3, name: 'Carinho Curativo', icon: 'heal', kind: 'heal', cooldown: 13.5, castTime: 0.28,
        desc: 'Um afago no próprio coração: recupera 28 de vida.',
        heal: 28, vfx: 'heal', color: '#d685ad',
      },
    ],
  },
};

export const CHARACTER_ORDER = [
  'pikachu', 'charmander', 'squirtle', 'bulbasaur',
  'ursaring', 'heracross', 'noctowl', 'croagunk', 'marowak', 'aggron', 'scizor', 'mismagius', 'skarmory',
  'magmortar', 'feraligatr', 'cacturne', 'elekid', 'metagross', 'aurorus', 'salamence', 'houndoom', 'granbull', 'umbreon',
];

// Arenas disponíveis (o cenário é escolhido no menu e aplicado em tempo real).
export const ARENAS = {
  estadio: { id: 'estadio', name: 'Estádio', desc: 'Coliseu lotado, com telão central, tochas, LEDs e torcida que reage à luta', color: '#8fb4ff', icon: 'stadium' },
  nave: { id: 'nave', name: 'Nave', desc: 'Convés panorâmico de uma nave estelar, com galáxias e planetas nas janelas', color: '#8f8cff', icon: 'ship' },
  floresta: { id: 'floresta', name: 'Floresta', desc: 'Santuário na mata fechada, com terraços, riacho e passarelas', color: '#8be889', icon: 'tree' },
  cidade: { id: 'cidade', name: 'Cidade', desc: 'Praça portuária em dia de sol, com vitrines, toldos, bonde e feira', color: '#ff8ed0', icon: 'city' },
  deserto: { id: 'deserto', name: 'Deserto', desc: 'Templo entre dunas e cactos, vigiado por quatro colossos de pedra', color: '#ffc46b', icon: 'desert' },
  neve: { id: 'neve', name: 'Neve', desc: 'Lago congelado diante de uma vila iluminada, sob a aurora', color: '#bfe6ff', icon: 'snow' },
  caverna: { id: 'caverna', name: 'Caverna', desc: 'Geodo com paredões em terraços, cascatas, lago e cristais acesos', color: '#c9a0ff', icon: 'cave' },
  praia: { id: 'praia', name: 'Praia', desc: 'Arquipélago de águas claras, com vilas de bangalôs, farol e veleiros', color: '#76d7e8', icon: 'water' },
};
export const ARENA_ORDER = ['estadio', 'nave', 'floresta', 'cidade', 'deserto', 'neve', 'caverna', 'praia'];

export const DEFAULT_SELECTION = { player: 'pikachu', rival: 'charmander', difficulty: 'normal', arena: 'estadio' };
