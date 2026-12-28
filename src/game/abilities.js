import * as THREE from 'three';
import { ARENA_RADIUS, TYPES } from './config.js';
import { angleDelta, clamp, yawFromDir } from './utils.js';
import { audio } from './audio.js';
import { elementOf } from './effects.js';

const LIMIT = ARENA_RADIUS - 2;

function aimTarget(battle, actor, opp, { cone = 0.7, range = Infinity } = {}) {
  if (!opp || opp.dead) return null;
  if (!actor.isPlayer || battle.locked) return opp;
  const dx = opp.pos.x - actor.pos.x, dz = opp.pos.z - actor.pos.z;
  const dist = Math.hypot(dx, dz) || 1;
  if (dist > range) return null;
  const fx = Math.sin(battle.cam.yaw), fz = Math.cos(battle.cam.yaw);
  return (fx * dx + fz * dz) / dist >= cone ? opp : null;
}

function getAimPoint(actor, opp, battle, range) {
  if (opp && (battle.locked || !actor.isPlayer)) {
    return { x: clamp(opp.pos.x, -LIMIT, LIMIT), z: clamp(opp.pos.z, -LIMIT, LIMIT) };
  }
  const fx = Math.sin(battle.cam.yaw), fz = Math.cos(battle.cam.yaw);
  let tx = actor.pos.x + fx * Math.min(range * 0.62, 15);
  let tz = actor.pos.z + fz * Math.min(range * 0.62, 15);
  if (opp && !opp.dead) {
    const dx = opp.pos.x - actor.pos.x, dz = opp.pos.z - actor.pos.z;
    const d = Math.hypot(dx, dz) || 1;
    if (d <= range && (fx * dx + fz * dz) / d > 0.72) {
      tx = opp.pos.x;
      tz = opp.pos.z;
    }
  }
  return { x: clamp(tx, -LIMIT, LIMIT), z: clamp(tz, -LIMIT, LIMIT) };
}

function faceTargetYaw(battle, actor, target, dirX = 0, dirZ = 0) {
  if (target) return yawFromDir(target.pos.x - actor.pos.x, target.pos.z - actor.pos.z);
  if (dirX || dirZ) return yawFromDir(dirX, dirZ);
  return actor.isPlayer ? battle.cam.yaw : actor.yaw;
}

// Preparo de cada tipo de golpe, em segundos: o corpo recua e junta energia, e só
// então o golpe sai. Quem é atingido em cheio antes disso perde o golpe.
const WINDUP = { projectile: 0.2, drainProjectile: 0.2, aoeTarget: 0.26, spinAoe: 0.16, meleeArc: 0.17, buff: 0.2, heal: 0.2, shield: 0 };

function startCast(battle, actor, index, ability, cd, aimYaw, release) {
  const windup = WINDUP[ability.kind] ?? 0, hold = Math.max(0.26, ability.castTime ?? 0.25) + 0.12;
  actor.action = {
    type: 'cast', kind: ability.kind, ability, time: 0, dur: windup + hold, windup, index, aimYaw, hitDone: true, release,
  };
  if (windup > 0) battle.effects.charge({ get x() { return actor.pos.x; }, get y() { return actor.pos.y + actor.mid; }, get z() { return actor.pos.z; } }, { el: elementOf(actor, ability), life: windup, size: 0.55 + actor.size * 0.55 });
  actor.cooldowns[index] = cd;
  actor.stats.abilitiesUsed += 1;
  actor.moveVel.multiplyScalar(0.35);
  actor.yaw += angleDelta(actor.yaw, aimYaw) * 0.65;
}

// Habilidade usada com sucesso: o treinador dá a ordem e a arena responde.
export function tryAbility(battle, actor, index) {
  const used = castAbility(battle, actor, index);
  if (used) battle.onMove(actor, actor.char.abilities[index]);
  return used;
}

