// Liga a batalha aos treinadores: ordens a cada golpe, reações a acertos e
// quedas e resposta da arena (torcida, grama, telões).
import { TRAINERS } from './trainers.js';
import { audio } from './audio.js';

const GESTURE = {
  projectile: 'command', drainProjectile: 'command', dashStrike: 'command', meleeArc: 'sweep', spinAoe: 'sweep',
  aoeTarget: 'raise', beam: 'special', buff: 'raise', heal: 'raise', shield: 'hold',
};

export const trainerMethods = {
  sideOf(actor) { return actor.isPlayer ? 'player' : 'rival'; },

  arenaReact(kind, actor, label) {
    const t = TRAINERS[this.sideOf(actor)];
    this.world.react(kind, { x: actor.pos.x, z: actor.pos.z, trainer: t.name, color: t.color, label });
    if (this.world.hasCrowd && kind !== 'basic' && kind !== 'move') audio.crowd(kind === 'heavy' ? 0.5 : 1);
  },

  trainersReady() {
    const { trainers } = this.world;
    trainers.reset();
    for (const a of this.actors) { trainers.react(this.sideOf(a), 'command'); }
    this.arenaReact('start', this.player);
  },

  onMove(actor, ability) {
    const special = ability.kind === 'beam' || ability.cooldown >= 13;
    this.world.trainers.react(this.sideOf(actor), special ? 'special' : GESTURE[ability.kind] || 'command');
    this.arenaReact(special ? 'special' : 'move', actor, ability.name);
  },

  onGrab(attacker, target, name) {
    this.world.trainers.react(this.sideOf(attacker), 'special');
    this.world.trainers.react(this.sideOf(target), 'hurt');
    this.arenaReact('special', attacker, name);
  },

  onHit(source, target, heavy) {
    if (heavy) {
      this.world.trainers.react(this.sideOf(source), 'cheer');
      this.world.trainers.react(this.sideOf(target), 'hurt');
    }
    this.world.trainers.setLow(this.sideOf(target), target.hp > 0 && target.hp < target.maxHp * 0.3);
    this.arenaReact(heavy ? 'heavy' : 'basic', target);
  },

  onBlock(target) { this.world.trainers.react(this.sideOf(target), 'hold'); },

  onFinishTrainers(winner) {
    const loser = this.opponentOf(winner);
    this.world.trainers.react(this.sideOf(winner), 'win');
    this.world.trainers.react(this.sideOf(loser), 'lose');
    this.arenaReact('ko', winner);
  },
};
