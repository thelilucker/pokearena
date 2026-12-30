// Elenco de treinadores. `file` é o modelo em public/models/trainers; `height`,
// a altura em unidades do jogo. O resto é o jeito de cada um, com movimentos de
// trainer-clips.js: onde há mais de um, eles se alternam.
//
// stand: postura de descanso, por cima da padrão. robe: encurta a passada de
// quem usa saia ou vestido. cape: tem capa, com ossos próprios. low: esperas com o Pokémon quase caindo.
// mood: rosto de quem só espera (trainer-face.js). eyes: quadros extras de olhos na
// textura, contados de baixo para cima e da esquerda para a direita (0 a 7).
const FOLDED = { footL: [0.15, 0, 0.05, 0], footR: [-0.16, 0, -0.04, 0], yaw: -0.08, touchR: ['hips', -0.09, 0.16, 0.42, -1, -0.1, -0.2], touchL: ['hips', 0.09, 0.12, 0.46, 1, -0.1, -0.2], fistL: 0.3, fistR: 0.3 };

const KID = {
  throw: 'throw', command: ['point', 'chop'], sweep: ['sweep'], raise: ['raise'], special: ['special'],
  cheer: ['cheer', 'pump'], hurt: ['hurt', 'flinch'], hold: ['hold'], win: ['win'], lose: ['lose'],
  waits: ['ready', 'watch', 'shift', 'hip'], low: ['tense', 'watch'],
};

