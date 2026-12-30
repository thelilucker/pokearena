import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { prepareInk, addInk } from './ink-outline.js';
import { autoRig, AUTO_RIGS } from './auto-rig.js';
import { CADENCE } from './gaits.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { CHARACTER_ORDER, HEIGHTS } from './config.js';
import { clamp } from './utils.js';
import { createBubbleMesh } from './models.js';
import { addFlames } from './flames.js';
import { applyNeutral } from './body-solver.js';
import { styleOf } from './styles.js';
import { buildBoneRig, animateBones, resetBoneRig } from './boneAnim.js';
import { toToonMaterial } from './world-anime.js';

// ---------------------------------------------------------------------------
// Modelos 3D reais (Pokémon 3D API — https://github.com/Pokemon-3D-api/assets)
// Arquivos em public/models/*.glb (Draco + WebP). Se o carregamento falhar,
// o jogo continua usando os modelos procedurais de models.js.
// ---------------------------------------------------------------------------

const BASE = import.meta.env.BASE_URL || '/';

// height = altura final em unidades do jogo (pés em y=0, olhando para +Z).
// rot = correção de orientação do arquivo (aplicada antes de medir/centralizar);
// yaw gira em torno do eixo Y depois de normalizado (para olhar para +Z);
// lift levanta o modelo do chão;
// body = arquétipo de corpo: 'biped' (padrão) ou 'quadruped'. Define qual
//   coreografia procedural o boneAnim.js usa (bípede ou quadPoses.js), com ou
//   sem clipes. Pode ficar aqui ou dentro de rig.body;
// postura, ritmo e braços de cada um ficam em styles.js;
// gait = jeito de se deslocar (gaits.js); airLift e airTilt = altura e
// inclinação do voo;
// pose = ossos ajustados manualmente (braços em T virados para baixo);
// rig  = ossos usados pela animação procedural (boneAnim.js) quando não há clipes.
// Os nomes dos ossos são os do esqueleto original do jogo (GFBMDL).
// Para adicionar um novo Pokémon: crie a entrada em public/models/<id>.glb,
// registre-o em CHARACTER_ORDER/CHARACTERS (config.js), declare `body` e, se
// ele não tiver clipes, o mapa `rig` com os ossos equivalentes (ver README).
const MODEL_DEFS = {
  pikachu: {
    file: 'pikachu.glb', height: 1.82, rot: [-Math.PI / 2, 0, 0], yaw: 0, lift: 0, gait: 'bound', body: 'biped', anims: {}, pose: [],
    rig: {
      spine: ['Spine1_19', 'Spine2_18'], hips: 'Hips_32', head: 'Head_9',
      armL: 'LArm_12', armR: 'RArm_16', foreL: 'LForeArm_11', foreR: 'RForeArm_15',
      handL: 'LHand_10', handR: 'RHand_14',
      thighL: 'LThigh_23', thighR: 'RThigh_27', shinL: 'LLeg_22', shinR: 'RLeg_26', footL: 'LFoot_21', footR: 'RFoot_25',
      tails: ['Tail1_30', 'Tail2_29', 'Tail3_28'],
      ears: ['LEar1_5', 'LEar2_3', 'LEar3_2', 'REar1_8', 'REar2_7', 'REar3_6'],
    },
  },
  charmander: {
    file: 'charmander.glb', height: 1.92, rot: [0, 0, 0], yaw: 0, lift: 0, body: 'biped', anims: {},
    rig: {
      spine: ['Spine1', 'Spine2'], hips: 'Hips', head: 'Head', neck: 'Neck', jaw: 'Jaw',
      armL: 'LArm', armR: 'RArm', foreL: 'LForeArm', foreR: 'RForeArm',
      handL: 'LHand', handR: 'RHand',
      thighL: 'LThigh', thighR: 'RThigh', shinL: 'LLeg', shinR: 'RLeg', footL: 'LFoot', footR: 'RFoot',
      tails: ['Tail1', 'Tail2', 'Tail3', 'Tail4', 'Tail5', 'Tail6'],
    },
  },
  squirtle: {
    file: 'squirtle.glb', height: 1.76, rot: [0, 0, 0], yaw: 0, lift: 0, body: 'biped', anims: {},
    pose: [['LArm', -42], ['RArm', 42]],
    // Squirtle não tem coluna separada do quadril: o tronco é o casco, então
    // a inclinação do corpo fica por conta dos quadris/pernas e da cabeça.
    rig: {
      spine: [], head: 'Head',
      armL: 'LArm', armR: 'RArm', foreL: 'LForeArm', foreR: 'RForeArm',
      handL: 'LHand', handR: 'RHand',
      thighL: 'LThigh', thighR: 'RThigh', shinL: 'LLeg', shinR: 'RLeg', footL: 'LFoot', footR: 'RFoot',
      tails: ['Tail1', 'Tail2', 'Tail3'],
    },
  },
  bulbasaur: {
    file: 'bulbasaur.glb', height: 1.66, rot: [0, 0, 0], yaw: 0, lift: 0, body: 'quadruped',
    anims: {}, gait: 'gallop',
    rig: {
      spine: ['Spine1_23', 'Spine2_49'], hips: 'Hips_8', head: 'Head_50', jaw: 'Jaw_52',
      armL: 'LArm_60', armR: 'RArm_66', foreL: 'LForeArm_61', foreR: 'RForeArm_67',
      handL: 'LHand_62', handR: 'RHand_68',
      thighL: 'LThigh_10', thighR: 'RThigh_16', shinL: 'LLeg_11', shinR: 'RLeg_17', footL: 'LFoot_12', footR: 'RFoot_18',
      tails: [],
      ears: ['LEar_54', 'REar_56'],
      feelers: [
        'LFeelerC01_26', 'LFeelerC02_27', 'LFeelerC03_28', 'LFeelerC04_29', 'LFeelerC05_30',
        'LFeelerC06_31', 'LFeelerC07_32', 'LFeelerC08_33', 'LFeelerC09_34', 'LFeelerC10_35',
        'RFeelerC01_37', 'RFeelerC02_38', 'RFeelerC03_39', 'RFeelerC04_40', 'RFeelerC05_41',
        'RFeelerC06_42', 'RFeelerC07_43', 'RFeelerC08_44', 'RFeelerC09_45', 'RFeelerC10_46',
      ],
    },
  },

  // -------------------------------------------------------------------------
  // Segunda geração (18 lutadores). Todos os arquivos já vêm com a frente para
  // +Z e o topo para +Y, então rot/yaw ficam neutros. Seis vêm sem esqueleto e
  // ganham um em auto-rig.js; o Feraligatr tem clipes + rig aditivo; os demais
  // usam rig procedural completo. (Os clipes de Scizor, Mismagius, Granbull e
  // Umbreon são vários golpes emendados num só, por isso não são usados.)
  // -------------------------------------------------------------------------

  // --- sem esqueleto no arquivo: ossos criados por auto-rig.js ---
  ursaring: {
    file: 'ursaring.glb', height: 2.12, rot: [0, 0, 0], yaw: 0, lift: 0, gait: 'heavy', body: 'biped', anims: {},
    autoRig: true,
    rig: {
      spine: ['Spine'], hips: 'Hips', head: 'Head',
      armL: 'LArm', armR: 'RArm', foreL: 'LForeArm', foreR: 'RForeArm', handL: 'LHand', handR: 'RHand',
      thighL: 'LThigh', thighR: 'RThigh', shinL: 'LLeg', shinR: 'RLeg', footL: 'LFoot', footR: 'RFoot',
      tails: ['Tail1'],
    },
  },
  croagunk: {
    file: 'croagunk.glb', height: 1.64, rot: [0, 0, 0], yaw: 0, lift: 0, body: 'biped', anims: {},
    autoRig: true,
    rig: {
      spine: ['Spine'], hips: 'Hips', head: 'Head',
      armL: 'LArm', armR: 'RArm', foreL: 'LForeArm', foreR: 'RForeArm', handL: 'LHand', handR: 'RHand',
      thighL: 'LThigh', thighR: 'RThigh', shinL: 'LLeg', shinR: 'RLeg', footL: 'LFoot', footR: 'RFoot',
      tails: [],
    },
  },
  skarmory: {
    file: 'skarmory.glb', height: 1.95, rot: [0, 0, 0], yaw: 0, lift: 0, gait: 'fly', airLift: 0.55, body: 'biped', anims: {},
    autoRig: true, pose: [['LArm', -14], ['RArm', 14]],
    rig: {
      spine: ['Spine'], hips: 'Hips', head: 'Head', neck: 'Neck',
      armL: 'LArm', armR: 'RArm', foreL: 'LForeArm', foreR: 'RForeArm', handL: 'LHand', handR: 'RHand',
      thighL: 'LThigh', thighR: 'RThigh', shinL: 'LLeg', shinR: 'RLeg', footL: 'LFoot', footR: 'RFoot',
      tails: ['Tail1'],
    },
  },
  magmortar: {
    file: 'magmortar.glb', height: 2.2, rot: [0, 0, 0], yaw: 0, lift: 0, gait: 'heavy', body: 'biped', anims: {},
    autoRig: true,
    rig: {
      spine: ['Spine'], hips: 'Hips', head: 'Head',
      armL: 'LArm', armR: 'RArm', foreL: 'LForeArm', foreR: 'RForeArm', handL: 'LHand', handR: 'RHand',
      thighL: 'LThigh', thighR: 'RThigh', shinL: 'LLeg', shinR: 'RLeg', footL: 'LFoot', footR: 'RFoot',
      tails: ['Tail1', 'Tail2'], ears: ['LFlame', 'RFlame'],
    },
  },
  elekid: {
    file: 'elekid.glb', height: 1.48, rot: [0, 0, 0], yaw: 0, lift: 0, gait: 'waddle', body: 'biped', anims: {},
    autoRig: true,
    rig: {
      spine: ['Spine'], hips: 'Hips', head: 'Head',
      armL: 'LArm', armR: 'RArm', foreL: 'LForeArm', foreR: 'RForeArm', handL: 'LHand', handR: 'RHand',
      thighL: 'LThigh', thighR: 'RThigh', shinL: 'LLeg', shinR: 'RLeg', footL: 'LFoot', footR: 'RFoot',
      tails: [], ears: ['LEar', 'REar'],
    },
  },
  salamence: {
    file: 'salamence.glb', height: 2.22, rot: [0, 0, 0], yaw: 0, lift: 0, gait: 'fly', airLift: 0.5, body: 'quadruped', anims: {},
    autoRig: true,
    rig: {
      spine: ['Spine'], hips: 'Hips', head: 'Head', neck: 'Neck',
      armL: 'LArm', armR: 'RArm', foreL: 'LForeArm', foreR: 'RForeArm', handL: 'LHand', handR: 'RHand',
      thighL: 'LThigh', thighR: 'RThigh', shinL: 'LLeg', shinR: 'RLeg', footL: 'LFoot', footR: 'RFoot',
      tails: ['Tail1', 'Tail2', 'Tail3'], wings: ['LWing', 'RWing', 'LWingB', 'RWingB'],
    },
  },

  // --- com clipes + camada aditiva de ossos ---
  feraligatr: {
    file: 'feraligatr.glb', height: 2.25, rot: [0, 0, 0], yaw: 0, lift: 0, gait: 'heavy', body: 'biped', anims: {},
    rig: {
      spine: ['spine_01_94', 'spine_02_93'], hips: 'hips_107', neck: 'neck_76', head: 'head_75', jaw: 'jaw_2',
      armL: 'left_arm_01_83', armR: 'right_arm_01_91', foreL: 'left_arm_02_82', foreR: 'right_arm_02_90',
      handL: 'left_hand_81', handR: 'right_hand_89',
      thighL: 'left_leg_01_98', thighR: 'right_leg_01_102', shinL: 'left_leg_02_97', shinR: 'right_leg_02_101',
      footL: 'left_foot_96', footR: 'right_foot_100',
      tails: ['tail_01_106', 'tail_02_105', 'tail_03_104', 'tail_04_103'],
    },
  },
  scizor: {
    file: 'scizor.glb', height: 2.02, rot: [0, 0, 0], yaw: 0, lift: 0, gait: 'hover', airLift: 0.3, body: 'biped',
    anims: {},
    rig: {
      spine: ['Spine_22'], hips: 'Waist_36', neck: 'Neck_3', head: 'Head_2',
      armL: 'LArm_7', armR: 'RArm_13', foreL: 'LForeArm_6', foreR: 'RForeArm_12',
      handL: 'LHand_5', handR: 'RHand_11',
      thighL: 'LThigh_27', thighR: 'RThigh_33', shinL: 'LLeg_26', shinR: 'RLeg_32',
      footL: 'LFoot_25', footR: 'RFoot_31',
      tails: [],
      feelers: ['LFeelerA_16', 'LFeelerB_17', 'RFeelerA_19', 'RFeelerB_20'],
    },
  },
  mismagius: {
    file: 'mismagius.glb', height: 1.95, rot: [0, 0, 0], yaw: 0, lift: 0.2, hover: true, gait: 'hover', airLift: 0.05, airTilt: 0.14, body: 'biped',
    anims: {},
    rig: {
      spine: ['Waist_55'], hips: 'Hips_54', head: 'Head_10',
      armL: 'LArm_15', armR: 'RArm_20', foreL: 'LForeArm_14', foreR: 'RForeArm_19',
      handL: 'LHand_13', handR: 'RHand_18',
      tails: ['Tail1_53', 'Tail2_52'],
      feelers: [
        'FeelerA1_3', 'FeelerA2_2', 'FeelerB_4', 'FeelerC_5', 'LFeelerD_6', 'RFeelerD_7',
        'LFeelerE_22', 'RFeelerE_23', 'FeelerE1_24', 'FeelerE2_21',
        'LFeelerF1_27', 'LFeelerF2_26', 'LFeelerF3_25', 'RFeelerF1_30', 'RFeelerF2_29', 'RFeelerF3_28',
        'LFeelerG1_33', 'LFeelerG2_32', 'LFeelerG3_31', 'RFeelerG1_36', 'RFeelerG2_35', 'RFeelerG3_34',
        'LFeelerH1_39', 'LFeelerH2_38', 'LFeelerH3_37', 'RFeelerH1_42', 'RFeelerH2_41', 'RFeelerH3_40',
        'LFeelerI_8', 'RFeelerI_9',
        'LFeelerI1_45', 'LFeelerI2_44', 'LFeelerI3_43', 'RFeelerI1_48', 'RFeelerI2_47', 'RFeelerI3_46',
        'FeelerJ1_51', 'FeelerJ2_50', 'FeelerJ3_49',
      ],
    },
  },
  granbull: {
    file: 'granbull.glb', height: 1.86, rot: [0, 0, 0], yaw: 0, lift: 0, body: 'biped',
    anims: {},
    rig: {
      spine: ['Spine'], hips: 'Hips', neck: 'Neck', head: 'Head', jaw: 'Jaw',
      armL: 'LArm', armR: 'RArm', foreL: 'LForeArm', foreR: 'RForeArm', handL: 'LHand', handR: 'RHand',
      thighL: 'LThigh', thighR: 'RThigh', shinL: 'LLeg', shinR: 'RLeg', footL: 'LFoot', footR: 'RFoot',
      tails: ['Tail1', 'Tail2'], ears: ['LEar1', 'LEar2', 'REar1', 'REar2'], feelers: ['LFeeler', 'RFeeler'],
    },
  },

  // --- com esqueleto, sem clipes: rig procedural ---
  heracross: {
    file: 'heracross.glb', height: 1.96, rot: [0, 0, 0], yaw: 0, lift: 0, gait: 'heavy', body: 'biped', anims: {},
    rig: {
      spine: ['Spine'], hips: 'Hips', head: 'Head',
      armL: 'LArm', armR: 'RArm', foreL: 'LForeArm', foreR: 'RForeArm', handL: 'LHand', handR: 'RHand',
      thighL: 'LThigh', thighR: 'RThigh', shinL: 'LLeg', shinR: 'RLeg', footL: 'LFoot', footR: 'RFoot',
      tails: [], ears: ['Hair'],
      feelers: ['LFeelerA1', 'LFeelerA2', 'LFeelerB', 'LFeelerC', 'RFeelerA1', 'RFeelerA2', 'RFeelerB', 'RFeelerC'],
    },
  },
  noctowl: {
    file: 'noctowl.glb', height: 1.78, rot: [0, 0, 0], yaw: 0, lift: 0, gait: 'fly', airLift: 0.75, body: 'biped', anims: {},
    pose: [['LArm_049', -58], ['RArm_080', 58]],
    rig: {
      spine: ['Spine1_086', 'Spine2_085'], hips: 'Hips_038', neck: 'Neck_069', head: 'Head_068', jaw: 'LowerBeak_065',
      armL: 'LArm_049', armR: 'RArm_080', foreL: 'LForeArm_048', foreR: 'RForeArm_079',
      handL: 'LHandA_047', handR: 'RHandA_078',
      thighL: 'LThigh_017', thighR: 'RThigh_034', shinL: 'LLeg_016', shinR: 'RLeg_033',
      footL: 'LFoot_015', footR: 'RFoot_032',
      tails: ['Tail1_037', 'Tail2_036'],
      ears: ['LFeeler1_059', 'LFeeler2_058', 'LFeeler3_057', 'RFeeler1_063', 'RFeeler2_062', 'RFeeler3_061'],
      feelers: ['FeelerA_031', 'LFeelerA_043', 'LFeelerB_045', 'LFeelerC_041', 'RFeelerA_074', 'RFeelerB_076', 'RFeelerC_072'],
    },
  },
  marowak: {
    file: 'marowak.glb', height: 1.82, rot: [0, 0, 0], yaw: 0, lift: 0, body: 'biped', anims: {},
    rig: {
      spine: ['Spine1', 'Spine2'], hips: 'Hips', head: 'Head', jaw: 'Jaw',
      armL: 'LArm', armR: 'RArm', foreL: 'LForeArm', foreR: 'RForeArm', handL: 'LHand', handR: 'RHand',
      thighL: 'LThigh', thighR: 'RThigh', shinL: 'LLeg', shinR: 'RLeg', footL: 'LFoot', footR: 'RFoot',
      tails: ['Tail1', 'Tail2', 'Tail3'],
    },
  },
  aggron: {
    file: 'aggron.glb', height: 2.18, rot: [0, 0, 0], yaw: 0, lift: 0, gait: 'heavy', body: 'biped', anims: {},
    rig: {
      spine: ['Spine1', 'Spine2'], hips: 'Hips', neck: 'Neck', head: 'Head', jaw: 'Jaw',
      armL: 'LArm', armR: 'RArm', foreL: 'LForeArm', foreR: 'RForeArm', handL: 'LHand', handR: 'RHand',
      thighL: 'LThigh', thighR: 'RThigh', shinL: 'LLeg', shinR: 'RLeg', footL: 'LFoot', footR: 'RFoot',
      tails: ['Tail1', 'Tail2', 'Tail3', 'Tail4'], ears: ['Feeler1', 'Feeler2'],
    },
  },
  cacturne: {
    file: 'cacturne.glb', height: 2.02, rot: [0, 0, 0], yaw: 0, lift: 0, gait: 'heavy', body: 'biped', anims: {},
    rig: {
      spine: ['Spine1', 'Spine2'], hips: 'Hips', neck: 'Neck', head: 'Head', jaw: 'JawA',
      armL: 'LArm', armR: 'RArm', foreL: 'LForeArm', foreR: 'RForeArm', handL: 'LHand', handR: 'RHand',
      thighL: 'LThigh', thighR: 'RThigh', shinL: 'LLeg', shinR: 'RLeg', footL: 'LFoot', footR: 'RFoot',
      tails: [],
      ears: ['HairA1', 'HairA2', 'HairB1', 'HairB2', 'HairB3', 'HairC1', 'HairC2', 'HairC3'],
      feelers: ['LHair1', 'LHair2', 'LHair3', 'RHair1', 'RHair2', 'RHair3'],
    },
  },
  metagross: {
    file: 'metagross.glb', height: 2.06, rot: [0, 0, 0], yaw: 0, lift: 0, gait: 'hover', airLift: 0.35, airTilt: 0.1, body: 'quadruped', anims: {},
    rig: {
      spine: [], hips: 'Waist', jaw: 'Jaw',
      armL: 'LArm', armR: 'RArm', foreL: 'LForeArm', foreR: 'RForeArm', handL: 'LHand', handR: 'RHand',
      thighL: 'LThigh', thighR: 'RThigh', shinL: 'LLeg', shinR: 'RLeg', footL: 'LFoot', footR: 'RFoot',
      tails: [],
      feelers: [
        'LFeelerA', 'LFeelerB1', 'LFeelerB2', 'LFeelerB3', 'LFeelerC1', 'LFeelerC2', 'LFeelerC3',
        'RFeelerA', 'RFeelerB1', 'RFeelerB2', 'RFeelerB3', 'RFeelerC1', 'RFeelerC2', 'RFeelerC3',
      ],
    },
  },
  aurorus: {
    file: 'aurorus.glb', height: 2.3, rot: [0, 0, 0], yaw: 0, lift: 0, gait: 'trot', body: 'quadruped', anims: {},
    rig: {
      spine: ['Spine1', 'Spine2'], hips: 'Hips', neck: 'Neck1', head: 'Head',
      armL: 'LArm', armR: 'RArm', foreL: 'LForeArm', foreR: 'RForeArm', handL: 'LHand', handR: 'RHand',
      thighL: 'LThigh', thighR: 'RThigh', shinL: 'LLeg', shinR: 'RLeg', footL: 'LFoot', footR: 'RFoot',
      tails: ['Tail01', 'Tail02', 'Tail03', 'Tail04', 'Tail05', 'Tail06', 'Tail07', 'Tail08', 'Tail09', 'Tail10', 'Tail11', 'Tail12', 'Tail13'],
      feelers: [
        'LFeelerA1', 'LFeelerA2', 'LFeelerB1', 'LFeelerB2', 'LFeelerC1', 'LFeelerC2', 'LFeelerD1', 'LFeelerD2',
        'LFeelerE1', 'LFeelerE2', 'LFeelerF1', 'LFeelerF2', 'LFeelerG1', 'LFeelerG2', 'LFeelerH1', 'LFeelerH2',
        'LFeelerI1', 'LFeelerI2', 'LFeelerJ1', 'LFeelerJ2', 'LFeelerK1', 'LFeelerK2', 'LFeelerL1', 'LFeelerL2',
        'RFeelerA1', 'RFeelerA2', 'RFeelerB1', 'RFeelerB2', 'RFeelerC1', 'RFeelerC2', 'RFeelerD1', 'RFeelerD2',
        'RFeelerE1', 'RFeelerE2', 'RFeelerF1', 'RFeelerF2', 'RFeelerG1', 'RFeelerG2', 'RFeelerH1', 'RFeelerH2',
        'RFeelerI1', 'RFeelerI2', 'RFeelerJ1', 'RFeelerJ2', 'RFeelerK1', 'RFeelerK2', 'RFeelerL1', 'RFeelerL2',
      ],
    },
  },
  umbreon: {
    file: 'umbreon.glb', height: 1.95, rot: [0, 0, 0], yaw: 0, lift: 0, gait: 'gallop', body: 'quadruped',
    anims: {},
    rig: {
      spine: ['Spine1_04', 'Spine2_05'], hips: 'Hips_021', neck: ['Neck1_06', 'Neck2_07'], head: 'Head_08',
      armL: 'LArm_014', armR: 'RArm_018', foreL: 'LForeArm_015', foreR: 'RForeArm_019', handL: 'LHand_016', handR: 'RHand_020',
      thighL: 'LThigh_022', thighR: 'RThigh_026', shinL: 'LLeg_023', shinR: 'RLeg_027', footL: 'LFoot_024', footR: 'RFoot_028',
      tails: ['Tail1_030', 'Tail2_031', 'Tail3_032'], ears: ['LEar1_09', 'LEar2_010', 'REar1_011', 'REar2_012'], feelers: [],
    },
  },
  houndoom: {
    file: 'houndoom.glb', height: 1.95, rot: [0, 0, 0], yaw: 0, lift: 0, gait: 'gallop', body: 'quadruped', anims: {},
    rig: {
      spine: ['Spine1', 'Spine2'], hips: 'Hips', neck: 'Neck1', head: 'Head', jaw: 'Jaw',
      armL: 'LArm', armR: 'RArm', foreL: 'LForeArm', foreR: 'RForeArm', handL: 'LHand', handR: 'RHand',
      thighL: 'LThigh', thighR: 'RThigh', shinL: 'LLeg', shinR: 'RLeg', footL: 'LFoot', footR: 'RFoot',
      tails: ['Tail1', 'Tail2', 'Tail3', 'Tail4'], ears: ['FeelerB1', 'FeelerB2', 'FeelerB3'],
      feelers: ['LFeelerA', 'RFeelerA', 'LFeelerB', 'RFeelerB'],
    },
  },
};

