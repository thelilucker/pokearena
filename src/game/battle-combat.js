import { BATTLE_TIME, COMBAT, GUARD, PROPS, TYPES, typeMultiplier } from './config.js';
import { clamp, yawFromDir } from './utils.js';
import { audio } from './audio.js';
import { addResult } from './record.js';
import { elementOf } from './effects.js';

const TYPE_PARTICLES = {
  eletrico: ['#fff7b0', '#ffe14d', '#7df9ff'],
  fogo: ['#fff1a8', '#ff8a3d', '#ff4a1a'],
  agua: ['#e8fbff', '#6fd6ff', '#2e86ff'],
  planta: ['#f0ffd0', '#86ff70', '#2fae55'],
};

export const combatMethods = {
  // ------------------------------------------------------------ ataque básico
  requestBasic(actor) {
    if (!actor || actor.dead || this.phase !== 'fight') return;
    if (actor.channel) return;
    if (actor.action?.type === 'attack') {
      actor.basicQueuedAt = this.time;
      return;
    }
    if (actor.hitStun > 0.02 || actor.dash || actor.action) {
      actor.basicQueuedAt = this.time;
      return;
    }
    this.startBasicAttack(actor, 0);
  },

  startBasicAttack(actor, step = 0) {
    if (actor.dead || actor.channel || this.phase !== 'fight') return false;
    const def = actor.char.basic.steps[step];
    const opp = this.opponentOf(actor);
    let aimYaw;
    let dirX, dirZ;
    let targetOpp = null;

    if (opp && !opp.dead) {
      const tdx = opp.pos.x - actor.pos.x;
      const tdz = opp.pos.z - actor.pos.z;
      const td = Math.hypot(tdx, tdz) || 1;
      let useTarget = this.isActorLocked(actor);
      if (!useTarget && td <= 5.4) {
        const look = this.aimYaw(actor), dot = Math.sin(look) * (tdx / td) + Math.cos(look) * (tdz / td);
        if (dot > 0.62) useTarget = true;
      }
      if (useTarget) {
        aimYaw = yawFromDir(tdx, tdz);
        dirX = tdx / td;
        dirZ = tdz / td;
        targetOpp = opp;
      }
    }
    if (aimYaw === undefined) {
      aimYaw = this.aimYaw(actor);
      dirX = Math.sin(aimYaw);
      dirZ = Math.cos(aimYaw);
    }

    // rival longe e objeto quebrável por perto: o jogador bate no objeto
    if ((actor.isPlayer || this.versus || this.online) && (!opp || this.horizontalDistance(actor, opp) > 4.6)) {
      const prop = this.nearestProp(actor, 2.2);
      if (prop) {
        aimYaw = yawFromDir(prop.x - actor.pos.x, prop.z - actor.pos.z);
        dirX = Math.sin(aimYaw);
        dirZ = Math.cos(aimYaw);
        targetOpp = null;
      }
    }

    let lungeDist = def.lunge * 0.55;
    if (targetOpp) {
      const dist = Math.hypot(targetOpp.pos.x - actor.pos.x, targetOpp.pos.z - actor.pos.z);
      lungeDist = clamp(dist - actor.radius - targetOpp.radius - 0.1, 0, def.lunge);
    }
    const lungeDur = Math.max(0.08, def.dur * 0.46);
    actor.action = {
      type: 'attack', step, def, time: 0, dur: def.dur, hitTime: def.hitTime, hitDone: false,
      aimYaw, dir: { x: dirX, z: dirZ }, lungeLeft: lungeDist, lungeDur,
      lungeSpeed: lungeDist / lungeDur, targetOpp,
    };
    actor.basicQueuedAt = -999;
    actor.yaw += ((aimYaw - actor.yaw + Math.PI * 3) % (Math.PI * 2) - Math.PI) * 0.55;
    actor.moveVel.multiplyScalar(0.2);
    audio.swing(step);
    this.effects.spawnParticles({ x: actor.pos.x, y: actor.pos.y + 0.12, z: actor.pos.z }, {
      count: 4, colors: [TYPES[actor.type].color, '#ffffff'], speed: [0.8, 2.2], size: [0.04, 0.1], life: [0.15, 0.3], radius: 0.4,
    });
    return true;
  },

  resolveBasicHit(actor, action) {
    action.hitDone = true;
    const def = action.def;
    const step = action.step;
    const opp = this.opponentOf(actor);
    const tColor = TYPES[actor.type].color;
    const colors = TYPE_PARTICLES[actor.type] || ['#ffffff', tColor];
    const dirX = action.dir.x, dirZ = action.dir.z;
    const yaw = action.aimYaw;
    this.damagePropsInArc(actor, action.dir, def.reach, def.damage);
    if (this.phase !== 'fight') return;

    if (step === 2) {
      this.effects.slash(actor.pos, yaw, { color: colors[1] || tColor, radius: def.reach * 0.98, arc: 2.5, inner: 0.48, y: actor.mid, sweep: 4.7, life: 0.3, tilt: 0.08 });
      this.effects.ring(actor.pos, { color: colors[1] || tColor, startRadius: 0.6, endRadius: def.reach * 1.15, life: 0.28, thickness: 0.14, opacity: 0.6 });
    } else {
      const side = step === 0 ? 1 : -1;
      this.effects.slash(actor.pos, yaw, { color: colors[1] || tColor, radius: def.reach * 0.8, arc: 1.9, inner: 0.58, y: actor.mid, sweep: 0.95 * side, life: 0.2, tilt: side * 0.1 });
    }

    let hit = false;
    if (opp && !opp.dead) {
      const dx = opp.pos.x - actor.pos.x, dz = opp.pos.z - actor.pos.z;
      const dist = Math.hypot(dx, dz);
      const dy = Math.abs(opp.pos.y - actor.pos.y);
      const dot = dist > 0.001 ? (dx / dist) * dirX + (dz / dist) * dirZ : 1;
      const angleOK = dot >= Math.cos(Math.min(Math.PI, def.arc * 0.55)) || dist < actor.radius + opp.radius + 0.6;
      if (dist <= def.reach + this.bulk(actor, opp) && dy <= 2.05 * Math.max(1, opp.size, actor.size) && angleOK) {
        const foe = opp.action;
        if (foe?.type === 'attack' && !foe.hitDone && foe.hitTime - foe.time <= COMBAT.clash && opp.invuln <= 0
            && dist <= foe.def.reach + this.bulk(actor, opp) && this.isFrontalHit(opp, actor, action.dir)) {
          this.clash(actor, opp);
          return;
        }
        // tempo exato para o próximo golpe da sequência alcançar o rival ainda aberto
        const next = actor.char.basic.steps[step + 1], stun = next ? def.dur - def.hitTime + next.hitTime + COMBAT.link : def.stun;
        const res = this.applyDamage(opp, def.damage, actor, {
          knockback: def.knockback, launch: def.launch || 0, stun, heavy: !!def.heavy,
          hitstop: def.hitstop, showAffinity: step === 2, dir: { x: dirX, z: dirZ }, hitType: 'basic',
        });
        hit = !!res?.hit;
        if (res?.parried) return;
        if (res?.guarded) this.recover(action, COMBAT.blocked[step]);
      }
    }
    if (!hit) this.recover(action, COMBAT.whiff[step]);

    const cx = actor.pos.x + dirX * def.reach * 0.62;
    const cz = actor.pos.z + dirZ * def.reach * 0.62;
    let hitX = cx, hitY = actor.pos.y + 0.25 * actor.size, hitZ = cz;
    if (hit && opp) {
      // impacto no peito do alvo (e não baixo, no chão)
      hitX = opp.pos.x - dirX * 0.35;
      hitY = opp.pos.y + opp.mid;
      hitZ = opp.pos.z - dirZ * 0.35;
    }
    if (hit) {
      this.effects.explosion({ x: hitX, y: hitY, z: hitZ }, {
        el: elementOf(actor),
        radius: def.heavy ? 1.9 : 1.05, color: colors[1] || tColor, colors, count: def.heavy ? 22 : 10,
        light: !!def.heavy, life: def.heavy ? 0.46 : 0.3, ring: !!def.heavy,
      });
      audio.hit(!!def.heavy);
      if (def.heavy) {
        audio.impact(actor.type === 'fogo' ? 'fire' : actor.type === 'agua' ? 'water' : actor.type === 'planta' ? 'seed' : '');
      }
    } else if (step === 2) {
      this.effects.spawnParticles({ x: cx, y: actor.pos.y + actor.mid, z: cz }, { count: 6, colors, speed: [1, 2.5], size: [0.05, 0.12], life: [0.15, 0.3] });
    }
  },

  // a volta do golpe fica mais lenta: é a hora de contra-atacar
  recover(action, extra) {
    const rest = Math.max(0.05, action.dur - action.time);
    action.pace = rest / (rest + extra);
  },

  // dois golpes no mesmo instante: ninguém se fere e os dois são empurrados
  clash(a, b) {
    const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, l = Math.hypot(dx, dz) || 1;
    for (const [who, foe, s] of [[a, b, -1], [b, a, 1]]) {
      who.action = null;
      who.basicQueuedAt = -999;
      who.hitStun = Math.max(who.hitStun, 0.24);
      who.hitDir = { x: s * dx / l, z: s * dz / l };
      const push = 8.5 * Math.min(1.25, Math.max(0.8, foe.size / who.size));
      who.extVel.x += s * (dx / l) * push;
      who.extVel.z += s * (dz / l) * push;
    }
    const p = { x: (a.pos.x + b.pos.x) / 2, y: (a.pos.y + a.mid + b.pos.y + b.mid) / 2, z: (a.pos.z + b.pos.z) / 2 };
    this.effects.explosion(p, { radius: 1.7, color: '#ffffff', colors: ['#ffffff', TYPES[a.type].color, TYPES[b.type].color], count: 22, light: true, life: 0.36, ring: true });
    audio.hit(true);
    audio.block();
    this.addShake(0.4, 0.4, -0.4);
    this.hitStop = Math.max(this.hitStop, 0.1);
  },

  // guarda no tempo certo: nada passa e quem atacou de perto fica aberto
  parry(target, source, opts) {
    const melee = source && !opts.projectile && !opts.hazard;
    target.guardFlash = 0.2;
    target.guardMeter = Math.min(target.guardMax, target.guardMeter + 18);
    target.stats.blocks += 1;
    const p = { x: target.pos.x + target.facingX * target.radius, y: target.pos.y + target.mid, z: target.pos.z + target.facingZ * target.radius };
    if (melee) {
      source.action = null;
      source.dash = null;
      source.basicQueuedAt = -999;
      source.hitStun = Math.max(source.hitStun, COMBAT.parryStun);
      source.hitDir = { x: target.facingX, z: target.facingZ };
      source.extVel.x += target.facingX * 3.2;
      source.extVel.z += target.facingZ * 3.2;
      this.hitStop = Math.max(this.hitStop, 0.13);
      this.addShake(0.3, 0.3, -0.4);
    }
    this.effects.ring(target.pos, { color: '#ffffff', startRadius: 0.5, endRadius: 2.4, life: 0.34, thickness: 0.14, opacity: 0.9 });
    this.effects.spawnParticles(p, { count: 14, colors: ['#ffffff', '#c9b6ff'], speed: [3, 7], size: [0.05, 0.13], life: [0.15, 0.32] });
    this.ui.damage({ x: target.pos.x, y: target.pos.y + target.headY, z: target.pos.z }, '', 'parry', true);
    audio.block();
    audio.guardUp();
    this.onBlock(target);
    return { hit: true, guarded: true, parried: true, damage: 0, absorbed: 0, hpDamage: 0, mult: 1, killed: false, dodged: false };
  },

  // -------------------------------------------------------------------- dano
  applyDamage(target, rawAmount, source, opts = {}) {
    if (!target || target.dead || (this.phase !== 'fight' && !opts.cinematic)) return { hit: false };
    if (target.invuln > 0) {
      if (opts.hazard || opts.projectile) {
        if (target.invuln > 0.12 && target.dash) target.stats.dodges += 1;
        this.ui.damage({ x: target.pos.x, y: target.pos.y + target.headY, z: target.pos.z }, '', 'dodge');
      }
      return { hit: false, dodged: true };
    }

    let mult = 1;
    if (opts.useType !== false && source) mult = typeMultiplier(source.type, target.type);
    let dmg = rawAmount * mult;
    const solid = !opts.cinematic && !opts.noStun && (opts.stun ?? 0.16) >= 0.1; // golpe de verdade, não um tique de feixe
    if (solid) {
      target.chain = target.hitStun > 0.01 || target.launched > 0 ? target.chain + 1 : 0;
      dmg *= COMBAT.scaling[Math.min(target.chain, COMBAT.scaling.length - 1)];
    }
    if (source) {
      dmg *= source.power;
      if (source.buffs.damage > 0) dmg *= source.buffs.damageMult;
      if (!source.isPlayer) dmg *= this.difficulty.damageScale;
    }
    if (target.buffs.guard > 0) dmg *= target.buffs.guardMult;
    dmg = Math.max(1, dmg);

    let remaining = dmg;
    let absorbed = 0;
    if (target.shield > 0) {
      absorbed = Math.min(target.shield, remaining);
      target.shield -= absorbed;
      remaining -= absorbed;
      if (target.shield <= 0) {
        target.shield = 0;
        target.shieldTime = 0;
        this.effects.ring(target.pos, { color: '#7fe8ff', startRadius: 0.8, endRadius: 2.7, life: 0.32, thickness: 0.2 });
        this.effects.spawnParticles({ x: target.pos.x, y: target.pos.y + target.mid, z: target.pos.z }, { count: 14, colors: ['#e8fbff', '#63d8ff'], speed: [2, 5], size: [0.06, 0.16], life: [0.25, 0.45] });
        audio.block();
      }
    }

    // ----------------------------------------------------------- defesa ativa
    const guarding = target.guardActive
      && !opts.grab
      && !opts.unblockable
      && target.guardBreakTimer <= 0
      && target.guardMeter > 0
      && this.isFrontalHit(target, source, opts.dir);
    if (guarding && remaining > 0) {
      if (solid && source && this.time - target.guardAt <= COMBAT.parry) return this.parry(target, source, opts);
      const drain = remaining * GUARD.drain + GUARD.drainFlat;
      target.guardMeter = Math.max(0, target.guardMeter - drain);
      target.guardRegenDelay = GUARD.regenDelay;
      target.guardFlash = 0.2;

      if (target.guardMeter <= 0) {
        // o golpe que esgota a guarda quebra a defesa e acerta em cheio
        this.breakGuard(target, source);
        remaining *= GUARD.breakVuln;
        dmg = remaining;
      } else {
        const chip = Math.max(1, dmg * GUARD.chip);
        const hpChip = Math.min(target.hp, chip);
        target.hp = Math.max(0, target.hp - chip);
        target.stats.damageTaken += hpChip + absorbed;
        target.stats.blocks += 1;
        target.flash = 0.1;
        this.ui.damage({ x: target.pos.x, y: target.pos.y + target.headY, z: target.pos.z }, '', 'block');
        const col = opts.color || '#b79bff';
        const dirX = source ? target.pos.x - source.pos.x : 0;
        const dirZ = source ? target.pos.z - source.pos.z : 0;
        this.effects.spawnParticles({ x: target.pos.x, y: target.pos.y + target.mid, z: target.pos.z }, {
          count: 9, colors: [col, '#ffffff'], speed: [1.5, 4.2],
          direction: { x: dirX, y: 0.25, z: dirZ }, spread: 0.9, size: [0.05, 0.13], life: [0.15, 0.32], radius: 0.5,
        });
        this.effects.ring(target.pos, { color: col, startRadius: 0.4, endRadius: 1.2, life: 0.22, thickness: 0.09, opacity: 0.55 });
        audio.block();
        this.onBlock(target);
        if (opts.hitstop) this.hitStop = Math.max(this.hitStop, opts.hitstop * 0.55 * (source?.isPlayer ? 1 : 0.85));
        this.addShake(source === this.me ? 0.09 : 0.06);
        if (target === this.me) this.ui.vignette('shield');
        else if (source === this.me) this.ui.vignette('hit');
        if (opts.knockback > 0) {
          let dx = 0, dz = 0;
          if (opts.dir) { dx = opts.dir.x; dz = opts.dir.z; }
          else if (source) {
            dx = target.pos.x - source.pos.x;
            dz = target.pos.z - source.pos.z;
            const l = Math.hypot(dx, dz) || 1;
            dx /= l; dz /= l;
          }
          target.extVel.x += dx * opts.knockback * 0.24;
          target.extVel.z += dz * opts.knockback * 0.24;
        }
        if (target.hp <= 0) this.knockout(target, source);
        return { hit: true, guarded: true, damage: chip, absorbed, hpDamage: hpChip, mult, killed: target.dead, dodged: false };
      }
    }

    const hpDmg = Math.min(target.hp, remaining);
    target.hp = Math.max(0, target.hp - remaining);
    target.stats.damageTaken += hpDmg + absorbed;

    const numPos = { x: target.pos.x, y: target.pos.y + target.headY, z: target.pos.z };
    const sourceKind = source === this.me ? 'hit' : 'taken';
    if (absorbed > 0 && remaining <= 0) {
      this.ui.damage(numPos, String(Math.round(absorbed)), 'shield');
    } else {
      const kind = mult > 1.2 && opts.showAffinity ? 'crit' : sourceKind;
      this.ui.damage(numPos, String(Math.round(dmg)), kind, !!opts.heavy);
    }
    if (opts.showAffinity) {
      if (mult > 1.2) {
        this.ui.affinity(mult);
        audio.announce('super');
      } else if (mult < 0.9) {
        this.ui.affinity(mult);
        audio.announce('weak');
      }
    }

    if (source && source !== target) {
      this.registerHitStats(source, opts, dmg, hpDmg + absorbed);
      this.onHit(source, target, !!opts.heavy);
    }

    target.flash = 0.12;
    if (opts.hitstop) this.hitStop = Math.max(this.hitStop, solid ? (opts.heavy ? Math.max(0.11, opts.hitstop * 1.6) : opts.hitstop * 1.7) : opts.hitstop);
    this.addShake(opts.heavy ? (source === this.me ? 0.52 : 0.32) : (source === this.me ? 0.17 : 0.1),
      opts.heavy ? 0.55 : 0.16, opts.heavy ? -0.55 : -0.08);

    if (source === this.me) this.ui.vignette(hpDmg > 0 ? (opts.heavy ? 'hit-heavy' : 'hit') : 'shield');
    else if (target === this.me && hpDmg > 0) this.ui.vignette(opts.heavy || hpDmg > target.maxHp * 0.18 ? 'hurt-heavy' : 'hurt');

    if (opts.interrupt && target.channel) this.endChannel(target, true);
    if (opts.heavy || opts.interrupt) {
      if (target.action && (target.action.type === 'cast' || opts.interrupt)) {
        const lost = target.action;
        if (lost.release) target.cooldowns[lost.index] = Math.min(target.cooldowns[lost.index], 1.5); // não chegou a sair
        target.action = null;
      }
    }
    // o golpe que entra corta o golpe do outro; o escudo inteiro segura o tranco
    const shielded = absorbed > 0 && remaining <= 0 && !opts.heavy;
    if (solid && !shielded && target.action?.type === 'attack') {
      target.action = null;
      target.basicQueuedAt = -999;
    }
    if (!opts.noStun && !shielded) target.hitStun = Math.max(target.hitStun, opts.stun ?? 0.16);
    if (solid && target.chain >= COMBAT.chainMax) { // sequência longa demais: sai voando e protegido
      opts = { ...opts, launch: Math.max(opts.launch || 0, 5), knockback: Math.max(opts.knockback || 0, 7) };
      target.invuln = Math.max(target.invuln, 0.8);
      target.chain = 0;
    }

    if (opts.knockback > 0) {
      let dx = 0, dz = 0;
      if (opts.dir) { dx = opts.dir.x; dz = opts.dir.z; }
      else if (source) {
        dx = target.pos.x - source.pos.x;
        dz = target.pos.z - source.pos.z;
        const l = Math.hypot(dx, dz) || 1;
        dx /= l; dz /= l;
      }
      const push = opts.knockback * (opts.launch > 0 ? PROPS.throwBoost : 1);
      target.extVel.x += dx * push;
      target.extVel.z += dz * push;
      // memória da direção do empurrão para a reação de dano corporal
      target.hitDir = { x: dx, z: dz };
    }
    if (opts.launch > 0) {
      target.vy = Math.max(target.vy, opts.launch);
      target.grounded = false;
      target.pos.y = Math.max(target.pos.y, 0.02);
      target.launched = 1; // cambalhota no ar ao ser arremessado
    }

    if (target.hp <= 0) {
      if (opts.cinematic) {
        target.hp = 0;
        target.pendingKO = true;
      } else {
        this.knockout(target, source);
      }
    }
    return { hit: true, damage: dmg, absorbed, hpDamage: hpDmg, mult, killed: target.dead, dodged: false };
  },

  registerHitStats(source, opts, dmg, dealt) {
    if (!source) return;
    if (source.combo.timer > 0) {
      source.combo.count += 1;
      source.combo.damage += dmg;
    } else {
      source.combo.count = 1;
      source.combo.damage = dmg;
    }
    source.combo.timer = 2.0;
    source.stats.maxCombo = Math.max(source.stats.maxCombo, source.combo.count);
    source.stats.damageDealt += dealt;
    if (opts.hitType === 'basic') source.stats.basicHits += 1;
    else if (opts.hitType === 'ability') source.stats.abilityHits += 1;
  },

  // A guarda só cobre golpes vindos da frente (o oponente ou a direção do ataque).
  isFrontalHit(target, source, dir) {
    let dx, dz;
    if (dir && (Math.abs(dir.x) + Math.abs(dir.z)) > 0.001) {
      dx = -dir.x;
      dz = -dir.z;
    } else if (source) {
      dx = source.pos.x - target.pos.x;
      dz = source.pos.z - target.pos.z;
    } else {
      return true;
    }
    const l = Math.hypot(dx, dz);
    if (l < 0.001) return true;
    return (dx / l) * target.facingX + (dz / l) * target.facingZ >= 0.05;
  },

  breakGuard(actor, source) {
    if (!actor) return;
    actor.guardActive = false;
    actor.guardHeld = false;
    actor.guardMeter = 0;
    actor.guardMax = Math.max(actor.guardMax || GUARD.max, GUARD.max);
    actor.guardBreakTimer = 1.15;
    actor.guardRegenDelay = 1.8;
    actor.guardFlash = 0.3;
    actor.hitStun = Math.max(actor.hitStun, GUARD.breakStun);
    actor.action = null;
    actor.basicQueuedAt = -999;
    if (actor.channel) this.endChannel(actor, true);
    actor.stats.guardBreaks += 1;
    this.effects.ring(actor.pos, { color: '#b79bff', startRadius: 0.6, endRadius: 2.6, life: 0.4, thickness: 0.18, opacity: 0.85 });
    this.effects.explosion({ x: actor.pos.x, y: actor.pos.y + actor.mid, z: actor.pos.z }, {
      radius: 1.5, color: '#b79bff', colors: ['#e8ddff', '#b79bff', '#ffffff'], count: 18, light: false, life: 0.4, ring: false,
    });
    audio.guardBreak();
    this.ui.damage({ x: actor.pos.x, y: actor.pos.y + actor.headY, z: actor.pos.z }, '', 'broken', true);
    this.ui.vignette(actor === this.me ? 'hurt-heavy' : 'hit-heavy');
    this.addShake(actor === this.me ? 0.34 : 0.2, 0.3, -0.32);
  },

  damageInRadius(pos, radius, source, opts = {}) {
    this.damagePropsInRadius(pos, radius, source, opts.damage || 0);
    if (this.phase !== 'fight') return null;
    const target = this.opponentOf(source);
    if (!target || target.dead) return null;
    const dx = target.pos.x - pos.x, dz = target.pos.z - pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > radius + target.radius * 0.7) return null;
    if (Math.abs(target.pos.y - (pos.y || 0)) > 2.6) return null;
    const l = dist || 1;
    const dir = dist < 0.01 ? { x: source.facingX, z: source.facingZ } : { x: dx / l, z: dz / l };
    return this.applyDamage(target, opts.damage, source, { ...opts, dir, hazard: true });
  },

  healActor(actor, amount) {
    if (!actor || actor.dead) return 0;
    const missing = actor.maxHp - actor.hp;
    const real = Math.min(missing, amount * COMBAT.healing);
    if (real <= 0) return 0;
    actor.hp += real;
    actor.stats.healing += real;
    this.ui.damage({ x: actor.pos.x, y: actor.pos.y + actor.headY, z: actor.pos.z }, `+${Math.round(real)}`, 'heal');
    return real;
  },

  // -------------------------------------------------------------- fim da luta
  knockout(target, killer) {
    if (this.phase !== 'fight' || target.dead) return;
    const winner = killer && killer !== target ? killer : this.opponentOf(target);
    target.dead = true;
    target.deathTime = 0;
    target.hp = 0;
    target.action = null;
    target.hitStun = 0;
    target.dash = null;
    target.basicQueuedAt = -999;
    target.guardActive = false;
    target.guardHeld = false;
    target.guardMeter = 0;
    target.guardBreakTimer = 0;
    target.pendingKO = false;
    if (target.channel) this.endChannel(target, true);
    target.shield = 0;
    target.shieldTime = 0;
    target.flash = 0.2;
    target.grounded = false;
    target.vy = Math.max(target.vy, 5.6);
    target.pos.y = Math.max(target.pos.y, 0.02);
    const dx = target.pos.x - winner.pos.x, dz = target.pos.z - winner.pos.z;
    const l = Math.hypot(dx, dz) || 1;
    target.extVel.add({ x: (dx / l) * 6.5, y: 0, z: (dz / l) * 6.5 });

    const col = TYPES[winner.type].color;
    this.effects.explosion({ x: target.pos.x, y: target.pos.y + target.mid, z: target.pos.z }, {
      radius: 3.5, color: col, colors: ['#ffffff', col, '#ffd66b'], count: 44, light: true, life: 0.78, ring: true,
    });
    this.effects.ring({ x: target.pos.x, y: 0, z: target.pos.z }, { color: '#ffffff', startRadius: 0.5, endRadius: 9, life: 0.7, thickness: 0.1, opacity: 0.65 });
    this.addShake(0.95, 1.0, -1.25);
    audio.ko();
    this.ui.banner('K.O.!', 'ko', 1.7);
    this.finishMatch(winner, 'ko');
  },

  finishMatch(winner, reason) {
    if (this.phase !== 'fight') return;
    this.phase = 'finish';
    this.phaseTime = 0;
    this.winner = winner;
    this.wins[winner === this.player ? 0 : 1]++;
    this.finishReason = reason;
    this.hitStop = 0;
    this.timeScale = 1;
    this.clearProjectiles();
    this.hazards = [];
    for (const actor of this.actors) {
      actor.moveDir.set(0, 0, 0);
      actor.basicQueuedAt = -999;
      if (actor.channel) this.endChannel(actor, true);
      if (reason === 'time' && !actor.dead) {
        actor.action = null;
        actor.dash = null;
        actor.moveVel.set(0, 0, 0);
        actor.extVel.set(0, 0, 0);
        actor.shield = 0;
      }
    }
    if (reason === 'ko' && !this.winner.dead) {
      // o vencedor comemora: interrompe investidas/ações residuais
      this.winner.dash = null;
      this.winner.action = null;
    }
    if (reason === 'time') {
      this.ui.banner('TEMPO!', 'ko', 1.7);
    }
    this.onFinishTrainers(winner);
    this.onFinish?.(winner, reason);
  },

  timeout() {
    const p = this.player, r = this.rival;
    const pp = p.hp / p.maxHp, rp = r.hp / r.maxHp;
    const winner = pp >= rp ? p : r;
    this.finishMatch(winner, 'time');
  },

  buildResult() {
    const mk = (actor) => ({
      charId: actor.charId,
      name: actor.char.name,
      type: actor.type,
      isWinner: actor === this.winner,
      hp: Math.max(0, Math.round(actor.hp)),
      maxHp: actor.maxHp,
      stats: { ...actor.stats },
    });
    // online, o resultado é contado do meu lado
    const { me, foe } = this;
    return {
      playerWin: this.winner === me,
      versus: this.versus,
      online: !!this.online,
      reason: this.finishReason,
      rounds: this.rounds,
      wins: me === this.player ? [...this.wins] : [...this.wins].reverse(),
      timeUsed: this.timeSpent + BATTLE_TIME - Math.max(0, this.timeLeft),
      timeLeft: Math.max(0, this.timeLeft),
      difficulty: this.difficulty,
      selection: this.selection,
      player: mk(me),
      rival: mk(foe),
    };
  },

  showResult() {
    if (this.phase === 'result') return;
    this.phase = 'result';
    this.phaseTime = 0;
    this.result = this.buildResult();
    this.result.streak = addResult(this.result);
    if (this.result.playerWin || this.versus) audio.victory();
    else audio.defeat();
    this.ui.showResult(this.result);
    this.onResult?.(this.result);
  },
};