function castAbility(battle, actor, index) {
  if (!actor || actor.dead || battle.phase !== 'fight') return false;
  const ability = actor.char.abilities[index];
  if (!ability) return false;
  if (actor.cooldowns[index] > 0) return false;
  if (actor.channel || actor.dash) return false;
  if (actor.hitStun > 0.12) return false;
  if (actor.action && !(actor.action.type === 'attack' && actor.action.hitDone)) return false;

  const opp = battle.opponentOf(actor);
  const kind = ability.kind;
  const cd = ability.cooldown * (!actor.isPlayer ? battle.difficulty.specialCdScale : 1);

  // ------------------------------------------------- Cauda de Ferro / Garra de Fogo
  if (kind === 'dashStrike') {
    const target = aimTarget(battle, actor, opp, { cone: 0.5, range: ability.distance + 11 });
    let dx, dz;
    if (target) {
      dx = target.pos.x - actor.pos.x;
      dz = target.pos.z - actor.pos.z;
    } else if (actor.isPlayer) {
      dx = Math.sin(battle.cam.yaw);
      dz = Math.cos(battle.cam.yaw);
    } else {
      dx = actor.facingX;
      dz = actor.facingZ;
    }
    const l = Math.hypot(dx, dz) || 1;
    dx /= l; dz /= l;
    actor.action = null;
    actor.basicQueuedAt = -999;
    actor.dash = {
      time: 0, dur: ability.duration, dir: new THREE.Vector3(dx, 0, dz),
      speed: ability.distance / ability.duration, distance: ability.distance, ability,
      radius: ability.radius, hitDone: false, trail: 0, isDodge: false,
    };
    actor.invuln = Math.max(actor.invuln, ability.iframes || 0);
    actor.cooldowns[index] = cd;
    actor.stats.abilitiesUsed += 1;
    actor.moveVel.multiplyScalar(0.2);
    actor.vy = 0;
    const col = ability.color || TYPES[actor.type].color;
    battle.effects.ring(actor.pos, { color: col, startRadius: 0.4, endRadius: 1.9, life: 0.3, thickness: 0.15, opacity: 0.65 });
    battle.effects.slash(actor.pos, yawFromDir(dx, dz), { color: col, radius: 1.65, arc: 1.9, inner: 0.5, y: actor.mid, sweep: 0.8, life: 0.22 });
    battle.effects.spawnParticles({ x: actor.pos.x, y: actor.pos.y + 0.6 * actor.size, z: actor.pos.z }, {
      count: 14, colors: [col, '#ffffff'], speed: [2, 5], direction: { x: -dx, y: 0.1, z: -dz }, spread: 0.7, size: [0.06, 0.16], life: [0.18, 0.36], radius: 0.4,
    });
    audio.cast(ability.vfx);
    return true;
  }

  // cancela a recuperação de um ataque básico, se for o caso
  if (actor.action) actor.action = null;
  actor.basicQueuedAt = -999;

  // ---------------------------------------------------------- projéteis
  if (kind === 'projectile' || kind === 'drainProjectile') {
    const maxRange = ability.speed * ability.life + 2;
    const target = aimTarget(battle, actor, opp, { cone: kind === 'drainProjectile' ? 0.58 : 0.68, range: maxRange });
    const aim = () => {
      if (target && !target.dead) return new THREE.Vector3(target.pos.x - actor.pos.x, target.pos.y + target.mid - actor.pos.y - actor.mid, target.pos.z - actor.pos.z).normalize();
      return actor.isPlayer ? new THREE.Vector3(Math.sin(battle.cam.yaw), 0, Math.cos(battle.cam.yaw)) : new THREE.Vector3(actor.facingX, 0, actor.facingZ);
    };
    const first = aim(), col = ability.color || TYPES[actor.type].color;
    startCast(battle, actor, index, ability, cd, faceTargetYaw(battle, actor, target, first.x, first.z), () => {
      const dir = aim();
      actor.action.aimYaw = yawFromDir(dir.x, dir.z);
      battle.spawnProjectile(actor, ability, dir, target, kind === 'drainProjectile' ? 'drain' : 'projectile');
      const m = battle.getMuzzle(actor, dir, 0.85);
      battle.effects.flash(m, { color: col, radius: 0.6 + 0.45 * actor.size, life: 0.16 });
      battle.effects.ring(actor.pos, { color: col, startRadius: 0.35, endRadius: 0.8 + 0.7 * actor.size, life: 0.28 });
      audio.cast(ability.vfx || (kind === 'drainProjectile' ? 'vine' : 'generic'));
    });
    return true;
  }

  // ------------------------------------------------------------- AoE no alvo
  if (kind === 'aoeTarget') {
    const p = getAimPoint(actor, opp, battle, ability.range);
    const aimYaw = yawFromDir(p.x - actor.pos.x, p.z - actor.pos.z);
    startCast(battle, actor, index, ability, cd, aimYaw);
    battle.addHazard(actor, ability, p.x, p.z);
    battle.effects.spawnParticles({ x: actor.pos.x, y: actor.pos.y + actor.mid, z: actor.pos.z }, {
      count: 12, colors: [ability.color, '#ffffff'], speed: [1.5, 4], direction: { x: 0, y: 1, z: 0 }, spread: 0.9, size: [0.05, 0.14], life: [0.25, 0.5], radius: 0.5,
    });
    battle.effects.ring(actor.pos, { color: ability.color, startRadius: 0.5, endRadius: 2.1, life: 0.34, thickness: 0.14, opacity: 0.55 });
    audio.cast(ability.vfx);
    return true;
  }

  // ---------------------------------------------------------------- buffs
  if (kind === 'buff') {
    const target = aimTarget(battle, actor, opp, { cone: 0.2 });
    const aimYaw = faceTargetYaw(battle, actor, target);
    startCast(battle, actor, index, ability, cd, aimYaw);
    const b = actor.buffs;
    if (ability.speedMult > 1) {
      b.speed = Math.max(b.speed, ability.duration);
      b.speedMult = ability.speedMult;
    }
    if (ability.damageMult > 1) {
      b.damage = Math.max(b.damage, ability.duration);
      b.damageMult = ability.damageMult;
    }
    if (ability.dashReset) actor.dashCooldown = 0;
    if (ability.heal) battle.healActor(actor, ability.heal);
    actor.auraColor = ability.color;
    actor.auraTimer = 0;
    const col = ability.color;
    const cols = ability.vfx === 'flameAura' ? ['#fff1a8', '#ff9a2e', col, '#ff4a1a'] : [col, '#ffffff', '#fff7b0'];
    battle.effects.ring(actor.pos, { color: col, startRadius: 0.5, endRadius: 2.4, life: 0.42, thickness: 0.18, opacity: 0.8 });
    battle.effects.ring(actor.pos, { color: '#ffffff', startRadius: 0.3, endRadius: 1.5, life: 0.34, thickness: 0.1, opacity: 0.6 });
    battle.effects.spawnParticles({ x: actor.pos.x, y: actor.pos.y + 0.3 * actor.size, z: actor.pos.z }, {
      count: 22, colors: cols, speed: [1.5, 4.5], size: [0.07, 0.18], life: [0.45, 0.85],
      direction: { x: 0, y: 1, z: 0 }, spread: 0.7, radius: 0.6, gravity: -1.8, drag: 1.2,
      shape: ability.vfx === 'flameAura' ? 'ember' : 'spark',
    });
    audio.cast(ability.vfx === 'flameAura' ? 'flameAura' : 'aura');
    return true;
  }

  // ---------------------------------------------------------------- escudo
  if (kind === 'shield') {
    const target = aimTarget(battle, actor, opp, { cone: 0.2 });
    const aimYaw = faceTargetYaw(battle, actor, target);
    startCast(battle, actor, index, ability, cd, aimYaw);
    actor.shield = ability.shield;
    actor.shieldMax = ability.shield;
    actor.shieldTime = ability.duration;
    battle.effects.ring(actor.pos, { color: ability.color, startRadius: 0.6, endRadius: ability.burstRadius, life: 0.4, thickness: 0.18, opacity: 0.85 });
    battle.effects.flash({ x: actor.pos.x, y: actor.pos.y + actor.mid, z: actor.pos.z }, { color: ability.color, radius: 2.2, life: 0.24 });
    battle.effects.spawnParticles({ x: actor.pos.x, y: actor.pos.y + actor.mid, z: actor.pos.z }, {
      count: 22, colors: ['#e8fbff', ability.color, '#1c75ff'], speed: [2, 5], size: [0.07, 0.17], life: [0.3, 0.55], radius: 0.7, gravity: 3, shape: 'orb',
    });
    const res = battle.damageInRadius(actor.pos, ability.burstRadius, actor, {
      damage: ability.burstDamage, knockback: ability.knockback, launch: 2.6, stun: ability.stun,
      hitstop: ability.hitstop, heavy: false, interrupt: !!ability.interrupt, showAffinity: true, hitType: 'ability',
    });
    if (res?.hit) {
      battle.effects.explosion({ x: actor.pos.x, y: actor.pos.y + actor.mid, z: actor.pos.z }, {
        el: elementOf(actor, ability), radius: ability.burstRadius * 0.8, color: ability.color, colors: ['#e8fbff', ability.color, '#1c75ff'], count: 16, light: false, life: 0.4,
      });
    }
    audio.cast('shield');
    if (res?.hit) audio.impact('water');
    return true;
  }

  // ------------------------------------------------------------- giro AoE
  if (kind === 'spinAoe') {
    const target = aimTarget(battle, actor, opp, { cone: 0.5, range: 4.2 });
    const aimYaw = faceTargetYaw(battle, actor, target);
    actor.buffs.guard = Math.max(actor.buffs.guard, ability.guardDur);
    actor.buffs.guardMult = ability.guard;
    startCast(battle, actor, index, ability, cd, aimYaw, () => {
    battle.effects.ring(actor.pos, { color: ability.color, startRadius: 0.6, endRadius: ability.radius * 1.05, life: 0.4, thickness: 0.2, opacity: 0.9 });
    battle.effects.ring(actor.pos, { color: '#e8fbff', startRadius: 0.4, endRadius: ability.radius * 0.75, life: 0.32, thickness: 0.12, opacity: 0.7 });
    battle.effects.slash(actor.pos, aimYaw, { color: ability.color, radius: ability.radius * 0.95, arc: 2.7, inner: 0.35, y: actor.mid, sweep: 5.5, life: 0.34 });
    battle.effects.spawnParticles({ x: actor.pos.x, y: actor.pos.y + actor.mid, z: actor.pos.z }, {
      count: 28, colors: ['#e8fbff', ability.color, '#1c75ff'], speed: [3, 6], size: [0.07, 0.18], life: [0.25, 0.5], radius: 0.6, gravity: 3, shape: 'orb',
    });
    const res = battle.damageInRadius(actor.pos, ability.radius, actor, {
      damage: ability.damage, knockback: ability.knockback, launch: ability.launch, stun: ability.stun,
      hitstop: ability.hitstop, heavy: true, interrupt: true, showAffinity: true, hitType: 'ability',
    });
    audio.cast('water');
    if (res?.hit) {
      audio.hit(true);
      audio.impact('water');
      battle.effects.explosion({ x: actor.pos.x, y: actor.pos.y + actor.mid, z: actor.pos.z }, {
        el: elementOf(actor, ability),
        radius: ability.radius, color: ability.color, colors: ['#e8fbff', ability.color, '#1c75ff'], count: 24, light: true, life: 0.45,
      });
    }
    });
    return true;
  }

  // -------------------------------------------------------------- chicote
  if (kind === 'meleeArc') {
    const target = aimTarget(battle, actor, opp, { cone: 0.62, range: ability.range + 2.2 });
    const aimYaw = target
      ? yawFromDir(opp.pos.x - actor.pos.x, opp.pos.z - actor.pos.z)
      : (actor.isPlayer ? battle.cam.yaw : actor.yaw);
    startCast(battle, actor, index, ability, cd, aimYaw, () => {
    const reach = ability.range;
    const dx = Math.sin(aimYaw), dz = Math.cos(aimYaw);
    const to = new THREE.Vector3(
      actor.pos.x + dx * reach * 0.92,
      Math.max(0.3, opp && !opp.dead && battle.horizontalDistance(actor, opp) <= reach ? opp.pos.y + opp.mid : actor.pos.y + actor.mid),
      actor.pos.z + dz * reach * 0.92,
    );
    const from = new THREE.Vector3(actor.pos.x + dx * 0.7, actor.pos.y + actor.mid, actor.pos.z + dz * 0.7);
    battle.effects.lightning(from, to, { color: ability.color, coreColor: '#e8ffd0', radius: 0.12, life: 0.3, jitter: 0.6, whip: true });
    battle.effects.slash(
      { x: actor.pos.x + dx * reach * 0.32, y: actor.pos.y, z: actor.pos.z + dz * reach * 0.32 },
      aimYaw,
      { color: ability.color, radius: reach * 0.66, arc: 1.25, inner: 0.72, y: actor.mid, sweep: 0.4, life: 0.26, tilt: 0.05 },
    );
    battle.effects.spawnParticles(to, { count: 10, colors: [ability.color, '#eaffd5'], speed: [1.5, 4], size: [0.06, 0.15], life: [0.2, 0.4] });

    battle.damagePropsInArc(actor, { x: dx, z: dz }, reach, ability.damage);
    if (battle.phase !== 'fight') return;
    let hit = false;
    if (opp && !opp.dead) {
      const ox = opp.pos.x - actor.pos.x, oz = opp.pos.z - actor.pos.z;
      const dist = Math.hypot(ox, oz);
      const dot = dist > 0.001 ? (ox / dist) * dx + (oz / dist) * dz : 1;
      if (dist <= reach + battle.bulk(actor, opp) + 0.1 && Math.abs(opp.pos.y - actor.pos.y) <= 2.5 * Math.max(1, opp.size) && (dot >= Math.cos(ability.halfAngle) || dist < 2.2)) {
        const nx = ox / (dist || 1), nz = oz / (dist || 1);
        const res = battle.applyDamage(opp, ability.damage, actor, {
          knockback: 0, stun: ability.stun, hitstop: ability.hitstop, heavy: false, interrupt: !!ability.interrupt,
          showAffinity: true, dir: { x: nx, z: nz }, hitType: 'ability',
        });
        if (res?.hit) {
          hit = true;
          const pull = (ability.pull || 0) * 2.4;
          opp.extVel.x -= nx * pull;
          opp.extVel.z -= nz * pull;
          battle.effects.explosion({ x: opp.pos.x, y: opp.pos.y + opp.mid, z: opp.pos.z }, {
            el: elementOf(actor, ability),
            radius: 1.3, color: ability.color, colors: ['#eaffd5', ability.color, '#2fae55'], count: 12, light: false, life: 0.34, ring: false,
          });
        }
      }
    }
    audio.cast('vine');
    if (hit) audio.hit(false);
    });
    return true;
  }

  // ----------------------------------------------------------------- cura
  if (kind === 'heal') {
    const target = aimTarget(battle, actor, opp, { cone: 0.2 });
    const aimYaw = faceTargetYaw(battle, actor, target);
    startCast(battle, actor, index, ability, cd, aimYaw);
    battle.healActor(actor, ability.heal);
    battle.effects.ring(actor.pos, { color: ability.color, startRadius: 0.5, endRadius: 2.2, life: 0.45, thickness: 0.16, opacity: 0.8 });
    battle.effects.ring(actor.pos, { color: '#fff7b0', startRadius: 0.3, endRadius: 1.6, life: 0.42, thickness: 0.1, opacity: 0.65 });
    battle.effects.spawnParticles({ x: actor.pos.x, y: actor.pos.y + 0.3 * actor.size, z: actor.pos.z }, {
      count: 26, colors: ['#f4ffd9', ability.color, '#fff2a8'], speed: [1.2, 3.8], direction: { x: 0, y: 1, z: 0 }, spread: 0.8,
      radius: 0.7, life: [0.5, 0.95], gravity: -1.5, drag: 1.5, shape: 'spark',
    });
    audio.cast('heal');
    return true;
  }

  // ---------------------------------------------------------------- feixes
  if (kind === 'beam') {
    const target = aimTarget(battle, actor, opp, { cone: 0.6, range: ability.range + 2 });
    let dir;
    if (target) {
      dir = new THREE.Vector3(target.pos.x, target.pos.y + target.mid, target.pos.z)
        .sub(new THREE.Vector3(actor.pos.x, actor.pos.y + actor.mid, actor.pos.z)).normalize();
    } else {
      const fx = actor.isPlayer ? Math.sin(battle.cam.yaw) : actor.facingX;
      const fz = actor.isPlayer ? Math.cos(battle.cam.yaw) : actor.facingZ;
      dir = new THREE.Vector3(fx, 0, fz).normalize();
    }
    const aimYaw = yawFromDir(dir.x, dir.z);
    actor.action = null;
    actor.basicQueuedAt = -999;
    const beamFx = battle.effects.createBeam({ color: ability.color, coreColor: ability.coreColor || '#ffffff' });
    beamFx.group.visible = false;
    actor.channel = {
      ability, time: 0, chargeTime: ability.chargeTime || 0.2, dir, beamFx, hasTarget: !!target,
      tickTimer: 0, tickCount: 0, firstTick: true, fxTimer: 0, pulseTimer: 0, firing: false,
      colors: [ability.coreColor || '#ffffff', ability.color, '#ffffff'],
    };
    actor.cooldowns[index] = cd;
    actor.stats.abilitiesUsed += 1;
    actor.moveVel.multiplyScalar(0.3);
    actor.vy = Math.min(actor.vy, 0);
    actor.yaw += angleDelta(actor.yaw, aimYaw) * 0.65;
    battle.effects.charge(battle.getMuzzle(actor, dir, 0.85), { el: elementOf(actor, ability), color: ability.color, life: ability.chargeTime || 0.2, size: 0.7 + 0.6 * actor.size });
    battle.effects.ring(actor.pos, { color: ability.color, startRadius: 0.5, endRadius: 2.2, life: 0.42, thickness: 0.15, opacity: 0.65 });
    battle.effects.spawnParticles({ x: actor.pos.x, y: actor.pos.y + actor.mid, z: actor.pos.z }, {
      count: 14, colors: [ability.color, ability.coreColor || '#ffffff'], speed: [1, 3], size: [0.05, 0.14], life: [0.25, 0.5],
      radius: 0.7, direction: { x: 0, y: 0.6, z: 0 }, spread: 0.8,
    });
    audio.cast(ability.vfx);
    return true;
  }

  return false;
}