// velocidade das animações de "uma vez só" (deixa golpes e pulos mais vivos)
const ONE_SHOT = { attack: 1.55, cast: 1.25, jumpL: 1.1, jumpE: 1.5, jumpS: 1.3, ko: 1.1 };
const LOOPING = new Set(['idle', 'run', 'walk']);

const cache = new Map(); // charId -> entrada normalizada (template)
let preloadPromise = null;

// Caixa delimitadora real (leva em conta a pose atual do esqueleto).
function measureBounds(root) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes?.position) return;
    const pos = o.geometry.attributes.position;
    const step = Math.max(1, Math.floor(pos.count / 2500));
    const skinned = !!o.isSkinnedMesh && typeof o.getVertexPosition === 'function';
    for (let i = 0; i < pos.count; i += step) {
      if (skinned) o.getVertexPosition(i, v);
      else v.fromBufferAttribute(pos, i);
      v.applyMatrix4(o.matrixWorld);
      box.expandByPoint(v);
    }
  });
  return box;
}

// Clipes de andar e correr às vezes levam o corpo embora; quem desloca é o jogo.
// Tira o avanço médio de cada trilha de posição e mantém só o vaivém.
function inPlace(source) {
  const clip = source.clone();
  for (const track of clip.tracks) {
    if (!track.name.endsWith('.position') || track.times.length < 2) continue;
    const v = track.values, n = track.times.length, t0 = track.times[0], span = track.times[n - 1] - t0;
    for (let c = 0; c < 3; c++) {
      const drift = v[(n - 1) * 3 + c] - v[c];
      for (let i = 0; i < n; i++) v[i * 3 + c] -= drift * ((track.times[i] - t0) / span);
    }
  }
  return clip;
}

