import * as THREE from 'three';
import {
  ARENA_RADIUS, BATTLE_TIME, DIFFICULTIES, GRAVITY, GUARD, PROPS, TURN_SPEED, TYPES, COMBAT,
} from './config.js';
import { clamp, damp, dampAngle, lerp, rand, yawFromDir } from './utils.js';
import { audio } from './audio.js';
import { elementOf } from './effects.js';
import { Combatant, updateActorVisual } from './actor.js';
import { disposeModel } from './models.js';
import { tryAbility } from './abilities.js';
import { updateAI } from './ai.js';
import { pickJumpVariant } from './animVariants.js';
import { airMoveOf } from './air-moves.js';
import { fire } from './choreo.js';
import { combatMethods } from './battle-combat.js';
import { projectileMethods } from './battle-projectiles.js';
import { cinematicMethods } from './battle-cinematic.js';
import { obstacleMethods } from './battle-obstacles.js';
import { trainerMethods } from './battle-trainers.js';
import { entranceMethods } from './battle-intro.js';
import { settings } from './settings.js';

const _look = new THREE.Vector3();
const _tv = new THREE.Vector3();
const _dashDir = new THREE.Vector3();
const _segA = new THREE.Vector2();
const _segB = new THREE.Vector2();

const MAX_RADIUS = ARENA_RADIUS - 0.85;

export class Battle {
  constructor({ scene, camera, effects, world, input, ui }) {
    this.scene = scene;
    this.camera = camera;
    this.effects = effects;
    this.world = world;
    this.input = input;
    this.ui = ui;

    this.group = new THREE.Group();
    this.group.name = 'battle-layer';
    this.group.visible = false;
    scene.add(this.group);

    this.phase = 'idle';
    this.paused = false;
    this.time = 0;
    this.phaseTime = 0;
    this.timeLeft = BATTLE_TIME;
    this.hitStop = 0;
    this.timeScale = 1;
    this.shake = 0;
    this.fovKick = 0;
    this.zoomKick = 0;
    this.introCam = 1;
    this.introIndex = 0;
    this.introMarkers = [];

    this.actors = [];
    this.player = null;
    this.rival = null;
    this.projectiles = [];
    this.hazards = [];
    this.nextProjId = 1;
    this.cinematic = null;

    this.locked = true;
    this.difficulty = DIFFICULTIES.normal;
    this.selection = null;
    this.winner = null;
    this.finishReason = 'ko';
    this.result = null;
    this.onResult = null;
    this.onFinish = null;

    this.cam = {
      yaw: Math.PI, pitch: 0.2, orbit: 0, baseYaw: Math.PI, sep: 18,
      pos: new THREE.Vector3(), look: new THREE.Vector3(),
    };
    this.group.visible = false;
  }

  // Online, cada PC vê a luta do seu lado: me é quem joga aqui. Fora dela, é o P1.
  get me() { return this.online?.side === 'rival' ? this.rival : this.player; }
  get foe() { return this.online?.side === 'rival' ? this.player : this.rival; }

  // ------------------------------------------------------------------ ciclo
  // versus: o rival é o jogador 2, no mesmo computador
  // rounds: melhor de 1, 3 ou 5
  start(playerId, rivalId, difficultyId, { versus = false, rounds = 1 } = {}) {
    this.clearBattle();
    this.versus = versus;
    this.selection = { playerId, rivalId, difficultyId };
    this.difficulty = DIFFICULTIES[difficultyId] || DIFFICULTIES.normal;
    if (versus || this.online) this.difficulty = { ...DIFFICULTIES.normal, damageScale: 1, specialCdScale: 1 };
    this.rounds = rounds;
    this.need = Math.ceil(rounds / 2); // rounds para vencer a partida
    this.wins = [0, 0];
    this.round = 1;
    this.timeSpent = 0;                // tempo dos rounds anteriores

    this.setupRound();
    // cutscene de entrada: treinadores lançam as Pokébolas e os lutadores saem delas
    this.beginEntrance();
  }

  // round seguinte: tudo novo menos o placar e as estatísticas, sem a cutscene
  nextRound() {
    const stats = this.actors.map((a) => a.stats);
    this.timeSpent += BATTLE_TIME - Math.max(0, this.timeLeft);
    this.round++;
    this.clearField();
    this.setupRound();
    this.actors.forEach((a, i) => { a.stats = stats[i]; });
    this.phase = 'intro';
    this.arenaReact('start', this.player);
  }

  // online: refaz o round com o placar dado, quando os dois PCs se desencontram
  resumeRound({ wins, round }) {
    this.wins = [...wins];
    this.round = round;
    this.clearField();
    this.setupRound();
    this.phase = 'intro';
  }

  setupRound() {
    const { playerId, rivalId } = this.selection;
    this.player = new Combatant(this, playerId, true, 0, 9, Math.PI);
    this.rival = new Combatant(this, rivalId, false, 0, -9, 0);
    this.actors = [this.player, this.rival];
    this.world.setFocus(this.versus ? [this.player.pos, this.rival.pos] : [this.me.pos]);
    // o ritmo da animação é sorteado; online, tem de ser igual nos dois PCs
    if (this.online) this.actors.forEach(({ rig }, i) => { rig.phase = i * 2; if (rig.bones) rig.bones.phase = i * 2; });

    this.group.visible = true;
    this.phase = 'entrance';
    this.phaseTime = 0;
    this.time = 0;
    this.timeLeft = BATTLE_TIME;
    this.hitStop = 0;
    this.timeScale = 1;
    this.shake = 0;
    this.fovKick = 0;
    this.zoomKick = 0;
    this.introCam = 1;
    this.introIndex = 0;
    this.locked = true;
    this.winner = null;
    this.result = null;
    this.projectiles = [];
    this.hazards = [];
    this.paused = false;
    this.cinematic = null;
    this.finishReason = 'ko';
    this.wiped = false;
    this.introMarkers = this.rounds > 1 ? [
      { t: 0.3, text: this.round === this.rounds ? 'Round final' : `Round ${this.round}`, hold: 1.1 },
      { t: 1.68, text: 'LUTE!', fight: true },
    ] : [
      { t: 0.18, text: '3' },
      { t: 0.68, text: '2' },
      { t: 1.18, text: '1' },
      { t: 1.68, text: 'LUTE!', fight: true },
    ];
    this.cam.pitch = 0.2;
    this.cam.orbit = 0;
    this.input.reset();

    audio.resume();
    this.ui.setupFight(this);
    this.snapCamera();
  }

