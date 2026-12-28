import * as THREE from 'three';
import { attackOf } from './attacks.js';
import { BALANCE, CHARACTERS, COMBAT, GUARD } from './config.js';
import { clamp } from './utils.js';
import { createCharacterModel } from './characters.js';
import { playTrack } from './choreo.js';

const WHITE = new THREE.Color(1, 1, 1);
const smooth = (t) => {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
};

export class Combatant {
  constructor(battle, charId, isPlayer, x, z, yaw) {
    this.battle = battle;
    this.charId = charId;
    this.char = CHARACTERS[charId];
    this.isPlayer = isPlayer;
    this.type = this.char.type;
    this.radius = this.char.radius;
    const [life, power] = BALANCE[charId] || [1, 1];
    this.maxHp = Math.round(this.char.maxHp * COMBAT.vitality * life);
    this.power = power;
    this.hp = this.maxHp;

    this.root = createCharacterModel(charId);
    this.root.position.set(x, 0, z);
    this.root.rotation.y = yaw;
    this.pos = this.root.position;
    this.yaw = yaw;
    battle.group.add(this.root);

    this.moveVel = new THREE.Vector3();
    this.extVel = new THREE.Vector3();
    this.moveDir = new THREE.Vector3();
    this.vy = 0;
    this.grounded = true;
    this.jumpsLeft = 1;
    this.airDashUsed = false;
    // variantes de animação sorteadas em battle.tryJump (animVariants.js)
    this.airMove = null; // pulo duplo em curso (air-moves.js)
    this.jumpVariant = null; // pulo simples: 'impulso' | 'felino'

    this.action = null;
    this.channel = null;
    this.dash = null;
    this.hitStun = 0;
    this.chain = 0; // golpes seguidos que está levando
    this.guardAt = -9; // quando ergueu a guarda (defesa perfeita)
    this.guardOffAt = -9;
    this.invuln = 0;
    this.flash = 0;
    this._flashing = false;
    this.basicQueuedAt = -999;
    this.auraTimer = 0;
    this.auraColor = '#ffe14d';
    this.barrierCooldown = 0;

    this.cooldowns = [0, 0, 0, 0];
    this.dashCooldown = 0;
    this.grabCooldown = 0;
    this.guardActive = false;
    this.guardHeld = false;
    this.guardMeter = GUARD.max;
    this.guardMax = GUARD.max;
    this.guardBreakTimer = 0;
    this.guardRegenDelay = 0;
    this.guardFlash = 0;
    this.cinematic = null;

    this.dead = false;
    this.deathTime = 0;

    this.buffs = { speed: 0, speedMult: 1, damage: 0, damageMult: 1, slow: 0, slowMult: 1, guard: 0, guardMult: 1 };
    this.shield = 0;
    this.shieldMax = 0;
    this.shieldTime = 0;

    this.combo = { count: 0, timer: 0, damage: 0 };
    this.stats = {
      damageDealt: 0, damageTaken: 0, maxCombo: 0, basicHits: 0,
      abilityHits: 0, abilitiesUsed: 0, dodges: 0, healing: 0, blocks: 0, guardBreaks: 0,
    };

    this.ai = {
      think: 0.7, strafeDir: Math.random() < 0.5 ? 1 : -1, strafeTimer: 1.8,
      comboPlan: 1, lastBuff: -10, lastHeal: -10, dodgeCooldown: 0, approachCooldown: 2,
      dodgedProjectiles: new Set(), dodgedHazard: new Set(), dodgedChannel: null, dodgedDash: null,
      guardUntil: 0, guardCooldown: 0, grabCooldown: 0,
    };

    this.runPhase = 0;
    this.buffParticles = 0;

    const rig = this.root.userData.rig;
    this.rig = rig;
    // medidas do corpo: 1 equivale a um lutador de 1,95 unidade
    const top = rig?.top || 1.95;
    this.size = top / 1.95;
    this.mid = top * 0.5;
    this.headY = top + 0.12;
    this.radius = clamp(this.char.radius * (rig?.size || 1) ** 0.8, 0.26, 1.3);
    this.flashMats = (this.root.userData.materials || [])
      .filter((m) => m && m.emissive && m.emissive.isColor && (m.isMeshToonMaterial || m.isMeshStandardMaterial))
      .map((m) => ({ mat: m, color: m.emissive.clone(), intensity: m.emissiveIntensity ?? 1 }));
  }