function prepareEntry(id, gltf) {
  const def = MODEL_DEFS[id];
  let raw = gltf.scene;
  // aplica a correção de orientação antes de medir, para que altura e pés fiquem certos
  if (!def.autoRig) prepareInk(raw);
  const fixed = new THREE.Group();
  let rot = def.rot || [0, 0, 0];
  fixed.rotation.set(rot[0], rot[1], rot[2]);
  fixed.add(raw);
  fixed.updateMatrixWorld(true);
  let box = measureBounds(fixed);
  if (box.isEmpty()) box = new THREE.Box3().setFromObject(fixed);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const scale = def.height / Math.max(size.y, 1e-3);

  const delta = new THREE.Vector3(-center.x, -box.min.y, -center.z);
  if (def.autoRig) {
    // as malhas novas já saem com a orientação corrigida
    raw = autoRig(fixed, AUTO_RIGS[id], scale, delta);
    rot = [0, 0, 0];
    prepareInk(raw);
  }

  const clips = {};
  for (const [key, re] of Object.entries(def.anims || {})) {
    const found = (gltf.animations || []).find((c) => re.test(c.name));
    if (found) clips[key] = LOOPING.has(key) ? inPlace(found) : found;
  }

  return {
    id, def, raw, rot, clips, scale,
    // deslocamento aplicado ao grupo corrigido para centralizar (x,z) e apoiar os pés em y=0
    delta,
    rawSize: size,
  };
}