  clearBattle() {
    this.cleanupEntrance?.();
    this.clearField();
    this.phase = 'idle';
    this.paused = false;
    this.group.visible = false;
    this.result = null;
  }

  // tira da arena os lutadores e o que sobrou da luta
  clearField() {
    this.world.trainers.reset();
    this.world.obstacles.reset();
    this.world.setFocus(null);
    this.clearProjectiles?.();
    this.hazards = [];
    this.cinematic = null;
    this.ui.entranceMode?.(false);
    this.ui.hideCutscene?.();
    for (const actor of this.actors) {
      if (actor.channel) this.endChannel(actor, false);
      disposeModel(actor.root);
      this.group.remove(actor.root);
    }
    this.actors = [];
    this.player = null;
    this.rival = null;
    this.effects.clear();
  }

  setPaused(paused) {
    if (this.phase !== 'fight' && this.phase !== 'intro' && this.phase !== 'entrance' && this.phase !== 'cinematic') {
      this.paused = false;
      return;
    }
    this.paused = paused;
    if (paused) this.input.reset();
  }

  // ---------------------------------------------------------------- loop
  update(rawDt) {
    if (this.phase === 'idle' || this.paused) return;
    const real = Math.min(rawDt, 0.05);
    this.world.trainers.focus(this.player.pos, this.rival.pos);

    if (this.phase === 'entrance') {
      this.phaseTime += real;
      this.time += real;
      this.updateEntrance(real);
      this.effects.update(real);
      this.ui.sync(this, real);
      return;
    }

    if (this.phase === 'intro') {
      this.phaseTime += real;
      this.time += real;
      this.introCam = Math.max(0.5, this.introCam - real * 0.28);
      while (this.introIndex < this.introMarkers.length && this.phaseTime >= this.introMarkers[this.introIndex].t) {
        const m = this.introMarkers[this.introIndex++];
        this.ui.banner(m.text, m.fight ? 'fight' : 'count', m.fight ? 0.9 : m.hold || 0.44);
        if (m.fight) {
          audio.fightStart();
          this.phase = 'fight';
          this.phaseTime = 0;
          this.time = 0;
        } else {
          audio.countdown();
        }
      }
      for (const a of this.actors) {
        a.moveDir.set(0, 0, 0);
        this.updateActor(a, real);
      }
      this.effects.update(real);
      this.updateCamera(real);
      this.ui.sync(this, real);
      return;
    }

    if (this.phase === 'fight') {
      if (this.hitStop > 0) {
        this.hitStop -= real;
        // durante o congelamento, a câmera continua em ritmo lento para o
        // shake e o soco de FOV do impacto ficarem visíveis
        this.updateCamera(real * 0.3);
        this.effects.update(real * 0.15);
        this.ui.sync(this, 0);
        return;
      }
      this.time += real;
      this.phaseTime += real;
      this.timeLeft -= real;

      if (this.online) {
        for (const a of this.actors) {
          const side = a.isPlayer ? 'player' : 'rival';
          a.lookYaw = this.online.yaw(side);
          this.updateHumanInput(a, this.online.commands(side));
        }
      } else this.updateHumanInput(this.player, this.input.commands(1));
      if (this.online) { /* os dois já jogaram */ } else if (this.versus) this.updateHumanInput(this.rival, this.input.commands(2));
      else updateAI(this, this.rival, this.player, real);
      for (const a of this.actors) this.updateActor(a, real);
      this.resolveOverlap();
      if (this.phase === 'fight') this.updateObstacles(real);
      if (this.phase === 'fight') this.updateProjectiles(real);
      if (this.phase === 'fight') this.updateHazards(real);
      this.updateCamera(real);
      this.effects.update(real);

      if (this.phase === 'fight' && this.timeLeft <= 0) {
        this.timeLeft = 0;
        this.timeout();
      }
      this.ui.sync(this, real);
      return;
    }

    if (this.phase === 'cinematic') {
      this.time += real;
      this.updateCinematic(real);
      this.ui.sync(this, real);
      return;
    }

    if (this.phase === 'finish') {
      this.phaseTime += real;
      this.time += real;
      this.timeScale = this.finishReason === 'ko' && this.phaseTime < 0.8 ? 0.28 : 1;
      const dt = real * this.timeScale;
      for (const a of this.actors) {
        a.moveDir.set(0, 0, 0);
        this.updateActor(a, dt);
      }
      this.updateCamera(real);
      this.effects.update(dt);
      this.ui.sync(this, real);
      if (this.phaseTime < 2.1) return;
      if (Math.max(...this.wins) >= this.need) this.showResult();
      else if (!this.wiped) { this.wiped = true; this.ui.roundWipe(); }
      else if (this.phaseTime >= 2.3) this.nextRound(); // com a faixa cobrindo a tela
      return;
    }

    if (this.phase === 'result') {
      this.phaseTime += real;
      this.time += real;
      for (const a of this.actors) {
        a.moveDir.set(0, 0, 0);
        this.updateActor(a, real);
      }
      this.updateCamera(real);
      this.effects.update(real);
      this.ui.sync(this, real);
    }
  }