export const CAST = {
  red: { ...KID, name: 'Red', color: '#e2483d', height: 3.6, mood: 'hint', command: ['point', 'chop', 'jab'], cheer: ['pump', 'nod'], win: ['capWin'], lose: ['capDown'], waits: ['ready', 'cap', 'watch', 'hip', 'cross'] },
  blue: { ...KID, name: 'Blue', color: '#7a5be0', height: 3.75, mood: 'smirk', throw: 'sling', command: ['flick', 'chop'], cheer: ['laugh', 'nod'], hurt: ['shield', 'flinch'], win: ['proud', 'laughWin'], lose: ['shrug'], waits: ['cross', 'hair', 'nape', 'hip', 'tap'], low: ['tap', 'tense'] },
  chase: { ...KID, name: 'Chase', color: '#f0743a', height: 3.6, mood: 'smile', command: ['jab', 'point'], cheer: ['cheer', 'wave'], hurt: ['ohno', 'hurt'], win: ['win', 'waveWin'], lose: ['knees'], waits: ['watch', 'look', 'nape', 'ready', 'cap'] },
  elaine: { ...KID, name: 'Elaine', color: '#f2a03c', height: 3.6, mood: 'smile', throw: 'throw', command: ['point', 'fan'], cheer: ['wave', 'cheer'], hurt: ['flinch', 'ohno'], hold: ['brace', 'hold'], win: ['waveWin'], lose: ['knees', 'bow'], waits: ['behind', 'look', 'ready', 'cap', 'shift'] },
  brock: { ...KID, name: 'Brock', color: '#8f8a5c', height: 3.95, mood: 'hint', eyes: { half: 0, shut: 0, hard: 3, soft: 4, happy: 4 }, command: ['jab', 'chop'], cheer: ['nod', 'pump'], hurt: ['shield', 'hurt'], hold: ['brace'], win: ['proud'], lose: ['scratch'], waits: ['cross', 'watch', 'think', 'hips'], low: ['think', 'tense'],
    stand: { footL: [0.29, 0, 0.12, 0], footR: [-0.31, 0, -0.12, 0] } },
  misty: { ...KID, name: 'Misty', color: '#ff9a3d', height: 3.55, mood: 'smile', eyes: { hard: 3, soft: 4 }, throw: 'sling', command: ['point', 'fan', 'jab'], cheer: ['pump', 'cheer'], hurt: ['stomp', 'flinch'], win: ['pose'], lose: ['pout'], waits: ['hips', 'tap', 'hip', 'watch'], low: ['tap', 'tense'] },
  erika: { ...KID, name: 'Erika', color: '#8fc063', height: 3.8, mood: 'smile', eyes: { happy: 4 }, robe: true, stand: FOLDED, throw: 'toss', command: ['fan', 'signal'], sweep: ['fan'], cheer: ['clap'], hurt: ['gasp'], hold: ['brace'], win: ['clapWin'], lose: ['bow'], waits: ['folded', 'think', 'ready', 'behind'], low: ['think', 'folded'] },
  joy: { ...KID, name: 'Joy', color: '#ff8fb4', height: 3.85, mood: 'smile', robe: true, stand: FOLDED, throw: 'toss', command: ['fan', 'point'], cheer: ['clap', 'wave'], hurt: ['gasp', 'ohno'], hold: ['brace'], win: ['clapWin'], lose: ['bow'], waits: ['folded', 'behind', 'look', 'ready'], low: ['folded', 'tense'] },
  jenny: { ...KID, name: 'Jenny', color: '#4f86e8', height: 3.9, mood: 'hint', robe: true, stand: { footL: [0.17, 0, 0.08, 0], footR: [-0.18, 0, -0.06, 0] }, throw: 'throw', command: ['signal', 'point'], sweep: ['sweep', 'fan'], cheer: ['pump', 'nod'], hurt: ['shield', 'flinch'], hold: ['brace'], win: ['salute'], lose: ['capDown'], waits: ['behind', 'hips', 'look', 'cross'], low: ['tense', 'look'] },
  gentleman: { ...KID, name: 'Cavalheiro', color: '#b98a4a', height: 4.05, mood: 'hint', eyes: { wide: 4 }, cane: true, stand: { footL: [0.19, 0, 0.06, 0], footR: [-0.20, 0, -0.06, 0], armL: [0.52, -0.82, 0.22], foreL: [0.16, -0.72, 0.68], fistL: 1 }, throw: 'toss', command: ['fan', 'signal'], sweep: ['fan'], raise: ['signal'], cheer: ['nodCane'], hurt: ['shield'], hold: ['brace'], win: ['tip'], lose: ['capDown'], waits: ['ready', 'backHand', 'cap', 'stroke'], low: ['stroke', 'ready'] },
  picnicker: { ...KID, name: 'Campista', color: '#9ccc4e', height: 3.5, mood: 'smile', eyes: { happy: 4 }, command: ['point', 'signal'], cheer: ['wave', 'clap', 'cheer'], hurt: ['ohno', 'gasp'], win: ['waveWin'], lose: ['crouch'], waits: ['behind', 'look', 'shift', 'cap', 'watch'] },
  rocket: { ...KID, name: 'Rocket', color: '#c9344a', height: 4.0, mood: 'smirk', eyes: { wide: 4 }, throw: 'sling', command: ['chop', 'flick'], cheer: ['laugh'], hurt: ['flinch', 'ohno'], win: ['laughWin'], lose: ['panic'], waits: ['cross', 'hips', 'watch', 'cap'], low: ['tense', 'look'],
    stand: { footL: [0.29, 0, 0.10, 0], footR: [-0.31, 0, -0.10, 0] } },
  lance: { ...KID, name: 'Lance', color: '#4a63c9', height: 4.0, mood: 'hint', eyes: { hard: 3, happy: 4 }, cape: true, throw: 'throw', command: ['fan', 'point', 'chop'], sweep: ['fan'], cheer: ['nod', 'pump'], hurt: ['shield', 'flinch'], hold: ['brace'], win: ['mantle'], lose: ['capeDown'], waits: ['cross', 'watch', 'hip', 'think'], low: ['tense', 'watch'],
    stand: { footL: [0.27, 0, 0.12, 0], footR: [-0.29, 0, -0.10, 0] } },
};
export const CAST_ORDER = Object.keys(CAST);
export const DEFAULT_TRAINERS = { player: 'red', rival: 'chase' };