// Rotaciona ossos (em graus) em torno do eixo Z do modelo já normalizado
// (frente = +Z, esquerda = +X). Usado para baixar os braços de modelos sem animação.
function applyBonePose(visual, poseList) {
  if (!poseList || !poseList.length) return;
  const qWorld = new THREE.Quaternion();
  const qParent = new THREE.Quaternion();
  const delta = new THREE.Quaternion();
  const axis = new THREE.Vector3(0, 0, 1);
  for (const [name, deg] of poseList) {
    const bone = visual.getObjectByName(name);
    if (!bone || !bone.parent) continue;
    visual.updateMatrixWorld(true);
    bone.parent.getWorldQuaternion(qParent);
    qWorld.setFromAxisAngle(axis, THREE.MathUtils.degToRad(deg));
    delta.copy(qParent).invert().multiply(qWorld).multiply(qParent);
    bone.quaternion.premultiply(delta);
  }
  visual.updateMatrixWorld(true);
}

export function preloadGLBModels() {
  if (preloadPromise) return preloadPromise;
  const draco = new DRACOLoader();
  draco.setDecoderPath(`${BASE}draco/`);
  draco.preload();
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);

  const loadOne = (id) => new Promise((resolve) => {
    const def = MODEL_DEFS[id];
    let settled = false;
    const done = (value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(value);
    };
    // se um arquivo demorar demais, o jogo segue com o modelo procedural
    const timer = setTimeout(() => {
      console.warn(`[PokéArena] tempo esgotado ao carregar ${def.file}; usando versão procedural`);
      done(null);
    }, 15000);
    loader.load(
      `${BASE}models/${def.file}`,
      (gltf) => {
        try {
          cache.set(id, prepareEntry(id, gltf));
          done(id);
        } catch (err) {
          console.warn(`[PokéArena] não foi possível preparar o modelo ${id}`, err);
          done(null);
        }
      },
      undefined,
      (err) => {
        console.warn(`[PokéArena] modelo ${id} indisponível, usando versão procedural`, err);
        done(null);
      },
    );
  });

  preloadPromise = Promise.all(CHARACTER_ORDER.map(loadOne)).then((ids) => ids.filter(Boolean));
  return preloadPromise;
}