  // ---------------------------------------------------------------- entrada
  updateHumanInput(actor, cmd) {
    if (!actor || actor.dead) {
      if (actor) actor.moveDir.set(0, 0, 0);
      return;
    }
    const { f, s } = cmd;
    const look = this.online ? actor.lookYaw : this.cam.yaw; // a dois no mesmo PC, a câmera é uma só
    const fx = Math.sin(look), fz = Math.cos(look);
    const rx = -fz, rz = fx;
    let mx = fx * f + rx * s;
    let mz = fz * f + rz * s;
    const len = Math.hypot(mx, mz);
    if (len > 0.01) {
      mx /= len;
      mz /= len;
      actor.moveDir.set(mx, 0, mz);
    } else {
      actor.moveDir.set(0, 0, 0);
    }

    if (cmd.lock() && !this.versus) this.toggleLock(actor);

    // Segurando a guarda, o ataque vira um agarrão que quebra a defesa do adversário.
    this.setGuard(actor, cmd.guard);
    if (cmd.guard && cmd.basic()) this.tryGrab(actor);
    if (actor.guardActive) return;

    if (cmd.jump()) this.tryJump(actor, actor.moveDir);
    if (cmd.dash()) {
      if (len > 0.01) this.tryDash(actor, _dashDir.set(mx, 0, mz));
      else this.tryDash(actor, _dashDir.set(actor.facingX, 0, actor.facingZ));
    }
    for (let i = 0; i < 4; i++) {
      if (cmd.ability(i)) tryAbility(this, actor, i);
    }
    if (cmd.basic()) this.requestBasic(actor);
  }

  // --------------------------------------------------------------- guarda
  setGuard(actor, want) {
    if (!actor || actor.dead || this.phase !== 'fight') {
      if (actor) {
        actor.guardActive = false;
        actor.guardHeld = false;
      }
      return;
    }
    const canGuard = want
      && actor.grounded
      && !actor.dash
      && !actor.channel
      && !actor.action
      && actor.hitStun <= 0.05
      && actor.guardBreakTimer <= 0
      && actor.guardMeter > 0;

    if (canGuard && !actor.guardActive) {
      actor.guardActive = true;
      actor.guardHeld = true;
      // ligar e desligar a guarda sem parar não rende defesa perfeita
      actor.guardAt = this.time - actor.guardOffAt > 0.4 ? this.time : -9;
      actor.moveVel.multiplyScalar(0.55);
      actor.basicQueuedAt = -999;
      const opp = this.opponentOf(actor);
      if (opp && !opp.dead) actor.yaw = yawFromDir(opp.pos.x - actor.pos.x, opp.pos.z - actor.pos.z);
      this.effects.ring(actor.pos, { color: '#b79bff', startRadius: 0.35, endRadius: 1.0, life: 0.24, thickness: 0.08, opacity: 0.4 });
      audio.guardUp();
    } else if (actor.guardActive && (!want || !canGuard)) {
      actor.guardActive = false;
      actor.guardHeld = false;
      actor.guardOffAt = this.time;
      actor.guardRegenDelay = Math.max(actor.guardRegenDelay, GUARD.regenDelay * 0.6);
    } else if (!want) {
      actor.guardHeld = false;
    }
  }

  toggleLock(actor = this.player) {
    if (this.phase !== 'fight' || !actor || actor.dead) return;
    actor.lockOn = !actor.lockOn;
    if (actor !== this.me) return;
    this.locked = actor.lockOn;
    this.cam.orbit = 0;
    audio.lockOn(this.locked);
  }

  // ---------------------------------------------------------------- salto/dash
  tryJump(actor, moveDir) {
    if (this.phase !== 'fight' || actor.dead || actor.guardActive || actor.channel || actor.dash || actor.action || actor.hitStun > 0.06) return false;
    if (!actor.grounded && actor.jumpsLeft <= 0) return false;
    const air = !actor.grounded;
    actor.vy = actor.char.jumpVel * (air ? 0.96 : 1);
    if (air) {
      actor.jumpsLeft = 0;
      // cada Pokémon sobe do seu jeito (air-moves.js); altura e tempo não mudam
      actor.airMove = { def: airMoveOf(actor.charId), t: 0, fired: 0 };
    } else {
      actor.airMove = null;
      actor.jumpVariant = pickJumpVariant(actor); // impulso ou felino
    }
    actor.grounded = false;
    actor.pos.y = Math.max(actor.pos.y, 0.02);
    if (moveDir && moveDir.lengthSq() > 0.1) actor.extVel.addScaledVector(moveDir, air ? 1.2 : 1.8);
    const c = TYPES[actor.type].color;
    if (!air) {
      this.effects.ring(actor.pos, { color: '#cfe4ff', startRadius: 0.35, endRadius: 1.0, life: 0.3 });
      this.effects.spawnParticles({ x: actor.pos.x, y: actor.pos.y + 0.15, z: actor.pos.z }, { count: 5, colors: [c, '#ffffff'], speed: [0.8, 2.4], direction: { x: 0, y: 1, z: 0 }, spread: 0.9, size: [0.05, 0.12], life: [0.2, 0.4], radius: 0.4 });
    }
    audio.jump();
    return true;
  }

  tryDash(actor, dir) {
    if (this.phase !== 'fight' || actor.dead || actor.guardActive || actor.channel || actor.dash || actor.hitStun > 0.05 || actor.dashCooldown > 0) return false;
    if (!actor.grounded && actor.airDashUsed) return false;
    let dx = dir?.x || 0, dz = dir?.z || 0;
    const len = Math.hypot(dx, dz);
    if (len < 0.01) {
      dx = actor.facingX;
      dz = actor.facingZ;
    } else {
      dx /= len;
      dz /= len;
    }
    actor.action = null;
    actor.basicQueuedAt = -999;
    actor.dash = {
      time: 0, dur: 0.2, dir: new THREE.Vector3(dx, 0, dz), speed: 24, distance: 4.8,
      ability: null, radius: 0, hitDone: true, trail: 0, isDodge: true,
    };
    actor.invuln = Math.max(actor.invuln, 0.24);
    actor.dashCooldown = 1.15;
    actor.vy = 0;
    if (!actor.grounded) actor.airDashUsed = true;
    actor.moveVel.multiplyScalar(0.2);
    const c = TYPES[actor.type].color;
    this.effects.ring(actor.pos, { color: '#a9e8ff', startRadius: 0.4, endRadius: 1.3, life: 0.26, thickness: 0.13, opacity: 0.5 });
    this.effects.spawnParticles({ x: actor.pos.x, y: actor.pos.y + 0.5 * actor.size, z: actor.pos.z }, { count: 9, colors: ['#ffffff', c], speed: [1, 3], direction: { x: -dx, y: 0.15, z: -dz }, spread: 0.7, size: [0.05, 0.14], life: [0.15, 0.32], radius: 0.4 });
    audio.dash();
    return true;
  }