  get facingX() { return Math.sin(this.yaw); }
  get facingZ() { return Math.cos(this.yaw); }
  get centerY() { return this.pos.y + this.mid; }
  get chest() { return new THREE.Vector3(this.pos.x, this.centerY, this.pos.z); }
}

function resetPivots(rig) {
  const p = rig.base;
  rig.visual.position.set(0, 0, 0);
  rig.visual.rotation.copy(p.visual);
  if (rig.head) rig.head.rotation.copy(p.head);
  if (rig.armL) rig.armL.rotation.copy(p.armL);
  if (rig.armR) rig.armR.rotation.copy(p.armR);
  if (rig.legL) rig.legL.rotation.copy(p.legL);
  if (rig.legR) rig.legR.rotation.copy(p.legR);
  if (rig.tail) rig.tail.rotation.copy(p.tail);
  if (rig.bulb) rig.bulb.rotation.copy(p.bulb);
}

export function updateActorVisual(actor, dt) {
  const rig = actor.rig;
  const p = rig.base;
  const t = actor.battle.time + rig.phase;

  // flash de dano
  if (actor.flash > 0 || actor._flashing) {
    const k = clamp(actor.flash / 0.12, 0, 1);
    for (const f of actor.flashMats) {
      f.mat.emissive.copy(f.color).lerp(WHITE, k);
      f.mat.emissiveIntensity = f.intensity + k * 2.6;
    }
    actor._flashing = actor.flash > 0;
  }

  resetPivots(rig);
  if (rig.glb && !rig.glb.hasBoneAnim) rig.visual.scale.set(1, 1, 1);

  // escudo
  if (rig.bubble) {
    const show = actor.shield > 0 && !actor.dead;
    rig.bubble.visible = show;
    if (show) {
      rig.bubble.scale.setScalar(1 + Math.sin(t * 5) * 0.025);
      rig.bubble.userData.inner.rotation.y += dt * 0.45;
      rig.bubble.userData.inner.rotation.x += dt * 0.18;
    }
  }

  // ------------------------------------------ animação de esqueleto (GLB)
  if (rig.glb) {
    let state = 'idle';
    let trig = null;
    if (actor.dead) state = 'ko';
    else if (actor.dash) { state = 'jumpE'; trig = actor.dash; }
    else if (actor.channel || actor.action?.type === 'cast') { state = 'cast'; trig = actor.channel || actor.action; }
    else if (actor.action?.type === 'attack') { state = 'attack'; trig = actor.action; }
    else if (!actor.grounded) { state = 'jumpS'; trig = 'air'; }
    else if (actor.moveVel.lengthSq() > 0.4) state = 'run';
    rig.glb.update(state, dt, trig, actor);
  }
  // Modelos com ossos animados (boneAnim.js): braços, pernas, tronco, cabeça e
  // cauda já se movem pelos ossos; o bloco procedural abaixo (que balançava o
  // corpo inteiro) fica só para os modelos procedurais e para o Bulbasaur (clipes).
  const boneAnim = !!rig.glb?.hasBoneAnim;

  // ------------------------------------------------ nocaute
  if (actor.dead) {
    const k = 1 - Math.pow(1 - clamp(actor.deathTime / 0.6, 0, 1), 3);
    if (boneAnim) {
      // queda com peso: acelera, quica de leve e assenta
      const fall = 1 - Math.pow(1 - clamp(actor.deathTime / 0.55, 0, 1), 3);
      const bt = clamp((actor.deathTime - 0.34) / 0.48, 0, 1);
      const bounce = Math.sin(bt * Math.PI) * Math.exp(-bt * 2.4);
      rig.visual.scale.set(1, 1, 1);
      rig.visual.rotation.x += -1.22 * fall + 0.11 * bounce;
      rig.visual.rotation.z += 0.05 * Math.sin(actor.deathTime * 2.2) * (1 - fall * 0.5);
      rig.visual.position.y += 0.24 * fall + 0.13 * bounce;
    } else {
      rig.visual.rotation.x += -1.45 * k;
      rig.visual.position.y += 0.34 * k;
      if (rig.armL) { rig.armL.rotation.x += -0.55 * k; rig.armL.rotation.z -= 0.85 * k; }
      if (rig.armR) { rig.armR.rotation.x += -0.55 * k; rig.armR.rotation.z += 0.85 * k; }
      if (rig.head) rig.head.rotation.x += -0.25 * k;
      if (rig.legL) rig.legL.rotation.x += -0.25 * k;
      if (rig.legR) rig.legR.rotation.x += 0.2 * k;
    }
    return;
  }

  if (boneAnim) {
    // deslocamento/inclinação/escala do corpo calculados por boneAnim.js
    const out = rig.boneOut;
    if (out) {
      rig.visual.position.set(out.x, out.y, out.z);
      rig.visual.rotation.set(out.rx, out.ry, out.rz);
      rig.visual.scale.set(out.sx, out.sy, out.sz);
    }
    // finalizador do combo: giro completo do corpo com um pequeno impulso,
    // com o giro concluído já no momento do impacto (hitTime)
    if (actor.action?.type === 'attack' && actor.action.step === 2 && !attackOf(rig.bones?.style.attack, 2)?.w) {
      const a = actor.action;
      const pr = clamp(a.time / a.dur, 0, 1);
      const hp = clamp((a.hitTime ?? 0.16) / a.dur, 0.2, 0.6);
      const spin = smooth(clamp((pr - 0.03) / Math.max(0.18, hp * 1.55 - 0.03), 0, 1));
      rig.visual.rotation.y += spin * Math.PI * 2;
      rig.visual.position.y += Math.sin(clamp((pr - 0.02) / 0.8, 0, 1) * Math.PI) * 0.13;
    }
    return;
  }

  // ------------------------------------------------------------------------
  // Modelos de clipe (ex.: Bulbasaur): o mixer cuida do ciclo base e os
  // blocos abaixo acrescentam linguagem corporal, inércia e reações.
  // ------------------------------------------------------------------------
  // pouso/decolagem: amortece com squash
  {
    const prevGrounded = rig.lastGroundedClip ?? true;
    if (actor.grounded && !prevGrounded && (rig.prevVyClip || 0) < -2.5) {
      rig.landClipTimer = 0.24;
      rig.landClipPower = clamp(1 + (-(rig.prevVyClip || 0) - 9) * 0.035, 1, 1.7);
    }
    if (!actor.grounded && prevGrounded && actor.vy > 2) rig.jumpClipTimer = 0.2;
    rig.lastGroundedClip = actor.grounded;
    rig.prevVyClip = actor.vy;
    rig.landClipTimer = Math.max(0, (rig.landClipTimer || 0) - dt);
    rig.jumpClipTimer = Math.max(0, (rig.jumpClipTimer || 0) - dt);
  }

  // ao correr, o corpo gira suavemente para a direção do movimento (mesmo
  // encarando o oponente para mirar) e volta ao normal ao parar
  const runningClip = actor.grounded && !actor.dash && !actor.channel && !actor.action && !actor.guardActive
    && actor.hitStun <= 0.02 && actor.moveVel.lengthSq() > 0.4;
  {
    let targetYaw = 0;
    if (runningClip && actor.moveDir && actor.moveDir.lengthSq() > 0.1) {
      const sy = Math.sin(actor.yaw), cy = Math.cos(actor.yaw);
      const lx = actor.moveVel.x * cy - actor.moveVel.z * sy;
      const lz = actor.moveVel.x * sy + actor.moveVel.z * cy;
      targetYaw = Math.atan2(lx, lz);
    }
    rig.clipYaw = rig.clipYaw || 0;
    rig.clipYaw += (targetYaw - rig.clipYaw) * (1 - Math.exp(-(targetYaw !== 0 ? 10 : 15) * dt));
    if (Math.abs(rig.clipYaw) < 0.004) rig.clipYaw = 0;
    rig.visual.rotation.y += rig.clipYaw;
  }
  // inclinação para frente conforme a velocidade (peso na arrancada/corrida)
  // apenas nos modelos de clipe (ex.: Bulbasaur)
  if (rig.glb) {
    const spN = clamp((actor.moveVel?.length?.() || 0) / (actor.char?.speed || 8), 0, 1.3);
    const leanTarget = runningClip ? 0.075 * spN : 0;
    rig.clipLean = (rig.clipLean || 0) + (leanTarget - (rig.clipLean || 0)) * (1 - Math.exp(-9 * dt));
    if (Math.abs(rig.clipLean) < 0.002) rig.clipLean = 0;
    rig.visual.rotation.x += rig.clipLean;
  }

  // arremesso: cambalhota no ar girando em torno do centro do corpo
  if (!actor.grounded && (actor.launched || 0) > 0.001) {
    const rt = rig.clipTumble || (rig.clipTumble = { active: false, angle: 0, speed: 0, dir: -1 });
    if (!rt.active) {
      rt.active = true;
      rt.angle = 0;
      const vy0 = Math.max(actor.vy || 0, 0);
      const y0 = Math.max(actor.pos?.y || 0, 0);
      const g = 30;
      const tAir = (vy0 + Math.sqrt(vy0 * vy0 + 2 * g * y0)) / g;
      rt.speed = (Math.PI * 2) / clamp(tAir, 0.34, 0.95);
      let back = 1;
      if (actor.hitDir) {
        back = -(Math.sin(actor.yaw) * actor.hitDir.x + Math.cos(actor.yaw) * actor.hitDir.z);
      }
      rt.dir = back >= -0.15 ? -1 : 1;
    }
    rt.angle += rt.dir * rt.speed * dt;
    const th = rt.angle, h = 0.78;
    rig.visual.rotation.x = th;
    rig.visual.position.y = h * (1 - Math.cos(th));
    rig.visual.position.z = -h * Math.sin(th);
    return;
  }
  if (rig.clipTumble?.active) { rig.clipTumble.active = false; rig.clipTumble.angle = 0; }

  // pulo duplo (modelos com clipes): só o giro do corpo
  if (!actor.grounded && actor.airMove) {
    const o = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 };
    playTrack({ parts: {}, height: rig.top }, actor.airMove.def.keys, actor.airMove.t, { add() {}, addSpine() {}, out: o });
    rig.visual.rotation.set(o.rx, o.ry, o.rz);
    rig.visual.position.set(o.x, o.y, o.z);
    return;
  }

  // comemoração de vitória: saltinhos e gingado
  if (actor.victory) {
    const hop = Math.abs(Math.sin(t * 6.4));
    const wig = Math.sin(t * 3.2);
    rig.visual.position.y += hop * 0.16;
    rig.visual.rotation.z += wig * 0.08;
    rig.visual.rotation.y += wig * 0.14;
    rig.visual.scale.set(1 - 0.035 * hop, 1 + 0.06 * hop, 1 - 0.035 * hop);
    return;
  }

  // squash/stretch de pouso e decolagem
  if (rig.landClipTimer > 0) {
    const lp = 1 - rig.landClipTimer / 0.24;
    const sq = Math.sin(lp * Math.PI) * (1 - 0.25 * lp) * (rig.landClipPower || 1);
    rig.visual.position.y -= 0.08 * sq;
    rig.visual.scale.set(1 + 0.07 * sq, 1 - 0.1 * sq, 1 + 0.07 * sq);
  } else if (rig.jumpClipTimer > 0) {
    const jp = 1 - rig.jumpClipTimer / 0.2;
    const st = Math.sin(jp * Math.PI);
    rig.visual.scale.set(1 - 0.04 * st, 1 + 0.07 * st, 1 - 0.04 * st);
  }

  const isQuad = rig.body === 'quadruped' || actor.charId === 'bulbasaur';
  let tailAnimated = false;

  if (actor.cinematic) {
    // --------------------------------------------- cutscene de agarrão
    const c = actor.cinematic;
    const t = clamp((c.time || 0) / 3, 0, 1);
    const flail = Math.sin(t * Math.PI * 6);
    if (c.role === 'attacker') {
      const lift = smooth(clamp((t - 0.15) / 0.35, 0, 1));
      const slam = smooth(clamp((t - 0.62) / 0.18, 0, 1));
      rig.visual.rotation.x += 0.12 * lift - 0.22 * slam;
      rig.visual.position.y += 0.06 * lift + 0.12 * slam;
      if (rig.armL) { rig.armL.rotation.x += -1.45 * lift + 0.95 * slam; rig.armL.rotation.z -= 0.45 * lift; }
      if (rig.armR) { rig.armR.rotation.x += -1.45 * lift + 0.95 * slam; rig.armR.rotation.z += 0.45 * lift; }
      if (rig.head) rig.head.rotation.x += 0.08 * lift;
    } else {
      const spin = smooth(clamp((t - 0.5) / 0.5, 0, 1));
      rig.visual.rotation.z += flail * 0.18 * (1 - spin);
      rig.visual.rotation.x += -0.35 * (1 - spin) + 0.5 * spin;
      if (rig.armL) { rig.armL.rotation.x += 0.8 + flail * 0.3; rig.armL.rotation.z -= 0.9; }
      if (rig.armR) { rig.armR.rotation.x += 0.8 - flail * 0.3; rig.armR.rotation.z += 0.9; }
      if (rig.legL) rig.legL.rotation.x += -0.5 + flail * 0.4;
      if (rig.legR) rig.legR.rotation.x += -0.5 - flail * 0.4;
      if (rig.head) rig.head.rotation.x += -0.3;
    }
    return;
  }

  if (actor.guardBreakTimer > 0) {
    // ------------------------------------------------ guarda quebrada
    const k = clamp(actor.guardBreakTimer / 1.2, 0, 1);
    rig.visual.rotation.x += -0.22 * k;
    rig.visual.position.y -= 0.05 * k;
    if (rig.armL) { rig.armL.rotation.x += 0.55 * k; rig.armL.rotation.z -= 0.55 * k; }
    if (rig.armR) { rig.armR.rotation.x += 0.55 * k; rig.armR.rotation.z += 0.55 * k; }
    if (rig.head) rig.head.rotation.x += -0.22 * k;
    if (rig.legL) rig.legL.rotation.x += -0.15 * k;
    if (rig.legR) rig.legR.rotation.x += 0.12 * k;
  } else if (actor.guardActive) {
    // ------------------------------------------------------ guarda alta
    const breathe = Math.sin(t * 6) * 0.02;
    rig.visual.rotation.x += 0.1;
    rig.visual.position.y -= 0.045;
    if (rig.armL) { rig.armL.rotation.x += -1.15 + breathe; rig.armL.rotation.z -= 0.5; }
    if (rig.armR) { rig.armR.rotation.x += -1.15 - breathe; rig.armR.rotation.z += 0.5; }
    if (rig.legL) rig.legL.rotation.x += -0.16;
    if (rig.legR) rig.legR.rotation.x += -0.3;
    if (rig.head) rig.head.rotation.x += 0.05;
  } else if (actor.dash) {
    // ------------------------------------------------- investida / esquiva
    rig.visual.rotation.x += 0.46;
    rig.visual.position.y += 0.08;
    if (rig.armL) rig.armL.rotation.x += 0.9;
    if (rig.armR) rig.armR.rotation.x += 0.9;
    if (rig.legL) rig.legL.rotation.x += 0.55;
    if (rig.legR) rig.legR.rotation.x += -0.4;
    if (rig.tail) { rig.tail.rotation.x -= 0.25; tailAnimated = true; }
  } else if (actor.channel) {
    // ---------------------------------------------------------- canalização
    const ch = actor.channel;
    const charging = ch.time < ch.chargeTime;
    const elev = Math.asin(clamp(ch.dir.y, -1, 1));
    if (charging) {
      rig.visual.rotation.x += -0.08;
      rig.visual.position.x += Math.sin(t * 55) * 0.018;
      if (rig.armL) { rig.armL.rotation.x += -0.95; rig.armL.rotation.z -= 0.2; }
      if (rig.armR) { rig.armR.rotation.x += -0.95; rig.armR.rotation.z += 0.2; }
      if (rig.legL) rig.legL.rotation.x += -0.16;
      if (rig.legR) rig.legR.rotation.x += 0.16;
    } else {
      rig.visual.rotation.x += 0.11;
      rig.visual.position.x += Math.sin(t * 70) * 0.012;
      if (rig.armL) rig.armL.rotation.x += -1.5 - elev * 0.75;
      if (rig.armR) rig.armR.rotation.x += -1.5 - elev * 0.75;
      if (rig.legL) rig.legL.rotation.x += -0.24;
      if (rig.legR) rig.legR.rotation.x += 0.24;
    }
  } else if (actor.action?.type === 'attack') {
    // ----------------------------------------------------------- combo básico
    const a = actor.action;
    const pr = clamp(a.time / a.dur, 0, 1);
    if (a.step === 2) {
      const spin = smooth(clamp(pr / 0.82, 0, 1));
      rig.visual.rotation.y += spin * Math.PI * 2;
      rig.visual.rotation.x += 0.2 * Math.sin(Math.min(1, pr * 2) * Math.PI * 0.5);
      rig.visual.position.y += Math.sin(pr * Math.PI) * 0.22;
      if (rig.armL) { rig.armL.rotation.x += -1.0; rig.armL.rotation.z -= 1.15; }
      if (rig.armR) { rig.armR.rotation.x += -1.0; rig.armR.rotation.z += 1.15; }
      if (rig.legL) rig.legL.rotation.x += -0.2;
      if (rig.legR) rig.legR.rotation.x += 0.2;
      if (rig.tail) { rig.tail.rotation.y += Math.sin(pr * Math.PI * 2) * 0.3; tailAnimated = true; }
    } else {
      const k = smooth((pr - 0.12) / 0.42);
      const side = a.step === 0 ? 1 : -1;
      const swing = 0.75 - 3.0 * k;
      rig.visual.rotation.y += side * (0.38 - 0.8 * k);
      rig.visual.rotation.x += 0.12 * k;
      rig.visual.position.y += Math.sin(Math.min(1, pr * 1.6) * Math.PI) * 0.06;
      if (a.step === 0) {
        if (rig.armL) rig.armL.rotation.x += swing;
        if (rig.armR) rig.armR.rotation.x += 0.55;
        if (rig.legR) rig.legR.rotation.x += -0.22 * k;
      } else {
        if (rig.armR) rig.armR.rotation.x += swing;
        if (rig.armL) rig.armL.rotation.x += 0.55;
        if (rig.legL) rig.legL.rotation.x += -0.22 * k;
      }
      if (rig.tail) { rig.tail.rotation.y += side * Math.sin(pr * Math.PI) * 0.45; tailAnimated = true; }
    }
  } else if (actor.action?.type === 'cast') {
    // ------------------------------------------------------------- habilidades
    const kind = actor.action.kind;
    const pr = clamp(actor.action.time / actor.action.dur, 0, 1);
    const burst = Math.sin(pr * Math.PI);
    if (kind === 'buff' || kind === 'heal') {
      rig.visual.position.y += burst * 0.16 + Math.sin(t * 12) * 0.02;
      rig.visual.rotation.x += -0.06;
      if (rig.armL) { rig.armL.rotation.x += -2.45; rig.armL.rotation.z -= 0.3; }
      if (rig.armR) { rig.armR.rotation.x += -2.45; rig.armR.rotation.z += 0.3; }
      if (rig.head) rig.head.rotation.x += -0.15;
    } else if (kind === 'shield') {
      rig.visual.position.y += burst * 0.08;
      if (rig.armL) { rig.armL.rotation.x += -0.4; rig.armL.rotation.z -= 1.15; }
      if (rig.armR) { rig.armR.rotation.x += -0.4; rig.armR.rotation.z += 1.15; }
    } else {
      rig.visual.rotation.x += 0.1 * burst;
      if (rig.armL) rig.armL.rotation.x += -1.5 * burst;
      if (rig.armR) rig.armR.rotation.x += -1.5 * burst;
      if (rig.legL) rig.legL.rotation.x += -0.18 * burst;
      if (rig.legR) rig.legR.rotation.x += 0.18 * burst;
    }
  } else if (actor.hitStun > 0) {
    // --------------------------------------------------------------- atordoado
    const k = clamp(actor.hitStun / 0.3, 0, 1);
    rig.visual.rotation.x += -0.25 * k;
    rig.visual.position.x += Math.sin(t * 68) * 0.03 * k;
    if (rig.armL) rig.armL.rotation.x += 0.65 * k;
    if (rig.armR) rig.armR.rotation.x += 0.65 * k;
    if (rig.head) rig.head.rotation.x += -0.2 * k;
  } else if (!actor.grounded) {
    // ------------------------------------------------------------------- pulo
    if (isQuad) {
      if (rig.armL) rig.armL.rotation.x += -0.85;
      if (rig.armR) rig.armR.rotation.x += -0.85;
      if (rig.legL) rig.legL.rotation.x += 0.4;
      if (rig.legR) rig.legR.rotation.x += 0.4;
    } else {
      rig.visual.rotation.x += clamp(-actor.vy * 0.016, -0.16, 0.2);
      if (rig.armL) { rig.armL.rotation.x += -1.95; rig.armL.rotation.z -= 0.18; }
      if (rig.armR) { rig.armR.rotation.x += -1.95; rig.armR.rotation.z += 0.18; }
      if (rig.legL) rig.legL.rotation.x += 0.5;
      if (rig.legR) rig.legR.rotation.x += -0.32;
    }
    if (rig.tail) { rig.tail.rotation.x += -0.2; tailAnimated = true; }
  } else if (actor.moveVel.lengthSq() > 0.4) {
    // ------------------------------------------------------------------- correr
    const sp = actor.moveVel.length();
    actor.runPhase += dt * (5.2 + sp * 1.35);
    const amp = clamp(sp / actor.char.speed, 0.25, 1.15);
    const s = Math.sin(actor.runPhase);
    rig.visual.position.y += Math.abs(Math.sin(actor.runPhase)) * 0.055 * amp;
    rig.visual.rotation.x += 0.1 * amp;
    rig.visual.rotation.z += s * 0.035 * amp;
    if (rig.armL) rig.armL.rotation.x += s * 0.78 * amp;
    if (rig.legR) rig.legR.rotation.x += s * 0.78 * amp;
    if (rig.armR) rig.armR.rotation.x += -s * 0.78 * amp;
    if (rig.legL) rig.legL.rotation.x += -s * 0.78 * amp;
    if (rig.head) rig.head.rotation.x += -0.035 * amp;
    if (rig.tail) { rig.tail.rotation.y += s * 0.18 * amp; tailAnimated = true; }
  } else {
    // -------------------------------------------------------------------- idle
    rig.visual.position.y += Math.sin(t * 2.3) * 0.035;
    rig.visual.rotation.z += Math.sin(t * 1.35) * 0.022;
    if (rig.head) {
      rig.head.rotation.x += Math.sin(t * 2.3 + 0.5) * 0.035;
      rig.head.rotation.y += Math.sin(t * 0.9) * 0.07;
    }
    if (rig.armL) rig.armL.rotation.x += Math.sin(t * 2.3 + 0.6) * 0.09;
    if (rig.armR) rig.armR.rotation.x += Math.sin(t * 2.3 + 1.9) * 0.09;
    if (rig.tail) { rig.tail.rotation.y += Math.sin(t * 3.1) * 0.2; tailAnimated = true; }
  }

  // ---------------------------------------------- secundários (orelhas, fogo)
  rig.ears.forEach((ear, i) => {
    const base = ear.userData.baseRot;
    ear.rotation.set(base.x, base.y, base.z + Math.sin(t * 2.7 + i * 1.3) * 0.035);
  });
  if (rig.tail && !tailAnimated) rig.tail.rotation.y += Math.sin(t * 3.1) * 0.16;
  if (rig.bulb) rig.bulb.rotation.x += Math.sin(t * 2.0) * 0.03;
  if (rig.tailFlame && rig.flameBase) {
    const f = 1 + Math.sin(t * 13) * 0.1 + Math.sin(t * 7.3) * 0.06;
    rig.tailFlame.scale.set(rig.flameBase.x * (1 + Math.sin(t * 9) * 0.07), rig.flameBase.y * f, rig.flameBase.z);
  }
}