export function isGLBReady(charId) {
  return cache.has(charId);
}

export function getGLBStatus() {
  const out = { loaded: [], clips: {} };
  for (const [id, entry] of cache) {
    out.loaded.push(id);
    out.clips[id] = Object.keys(entry.clips);
    out.rawSize = out.rawSize || {};
    out.rawSize[id] = entry.rawSize.toArray().map((v) => +v.toFixed(2));
  }
  return out;
}

function tuneMaterial(src) {
  // Cel-shading uniforme: PBR, Phong, Lambert e Physical usam 3 degraus.
  // Materiais sem luz (Feraligatr) entram na mesma regra.
  if (src.isMeshBasicMaterial) {
    const lit = new THREE.MeshStandardMaterial({ name: src.name, color: src.color, map: src.map, alphaTest: src.alphaTest, transparent: src.transparent, opacity: src.opacity, side: src.side, vertexColors: src.vertexColors });
    return toToonMaterial(lit, { steps: 3, low: 0.32 });
  }
  if (src.isMeshStandardMaterial || src.isMeshPhysicalMaterial || src.isMeshPhongMaterial || src.isMeshLambertMaterial) {
    return toToonMaterial(src, { steps: 3, low: 0.32 });
  }
  return src.clone();
}

export function createGLBModel(charId) {
  const entry = cache.get(charId);
  if (!entry) return null;
  const { def, clips } = entry;

  const root = new THREE.Group();
  root.name = `glb-${charId}`;
  // o esqueleto é animado sempre no mesmo tamanho; este grupo dá a altura real
  const size = (HEIGHTS[charId] || def.height) / def.height;
  const sizer = new THREE.Group();
  sizer.scale.setScalar(size);
  root.add(sizer);
  const visual = new THREE.Group();
  sizer.add(visual);

  const rawClone = cloneSkinned(entry.raw);
  // partes do mesmo corpo dividem um esqueleto só: uma conta de ossos por quadro
  const skeletons = [];
  rawClone.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const k = o.skeleton, same = skeletons.find((q) => q.bones.length === k.bones.length && q.bones.every((b, i) => b === k.bones[i] && q.boneInverses[i].equals(k.boneInverses[i])));
    if (same) o.skeleton = same; else skeletons.push(k);
  });
  rawClone.traverse((o) => {
    if (o.userData?.isOutline) o.removeFromParent?.();
  });
  const fixed = new THREE.Group();
  fixed.rotation.set(entry.rot[0], entry.rot[1], entry.rot[2]);
  fixed.position.copy(entry.delta);
  fixed.add(rawClone);

  const inner = new THREE.Group();
  inner.add(fixed);
  inner.scale.setScalar(entry.scale);
  inner.rotation.y = def.yaw;
  inner.position.y = def.lift || 0;
  visual.add(inner);
  applyBonePose(visual, def.pose);
  if (!Object.keys(clips).length) applyNeutral(visual, def.rig, styleOf(charId).arms);

  const flames = addFlames(charId, visual);

  // materiais clonados por instância (permite flash de dano sem afetar outros)
  const mats = [];
  const outlineTargets = [];
  rawClone.traverse((o) => {
    if (!o.isMesh || o.userData.flame || o.userData.replaced) return;
    o.castShadow = true;
    o.receiveShadow = false;
    o.frustumCulled = false;
    if (Array.isArray(o.material)) {
      o.material = o.material.map((m) => { const c = tuneMaterial(m); mats.push(c); return c; });
    } else if (o.material) {
      const c = tuneMaterial(o.material);
      mats.push(c);
      o.material = c;
    }
    outlineTargets.push(o);
  });
  root.updateMatrixWorld(true);
  addInk(outlineTargets);
  flames?.forEach((f) => f.attach?.());

  // bolha de escudo (mesmo visual dos modelos procedurais)
  const bubble = createBubbleMesh(def.height * 0.56, Math.max(1.34, def.height * 0.8));
  sizer.add(bubble.group);
  mats.push(...bubble.materials);

  // ------------------------------------------------------------- animações
  const hasClips = Object.keys(clips).length > 0;
  let mixer = null;
  const actions = {};
  let current = null;
  let currentName = null;
  let lastTrig = null;
  let lastShowcase = null;
  let lastBoneShowcase = null;

  // Modelos sem clipes (Pikachu, Charmander, Squirtle): animação procedural por
  // ossos (corrida, pulo, combo, habilidades, dano, K.O. e respiração parada).
  // Bulbasaur (com clipes): o mesmo rig vira uma camada aditiva sobre o mixer,
  // acrescentando reações, acentos de golpe, molas e garras sem trocar os clipes.
  let boneRig = null;
  if (def.rig) {
    const additive = hasClips;
    // def.body / rig.body define o arquétipo ('biped' padrão ou 'quadruped')
    // o rig é medido no tamanho original: com a altura final aplicada, as contas dos pés
    // ficariam noutra escala e o corpo desceria mais do que devia, enterrando os pés
    sizer.scale.setScalar(1);
    boneRig = buildBoneRig(visual, def.rig, rawClone, { additive, body: def.body, id: charId, height: def.height, gait: def.gait || (def.body === 'quadruped' ? 'gallop' : 'run'), solverData: entry.solverData });
    entry.solverData = boneRig.solverData;
    sizer.scale.setScalar(size);
    root.updateMatrixWorld(true);
    boneRig.phase = Math.random() * Math.PI * 2;
    boneRig.big = def.height > 2;
    boneRig.hover = !!def.hover;
    boneRig.height = def.height;
    boneRig.gait = def.gait || (def.body === 'quadruped' ? 'gallop' : 'run');
    boneRig.lift = def.airLift;
    boneRig.tilt = def.airTilt;
    boneRig.wingRest = THREE.MathUtils.degToRad(-(def.pose?.find(([bone]) => /^LArm/.test(bone))?.[1] || 0));
    if (boneRig.missing.length) {
      console.warn(`[PokéArena] ossos de animação ausentes em ${charId}: ${boneRig.missing.join(', ')}`);
    }
    if (boneRig.bodySource === 'fallback') {
      console.warn(`[PokéArena] arquétipo de corpo inválido em ${charId} (${def.body ?? def.rig?.body}); usando biped`);
    }
  }
  // ator fictício usado para animar os ossos no lobby e nos retratos
  const showcaseActor = {
    battle: { time: 0 },
    showcase: true,
    dead: false, dash: null, channel: null, action: null, hitStun: 0,
    grounded: true, vy: 0, moveVel: new THREE.Vector3(), char: { speed: 8.5 }, runPhase: 0,
  };

  if (hasClips) {
    mixer = new THREE.AnimationMixer(rawClone);
    for (const [name, clip] of Object.entries(clips)) {
      const act = mixer.clipAction(clip);
      if (LOOPING.has(name)) {
        act.setLoop(THREE.LoopRepeat, Infinity);
      } else {
        act.setLoop(THREE.LoopOnce, 1);
        act.clampWhenFinished = true;
      }
      actions[name] = act;
    }
  }

  function resolve(name) {
    if (actions[name]) return name;
    if (name === 'run' && actions.walk) return 'walk';
    if (name === 'jumpS' && actions.jumpE) return 'jumpE';
    if (name === 'attack' && actions.cast) return 'cast';
    return actions.idle ? 'idle' : null;
  }

  function play(name, restart = false) {
    const target = resolve(name);
    if (!target || (target === currentName && !restart)) return;
    const next = actions[target];
    const prev = current;
    next.reset();
    next.setEffectiveTimeScale(ONE_SHOT[target] || 1);
    next.setEffectiveWeight(1);
    // clipes únicos entram e saem rápido (resposta de golpe); cíclicos misturam macio
    const fade = LOOPING.has(target) ? 0.16 : 0.07;
    next.fadeIn(fade).play();
    if (prev && prev !== next) prev.fadeOut(fade + 0.05);
    current = next;
    currentName = target;
  }

  const glb = {
    hasClips,
    hasBoneAnim: !!boneRig && !hasClips,
    hasAdditiveRig: !!boneRig && hasClips,
    // chamado a cada quadro pelos atores da batalha
    update(state, dt, trig, actor) {
      if (boneRig && actor && !hasClips) {
        const a = actor.action;
        const running = !actor.dead && !actor.dash && a?.type !== 'attack' && !(actor.hitStun > 0)
          && actor.grounded && actor.moveVel.lengthSq() > 0.4;
        if (running) actor.runPhase += dt * (5.2 + actor.moveVel.length() * 1.45) * (CADENCE[boneRig.gait] || 1) * boneRig.style.cadence * Math.min(1.5, Math.max(0.74, (1.95 / (def.height * size)) ** 0.4));
        animateBones(boneRig, actor, dt);
        // o ciclo de corrida é controlado pelos ossos; o mixer (se existir) não é usado aqui
        return;
      }
      if (!mixer) return;
      const target = resolve(state);
      if (!target) return;
      const isLoop = LOOPING.has(target);
      // clipes de "uma vez só" recomeçam quando a ação que os disparou muda
      // (ex.: próximo golpe do combo, nova esquiva, novo pulo)
      if (target !== currentName || (!isLoop && trig && trig !== lastTrig)) {
        play(state, target === currentName);
        lastTrig = trig;
      }
      if (target === 'attack' && actor?.action?.type === 'attack') {
        // golpe do Bulbasaur (fight_b) tem o pico visual em ~0.33 s. Acelera a
        // antecipação para o pico cair exatamente no hitTime do golpe e depois
        // segue mais rápido no acompanhamento, sem cortar o movimento.
        const a = actor.action;
        const hitT = Math.max(0.03, a.hitTime ?? a.dur * 0.32);
        const clipDur = clips.attack?.duration || 1.75;
        const peak = 0.33;
        const ts = a.time < hitT
          ? clamp(peak / hitT, 0.6, 4.5)
          : clamp((clipDur - peak) / Math.max(0.06, a.dur - hitT), 1.2, 3.4);
        actions.attack.setEffectiveTimeScale(ts);
      } else if (target === 'run' && actor) {
        // cadência da corrida acompanha a velocidade real (lentidão/buffs/strafe)
        const sp = actor.moveVel?.length?.() || 0;
        const ref = actor.char?.speed || 8;
        actions.run.setEffectiveTimeScale(clamp(sp / ref, 0.55, 1.35));
      }
      // antes do mixer: limpa os deltas do quadro anterior (ossos sem trilha no
      // clipe atual não seriam reescritos e acumulariam rotação)
      if (boneRig) resetBoneRig(boneRig);
      mixer.update(dt);
      // camada aditiva (Bulbasaur): reacoes e acentos por cima da pose do clipe
      if (boneRig && actor) animateBones(boneRig, actor, dt);
    },
    // usado no lobby e nos retratos (pose de espera)
    showcase(time, intensity = 1) {
      if (root.userData.greet) { root.userData.greet = false; showcaseActor.greetAt = time + 0.22; }
      if (boneRig && !hasClips) {
        showcaseActor.battle.time = time;
        const bdt = lastBoneShowcase === null ? 1 / 60 : Math.min(Math.max(time - lastBoneShowcase, 0), 0.05);
        lastBoneShowcase = time;
        animateBones(boneRig, showcaseActor, bdt);
        return;
      }
      if (!mixer) return;
      if (lastShowcase === null) lastShowcase = time;
      const sdt = Math.min(Math.max(time - lastShowcase, 0), 0.05);
      lastShowcase = time;
      if (actions.idle && currentName !== 'idle') play('idle');
      if (boneRig) resetBoneRig(boneRig);
      mixer.update(sdt * (intensity > 0 ? 1 : 0));
      if (boneRig) {
        showcaseActor.battle.time = time;
        const bdt = lastBoneShowcase === null ? 1 / 60 : Math.min(sdt, 0.05);
        lastBoneShowcase = time;
        animateBones(boneRig, showcaseActor, bdt);
      }
    },
  };

  const rig = {
    root, visual, sizer, size, top: (def.height + (def.lift || 0)) * size, head: null, armL: null, armR: null, legL: null, legR: null,
    tail: null, tailFlame: null, ears: [], extra: {},
    // arquétipo de corpo usado por actor.js (ex.: pulo e poses de clipe)
    body: boneRig?.body || def.body || 'biped',
    base: { visual: new THREE.Euler(0, 0, 0), head: null, armL: null, armR: null, legL: null, legR: null, tail: null, bulb: null },
    phase: Math.random() * Math.PI * 2,
    flameBase: null,
    bubble: bubble.group,
    glb,
    boneOut: boneRig ? boneRig.out : null,
    bones: boneRig,
  };
  root.userData.rig = rig;
  root.userData.flames = flames;
  root.userData.materials = mats;
  root.userData.glb = true;
  return root;
}