  onLand(actor, impact) {
    const c = TYPES[actor.type].color;
    this.effects.ring(actor.pos, { color: c, startRadius: 0.35, endRadius: 0.95 + Math.min(0.8, impact * 0.035), life: 0.3, thickness: 0.12, opacity: 0.45 });
    this.effects.spawnParticles({ x: actor.pos.x, y: actor.pos.y + 0.12, z: actor.pos.z }, { count: 6, colors: ['#dfe7ff', c], speed: [1, 2.6], size: [0.04, 0.11], life: [0.2, 0.38], direction: { x: 0, y: 0.35, z: 0 }, spread: 1, radius: 0.4, gravity: 2 });
    if (impact > 5) audio.land();
  }

  // ---------------------------------------------------------------- ator
  updateActor(actor, dt) {
    actor.flash = Math.max(0, actor.flash - dt);
    const air = actor.airMove;
    if (air) {
      air.t += dt;
      fire(air.def.fx, air, air.t, this, actor);
      if (actor.action || actor.dash || actor.channel || actor.hitStun > 0.05 || actor.dead) actor.airMove = null;
    }
    actor.invuln = Math.max(0, actor.invuln - dt);
    actor.hitStun = Math.max(0, actor.hitStun - dt);
    actor.barrierCooldown = Math.max(0, actor.barrierCooldown - dt);
    for (let i = 0; i < 4; i++) {
      if (actor.cooldowns[i] > 0) actor.cooldowns[i] = Math.max(0, actor.cooldowns[i] - dt);
    }
    actor.dashCooldown = Math.max(0, actor.dashCooldown - dt);
    actor.grabCooldown = Math.max(0, actor.grabCooldown - dt);
    actor.guardFlash = Math.max(0, actor.guardFlash - dt);
    if (actor.guardBreakTimer > 0) {
      actor.guardBreakTimer = Math.max(0, actor.guardBreakTimer - dt);
      actor.guardActive = false;
      actor.guardHeld = false;
      actor.guardRegenDelay = Math.max(actor.guardRegenDelay, 0.55);
    } else if (!actor.guardActive && !actor.dead) {
      if (actor.guardRegenDelay > 0) actor.guardRegenDelay = Math.max(0, actor.guardRegenDelay - dt);
      else actor.guardMeter = Math.min(actor.guardMax, actor.guardMeter + GUARD.regen * dt);
    }
    if (actor.dead) {
      actor.guardActive = false;
      actor.guardHeld = false;
    }
    if (actor.combo.timer > 0) {
      actor.combo.timer -= dt;
      if (actor.combo.timer <= 0) {
        actor.combo.count = 0;
        actor.combo.damage = 0;
      }
    }
    for (const k of ['speed', 'damage', 'slow', 'guard']) {
      if (actor.buffs[k] > 0) actor.buffs[k] = Math.max(0, actor.buffs[k] - dt);
    }
    if (actor.shieldTime > 0) {
      actor.shieldTime -= dt;
      if (actor.shieldTime <= 0) {
        actor.shield = 0;
        actor.shieldTime = 0;
      }
    }

    if (!actor.dead && (actor.buffs.speed > 0 || actor.buffs.damage > 0) && this.phase !== 'result') {
      actor.auraTimer -= dt;
      if (actor.auraTimer <= 0) {
        actor.auraTimer = 0.08;
        const cols = [actor.auraColor, '#ffffff', TYPES[actor.type].color];
        this.effects.spawnParticles({ x: actor.pos.x, y: actor.pos.y + 0.3 * actor.size, z: actor.pos.z }, {
          count: 2, colors: cols, speed: [1.0, 2.8], size: [0.05, 0.13], life: [0.3, 0.6],
          gravity: -2.2, drag: 1.4, direction: { x: 0, y: 1, z: 0 }, spread: 0.8, radius: actor.radius * 1.15,
          shape: actor.type === 'fogo' ? 'ember' : 'spark',
        });
      }
    }

    // ------------------------------------------------ nocaute: física do corpo
    if (actor.dead) {
      actor.deathTime += dt;
      const floor = this.floorAt(actor.pos, actor.pos.y).height;
      actor.vy -= GRAVITY * dt;
      actor.pos.y += actor.vy * dt;
      actor.pos.x += actor.extVel.x * dt;
      actor.pos.z += actor.extVel.z * dt;
      actor.extVel.multiplyScalar(Math.exp(-3.6 * dt));
      if (actor.pos.y <= floor) {
        actor.pos.y = floor;
        if (actor.vy < -3.5) actor.vy = -actor.vy * 0.32;
        else { actor.vy = 0; actor.grounded = true; }
      }
      actor.pos.x = clamp(actor.pos.x, -MAX_RADIUS, MAX_RADIUS);
      actor.pos.z = clamp(actor.pos.z, -MAX_RADIUS, MAX_RADIUS);
      updateActorVisual(actor, 0);
      return;
    }

    if (actor.channel) this.updateChannel(actor, dt);

    // --------------------------------------------------------------- dash
    if (actor.dash) {
      const d = actor.dash;
      const prevX = actor.pos.x, prevZ = actor.pos.z;
      const u0 = clamp(d.time / d.dur, 0, 1);
      d.time += dt;
      const du = clamp(d.time / d.dur, 0, 1);
      // investida com arranque explosivo e frenagem progressiva: posicao ao
      // longo do dash = distancia * (1 - (1-u)^2.2), integral fechada do
      // perfil 2.2*(1-u)^1.2 -> mesma distancia total em qualquer fps
      const step = d.speed * d.dur * (Math.pow(1 - u0, 2.2) - Math.pow(1 - du, 2.2));
      actor.pos.x += d.dir.x * step;
      actor.pos.z += d.dir.z * step;
      actor.vy = 0;

      d.trail -= dt;
      if (d.trail <= 0) {
        const fast = 1 - du;
        d.trail = 0.012 + 0.045 * du;
        const cols = d.ability ? (d.ability.colors || [TYPES[actor.type].color, '#ffffff']) : ['#bdefff', '#ffffff'];
        const trailX = actor.pos.x - d.dir.x * 0.4, trailZ = actor.pos.z - d.dir.z * 0.4;
        this.effects.spawnParticles({ x: trailX, y: actor.pos.y + 0.85 * actor.size, z: trailZ }, {
          count: d.ability ? 2 : 1, colors: cols, speed: [0.2, 1.2], size: [0.045, 0.13], life: [0.14, 0.3], radius: 0.35,
        });
        this.effects.speedLines(actor.pos, d.dir, {
          color: d.ability ? (d.ability.color || cols[0]) : '#8fe6ff', color2: '#ffffff',
          count: d.ability ? 3 : 2, length: 1.45 + 1.1 * fast, spread: 0.44, height: 1.15,
          life: 0.13 + 0.09 * fast, back: 0.45 + 0.5 * (1 - fast), width: 0.04,
        });
        if (!d.ability && Math.random() < 0.45) {
          this.effects.ring({ x: actor.pos.x, y: actor.pos.y, z: actor.pos.z }, { color: '#8fe6ff', startRadius: 0.35, endRadius: 0.85, life: 0.24, opacity: 0.35, thickness: 0.1 });
        }
      }

      if (d.ability && !d.hitDone) {
        const opp = this.opponentOf(actor);
        if (opp && !opp.dead) {
          _segA.set(prevX, prevZ);
          _segB.set(actor.pos.x, actor.pos.z);
          const t = clamp(((opp.pos.x - prevX) * (actor.pos.x - prevX) + (opp.pos.z - prevZ) * (actor.pos.z - prevZ)) / (Math.pow(actor.pos.x - prevX, 2) + Math.pow(actor.pos.z - prevZ, 2) || 1), 0, 1);
          const cx = prevX + (actor.pos.x - prevX) * t;
          const cz = prevZ + (actor.pos.z - prevZ) * t;
          const dist = Math.hypot(opp.pos.x - cx, opp.pos.z - cz);
          if (dist <= d.ability.radius + this.bulk(actor, opp) + 0.05 && Math.abs(opp.pos.y - actor.pos.y) <= 2.3 * Math.max(1, opp.size, actor.size)) {
            d.hitDone = true;
            this.resolveDashHit(actor, d, opp);
          }
        }
      }

      this.clampToArena(actor);
      const radial = actor.pos.x * d.dir.x + actor.pos.z * d.dir.z;
      const atWall = Math.hypot(actor.pos.x, actor.pos.z) >= MAX_RADIUS - 0.02 && radial > 0;
      if (atWall) d.time = d.dur;

      if (d.time >= d.dur) {
        actor.dash = null;
        actor.moveVel.multiplyScalar(0.25);
        actor.extVel.multiplyScalar(0.3);
      }
      const targetYaw = yawFromDir(d.dir.x, d.dir.z);
      actor.yaw = dampAngle(actor.yaw, targetYaw, 26, dt);
      this.turnBody(actor, dt);
      updateActorVisual(actor, dt);
      return;
    }

    // ---------------------------------------------- ações (combo / conjuração)
    if (actor.action) {
      const a = actor.action;
      a.time += dt * (a.hitDone && a.pace ? a.pace : 1);
      if (a.release && a.time >= a.windup) { const go = a.release; a.release = null; go(); if (this.phase !== 'fight' || actor.action !== a) return; }
      if (a.type === 'attack' && !a.hitDone && a.time >= a.hitTime) this.resolveBasicHit(actor, a);
      if (a.type === 'attack' && a.lungeLeft > 0 && a.time <= a.lungeDur) {
        const stepDist = Math.min(a.lungeSpeed * dt, a.lungeLeft);
        a.lungeLeft -= stepDist;
        actor.pos.x += a.dir.x * stepDist;
        actor.pos.z += a.dir.z * stepDist;
      }
      if (a.time >= a.dur) {
        actor.action = null;
        if (a.type === 'attack' && this.phase === 'fight') {
          const queuedFor = this.time - actor.basicQueuedAt;
          if (a.step < 2 && queuedFor >= 0 && queuedFor <= 0.55) {
            this.startBasicAttack(actor, a.step + 1);
          } else if (a.step === 2) {
            // um clique durante o finalizador já inicia um novo combo
            if (queuedFor >= 0 && queuedFor <= 0.42) this.startBasicAttack(actor, 0);
            else actor.basicQueuedAt = -999;
          }
        }
      }
    }

    // ------------------------------------------------------------- movimento
    const isAttacking = actor.action?.type === 'attack';
    if (isAttacking) {
      actor.moveVel.x = damp(actor.moveVel.x, 0, 16, dt);
      actor.moveVel.z = damp(actor.moveVel.z, 0, 16, dt);
    } else {
      let factor = 1;
      if (actor.channel) factor = actor.channel.ability.moveMult ?? 0.2;
      else if (actor.action?.type === 'cast') factor = 0.45;
      if (actor.guardActive) factor *= GUARD.moveMult;
      let sp = actor.char.speed
        * (actor.buffs.speed > 0 ? actor.buffs.speedMult : 1)
        * (actor.buffs.slow > 0 ? actor.buffs.slowMult : 1)
        * factor;
      if (actor.hitStun > 0.06) sp = 0;
      _tv.set(actor.moveDir.x * sp, 0, actor.moveDir.z * sp);
      const accel = actor.grounded ? 13 : 6;
      actor.moveVel.x = damp(actor.moveVel.x, _tv.x, accel, dt);
      actor.moveVel.z = damp(actor.moveVel.z, _tv.z, accel, dt);
      actor.pos.x += actor.moveVel.x * dt;
      actor.pos.z += actor.moveVel.z * dt;
    }
    actor.pos.x += actor.extVel.x * dt;
    actor.pos.z += actor.extVel.z * dt;
    actor.extVel.multiplyScalar(Math.exp(-(!actor.grounded && actor.launched > 0 ? PROPS.throwDrag : 6.2) * dt));
    if (actor.extVel.lengthSq() < 0.01) actor.extVel.set(0, 0, 0);

    // ------------------------------------------------------------- vertical
    const wasAir = !actor.grounded;
    const prevVy = actor.vy;
    const prevY = actor.pos.y;
    const { height: floor, prop } = this.floorAt(actor.pos, prevY);
    actor.vy -= GRAVITY * dt;
    actor.pos.y += actor.vy * dt;
    // desníveis pequenos do topo são acompanhados sem sair do chão
    if (actor.pos.y <= floor || (!wasAir && actor.vy <= 0 && prevY - floor < 0.35)) {
      actor.pos.y = !wasAir && floor > prevY ? Math.min(floor, prevY + 7 * dt) : floor;
      actor.perch = prop;
      actor.vy = 0;
      if (wasAir) this.onLand(actor, Math.abs(prevVy));
      if (actor.launched > 0) actor.invuln = Math.max(actor.invuln, COMBAT.getUp); // tempo de se levantar
      actor.grounded = true;
      actor.jumpsLeft = 1;
      actor.airDashUsed = false;
      actor.airMove = null;
      actor.launched = 0; // encerra a cambalhota de arremesso ao pousar
    } else {
      actor.grounded = false;
      actor.perch = null;
    }

    this.clampToArena(actor);

    // buffer de ataque básico (disparado quando livre)
    if (this.phase === 'fight' && !actor.action && !actor.dash && !actor.channel && !actor.guardActive && actor.hitStun <= 0.02) {
      const dq = this.time - actor.basicQueuedAt;
      if (dq >= 0 && dq <= 0.34) this.startBasicAttack(actor, 0);
    }

    // --------------------------------------------------------------- rotação
    let desired = null;
    if (actor.channel) {
      const hl = Math.hypot(actor.channel.dir.x, actor.channel.dir.z);
      if (hl > 0.05) desired = yawFromDir(actor.channel.dir.x, actor.channel.dir.z);
    } else if (actor.action?.type === 'attack') {
      desired = actor.action.aimYaw;
    } else if (actor.action?.type === 'cast') {
      desired = actor.action.aimYaw ?? actor.yaw;
    } else if (actor.guardActive) {
      const opp = this.opponentOf(actor);
      if (opp && !opp.dead) desired = yawFromDir(opp.pos.x - actor.pos.x, opp.pos.z - actor.pos.z);
    } else if (this.isActorLocked(actor)) {
      const opp = this.opponentOf(actor);
      if (opp && !opp.dead) desired = yawFromDir(opp.pos.x - actor.pos.x, opp.pos.z - actor.pos.z);
    } else if (actor.moveDir.lengthSq() > 0.05) {
      desired = yawFromDir(actor.moveDir.x, actor.moveDir.z);
    }
    if (desired !== null) {
      const rate = actor.action?.type === 'attack' ? 22 : actor.action?.type === 'cast' ? 18 : TURN_SPEED;
      actor.yaw = dampAngle(actor.yaw, desired, rate, dt);
    }
    this.turnBody(actor, dt);
    updateActorVisual(actor, dt);
  }

  // O corpo gira atrás da mira: actor.yaw responde na hora (golpes, colisão) e o
  // modelo acompanha com aceleração, sem virar de um quadro para o outro.
  turnBody(actor, dt) {
    const rot = actor.root.rotation, om = actor.action?.type === 'attack' || actor.dash ? 46 : 27;
    if (rot.y !== actor.viewYaw) actor.viewSpin = 0; // outra cena mexeu no modelo
    const d = Math.atan2(Math.sin(actor.yaw - rot.y), Math.cos(actor.yaw - rot.y)), h = Math.min(dt, 0.034);
    const v = ((actor.viewSpin || 0) + om * om * d * h) / (1 + 2 * om * h + om * om * h * h);
    actor.viewSpin = Math.max(-19, Math.min(19, v));
    actor.viewYaw = rot.y += actor.viewSpin * h;
  }

  resolveDashHit(actor, d, opp) {
    const ab = d.ability;
    const dir = { x: d.dir.x, z: d.dir.z };
    const res = this.applyDamage(opp, ab.damage, actor, {
      knockback: ab.knockback, launch: ab.launch || 0, stun: ab.stun, hitstop: ab.hitstop,
      heavy: !!ab.heavy, interrupt: !!ab.interrupt, showAffinity: true, dir, hitType: 'ability',
    });
    if (!res?.hit || res.parried) return;
    const colors = ab.colors || [ab.color || TYPES[actor.type].color, '#ffffff'];
    const hitY = opp.pos.y + opp.mid;
    const hx = opp.pos.x - d.dir.x * 0.8;
    const hz = opp.pos.z - d.dir.z * 0.8;
    this.effects.explosion({ x: hx, y: hitY, z: hz }, { el: elementOf(actor, ab), radius: 2.2, color: ab.color || colors[0], colors: [colors[0], ...colors, '#ffffff'], count: 24, light: true, life: 0.48 });
    this.effects.slash(actor.pos, yawFromDir(d.dir.x, d.dir.z), { color: ab.color || colors[0], radius: ab.radius * 1.15, arc: 2.3, inner: 0.42, y: actor.mid, sweep: 1.2, life: 0.3, tilt: 0.2 });
    this.effects.ring({ x: opp.pos.x, y: 0, z: opp.pos.z }, { color: ab.color || colors[0], startRadius: 0.4, endRadius: ab.radius * 1.25, life: 0.34, thickness: 0.16 });
    audio.hit(true);
    audio.impact(ab.vfx === 'fireSlash' ? 'fire' : actor.type === 'eletrico' ? 'lightning' : '');
    this.addShake(0.62, 0.62, -0.68);
  }

  // ------------------------------------------------------------------ colisão
  resolveOverlap() {
    const p = this.player, r = this.rival;
    if (!p || !r || p.dead || r.dead || p.dash || r.dash) return;
    if (Math.abs(p.pos.y - r.pos.y) > 1.25) return;
    let dx = r.pos.x - p.pos.x, dz = r.pos.z - p.pos.z;
    let d = Math.hypot(dx, dz);
    const min = p.radius + r.radius + 0.22 * (p.size + r.size);
    if (d >= min) return;
    if (d < 0.001) { dx = p.facingX; dz = p.facingZ; d = 1; }
    const push = (min - d) / 2;
    const nx = dx / d, nz = dz / d;
    p.pos.x -= nx * push; p.pos.z -= nz * push;
    r.pos.x += nx * push; r.pos.z += nz * push;
    this.clampToArena(p);
    this.clampToArena(r);
  }

  clampToArena(actor, flash = true) {
    const dist = Math.hypot(actor.pos.x, actor.pos.z);
    if (dist <= MAX_RADIUS) return;
    const nx = actor.pos.x / dist, nz = actor.pos.z / dist;
    actor.pos.x = nx * MAX_RADIUS;
    actor.pos.z = nz * MAX_RADIUS;
    const outward = actor.extVel.x * nx + actor.extVel.z * nz;
    if (outward > 0) { actor.extVel.x -= nx * outward; actor.extVel.z -= nz * outward; }
    const outMove = actor.moveVel.x * nx + actor.moveVel.z * nz;
    if (outMove > 0) { actor.moveVel.x -= nx * outMove; actor.moveVel.z -= nz * outMove; }
    if (flash && actor.barrierCooldown <= 0 && (outward > 1.5 || outMove > 1.5 || actor.dash)) {
      actor.barrierCooldown = 0.4;
      this.world.flashBarrier(actor.pos.x, actor.pos.z, actor === this.me ? 0x7fe8ff : 0xffa27a);
      this.addShake(actor === this.me ? 0.06 : 0.02);
      this.effects.spawnParticles({ x: actor.pos.x, y: actor.pos.y + actor.mid, z: actor.pos.z }, {
        count: 7, colors: ['#9fefff', '#ffffff'], speed: [1, 3], direction: { x: -nx, y: 0.25, z: -nz }, spread: 0.7, size: [0.05, 0.13], life: [0.2, 0.4],
      });
    }
  }

  // ------------------------------------------------------------------ câmera
  applyLook(dt) {
    const { dx, dy } = this.input.consumeMouse();
    const sens = 0.0024;
    if (this.locked) this.cam.orbit = clamp(this.cam.orbit - dx * sens, -1.0, 1.0);
    else this.cam.yaw -= dx * sens;
    this.cam.pitch = clamp(this.cam.pitch + dy * sens, -0.12, 0.72);

    const arrow = (c) => (this.input.isDown(c) && !settings.keyUsed(c) ? 1 : 0);
    const left = arrow('ArrowLeft');
    const right = arrow('ArrowRight');
    const up = arrow('ArrowUp');
    const down = arrow('ArrowDown');
    const { lookX, lookY } = this.input.commands(1);
    const turn = (right - left - lookX * 1.35) * 1.9 * dt;
    if (this.locked) this.cam.orbit = clamp(this.cam.orbit + turn, -1.0, 1.0);
    else this.cam.yaw += turn;
    this.cam.pitch = clamp(this.cam.pitch + (down - up + lookY) * 1.25 * dt, -0.12, 0.72);
  }

  snapCamera() {
    this.cam.orbit = 0;
    this.updateCamera(0.016, true);
  }

  updateCamera(dt, snap = false) {
    const player = this.me, rival = this.foe;
    if (!player || !rival) return;
    if (!snap && this.phase === 'fight' && !player.dead && !this.versus) this.applyLook(dt);

    const focusX = player.pos.x, body = clamp(0.42 + 0.58 * player.size, 0.6, 1.6), focusY = player.pos.y + player.headY * 0.7, focusZ = player.pos.z;
    const dx = rival.pos.x - player.pos.x, dz = rival.pos.z - player.pos.z;
    const sep = Math.hypot(dx, dz);
    const baseYaw = sep > 0.001 ? yawFromDir(dx, dz) : this.cam.yaw;
    this.cam.baseYaw = baseYaw;
    this.cam.sep = sep;

    // gigante contra pequenino: sobe e abre para o lado, para não esconder o rival
    const over = clamp(player.size - rival.size, 0, 1.7) * clamp(1.5 - sep * 0.1, 0.3, 1);
    if (this.versus) {
      // dois jogadores: visão de lado, do lado mais próximo do atual para não girar à toa
      const a = baseYaw + Math.PI / 2, b = baseYaw - Math.PI / 2;
      const side = snap || Math.cos(a - this.cam.yaw) >= Math.cos(b - this.cam.yaw) ? a : b;
      if (snap) this.cam.yaw = a;
      else if (sep > 1.4) this.cam.yaw = dampAngle(this.cam.yaw, side, 2.2, dt);
    } else if (this.locked) {
      const targetYaw = baseYaw + this.cam.orbit + Math.min(0.5, over * 0.42);
      this.cam.yaw = snap ? targetYaw : dampAngle(this.cam.yaw, targetYaw, 6.5, dt);
    } else if (snap) {
      this.cam.yaw = baseYaw;
    }

    const fwdX = Math.sin(this.cam.yaw), fwdZ = Math.cos(this.cam.yaw);
    const rightX = -fwdZ, rightZ = fwdX;
    const zoom = this.introCam;
    const sepExtra = clamp((sep - 5) * 0.15, 0, 2.2);
    let dist = 7.3 * body + sepExtra + Math.max(0, rival.size - player.size) * 0.9 + zoom * 3.4 + this.zoomKick;
    const shoulder = 1.6 * body + zoom * 1.0 + over * 0.9;
    if (this.phase === 'finish' || this.phase === 'result') dist *= 0.93;
    const pitch = this.cam.pitch + zoom * 0.035;
    const cp = Math.cos(pitch), sp = Math.sin(pitch);

    let desX = focusX - fwdX * dist * cp + rightX * shoulder;
    let desY = focusY + 1.12 * body + dist * sp + zoom * 0.75 + over * 0.7;
    let desZ = focusZ - fwdZ * dist * cp + rightZ * shoulder;
    desY = Math.max(0.6, desY);
    // perto da borda a câmera recua menos e sobe, para não entrar no cenário
    const camR = Math.hypot(desX, desZ), limit = ARENA_RADIUS + 1.8;
    if (camR > limit) { desX *= limit / camR; desZ *= limit / camR; desY += Math.min(2.2, (camR - limit) * 0.32); }

    const ahead = this.locked ? clamp(sep * 0.48, 2.6, 7.2) : 5.0;
    let lookX = focusX + fwdX * ahead + rightX * shoulder * 0.5;
    let lookY = focusY + 0.22 + pitch * 1.5 + clamp((rival.headY - player.headY) * 0.22, -0.3, 0.7) - over * 0.45;
    let lookZ = focusZ + fwdZ * ahead + rightZ * shoulder * 0.5;

    if (this.versus) {
      // enquadra os dois: recua com a distância e, na borda da quadra, sobe
      const mx = (player.pos.x + rival.pos.x) / 2, mz = (player.pos.z + rival.pos.z) / 2, my = (player.pos.y + rival.pos.y) / 2;
      const half = Math.min(1, this.camera.aspect * 0.56), far = Math.max(8.2, (sep * 0.5 + 2.8) / half) + Math.abs(player.pos.y - rival.pos.y) * 0.5 + zoom * 3 + this.zoomKick;
      desX = mx - fwdX * far * 0.96; desZ = mz - fwdZ * far * 0.96; desY = my + 1.5 + far * 0.26;
      const cr = Math.hypot(desX, desZ);
      if (cr > limit) { desX *= limit / cr; desZ *= limit / cr; desY += (cr - limit) * 0.8; }
      lookX = mx; lookY = my + 0.55 * Math.max(player.headY, rival.headY, 1.6); lookZ = mz;
    }

    if (snap) {
      this.cam.pos.set(desX, desY, desZ);
      this.cam.look.set(lookX, lookY, lookZ);
    } else {
      const kp = 1 - Math.exp(-11 * dt);
      const kl = 1 - Math.exp(-13 * dt);
      this.cam.pos.x = lerp(this.cam.pos.x, desX, kp);
      this.cam.pos.y = lerp(this.cam.pos.y, desY, kp);
      this.cam.pos.z = lerp(this.cam.pos.z, desZ, kp);
      this.cam.look.x = lerp(this.cam.look.x, lookX, kl);
      this.cam.look.y = lerp(this.cam.look.y, lookY, kl);
      this.cam.look.z = lerp(this.cam.look.z, lookZ, kl);
    }

    let shx = 0, shy = 0, shz = 0;
    if (this.shake > 0.002 && !snap) {
      const s = this.shake * this.shake * 0.38;
      shx = rand(-s, s);
      shy = rand(-s, s);
      shz = rand(-s, s);
      this.shake *= Math.exp(-7.5 * dt);
    } else if (snap) {
      this.shake = 0;
    }

    this.camera.position.set(this.cam.pos.x + shx, this.cam.pos.y + shy, this.cam.pos.z + shz);
    _look.set(this.cam.look.x + shx * 0.2, this.cam.look.y + shy * 0.2, this.cam.look.z + shz * 0.2);
    this.camera.lookAt(_look);
    // "soco" de câmera: FOV e distância reagem ao impacto e voltam suavemente
    if (!snap) {
      const fk = Math.exp(-8.5 * dt);
      this.fovKick *= fk;
      this.zoomKick *= Math.exp(-7 * dt);
      if (Math.abs(this.fovKick) < 0.002) this.fovKick = 0;
      if (Math.abs(this.zoomKick) < 0.002) this.zoomKick = 0;
    }
    const baseFov = 60 + zoom * 4.5;
    const fov = baseFov + this.fovKick * 7.5;
    if (Math.abs(this.camera.fov - fov) > 0.01) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    if (this.introCam > 0 && this.phase === 'fight' && !snap) {
      this.introCam = Math.max(0, this.introCam - dt * 1.15);
    }
  }

  // ------------------------------------------------------------------ helpers
  addShake(amount, fovPunch = 0, zoomPunch = 0) {
    this.shake = Math.min(1, Math.max(this.shake, amount));
    if (fovPunch) this.fovKick = Math.max(this.fovKick, fovPunch);
    if (zoomPunch) this.zoomKick = Math.min(this.zoomKick, zoomPunch);
  }

  // Quanto o tamanho dos dois muda a distância de um golpe corpo a corpo: o
  // alcance é contado de pele a pele, não de centro a centro.
  bulk(a, b) { return a.radius + b.radius - 1.0; }

  opponentOf(actor) {
    return actor === this.player ? this.rival : this.player;
  }

  isActorLocked(actor) {
    return this.online || actor.isPlayer ? actor.lockOn : true;
  }

  // para onde o golpe vai sem alvo: a câmera de quem joga, ou a frente do bot
  aimYaw(actor) {
    return this.online ? actor.lookYaw : actor.isPlayer ? this.cam.yaw : actor.yaw;
  }

  horizontalDistance(a, b) {
    return Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z);
  }
}

Object.assign(Battle.prototype, combatMethods, projectileMethods, cinematicMethods, trainerMethods, obstacleMethods, entranceMethods);
