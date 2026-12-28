import * as THREE from 'three';
import { clamp, rand } from './utils.js';
import { audio } from './audio.js';
import { elementOf } from './effects.js';
import { K } from './fx-sprites.js';

const _t1 = new THREE.Vector3();
const _t2 = new THREE.Vector3();
const _t3 = new THREE.Vector3();
const _t4 = new THREE.Vector3();
const _t5 = new THREE.Vector3();
const _t6 = new THREE.Vector3();
const _t7 = new THREE.Vector3();

// como cada elemento voa: miolo, rastro (largura e comprimento) e o que solta
const PROJ_LOOK = {
  fire: { core: K.ORB, tail: K.FLAME, wide: 1.25, long: 1.3, a: '#ffd23f', b: '#ff4a12', bit: 'ember' },
  dragon: { core: K.ORB, tail: K.FLAME, wide: 1.25, long: 1.3, a: '#a7b6ff', b: '#5a2ce6', bit: 'ember' },
  water: { core: K.ORB, tail: K.DROP, wide: 1.15, long: 1.2, a: '#bdf0ff', b: '#1f86ff', bit: 'orb' },
  ice: { core: K.SHARD, tail: K.SPARK, wide: 0.7, long: 2.2, a: '#d9fbff', b: '#58b9ec', bit: 'shard' },
  volt: { core: K.ORB, tail: K.SPARK, wide: 0.6, long: 2.4, a: '#fff27a', b: '#ffb300', bit: 'spark' },
  leaf: { core: K.LEAF, tail: K.SPARK, wide: 0.5, long: 2.4, a: '#c8f56a', b: '#2f9e45', bit: 'spark' },
  dark: { core: K.ORB, tail: K.FLAME, wide: 1.1, long: 1.1, a: '#b98cff', b: '#3d1c6e', bit: 'ember' },
  rock: { core: K.SHARD, tail: K.SPARK, wide: 0.6, long: 1.6, a: '#e3c48a', b: '#8a6236', bit: 'shard' },
  hit: { core: K.ORB, tail: K.SPARK, wide: 0.7, long: 2, own: true, bit: 'spark' },
};

const PROJ_COLORS = ['#ffffff', '#ffd66b', '#7df9ff'];

export const projectileMethods = {
  getMuzzle(actor, dir, offset = 0.85) {
    return new THREE.Vector3(
      actor.pos.x + dir.x * offset * actor.size,
      actor.pos.y + actor.mid + (dir.y || 0) * offset * 0.3,
      actor.pos.z + dir.z * offset * actor.size,
    );
  },

  // ------------------------------------------------------------- projéteis
  spawnProjectile(actor, ability, dir, target, kind = 'projectile') {
    const speed = ability.speed;
    const radius = ability.radius || 0.55;
    const color = ability.color || '#ffd66b';
    const colors = ability.colors || PROJ_COLORS;

    const start = this.getMuzzle(actor, dir, 0.85), el = elementOf(actor, ability), look = PROJ_LOOK[el] || PROJ_LOOK.hit, fx = this.effects.fx;
    const hot = look.own ? colors[0] || '#ffffff' : look.a, rim = look.own ? color : look.b;
    // miolo que gira + língua que fica para trás; o halo é um clarão solto a cada quadro
    const tail = fx.hold({ ...start, kind: look.tail, size: radius * look.wide, a: hot, b: rim, stretch: look.long });
    const core = fx.hold({ ...start, kind: look.core, size: radius * 1.25, a: hot, b: rim, stretch: look.core === K.ORB ? 0 : 0.6 });

    const p = {
      id: this.nextProjId++, source: actor, target: target && !target.dead ? target : null, kind, ability,
      pos: start, vel: new THREE.Vector3(dir.x, dir.y, dir.z).normalize().multiplyScalar(speed),
      core, tail, el, look, hot, rim, radius,
      damage: ability.damage, life: ability.life || 1.2, time: 0, homing: ability.homing || 0,
      explodeRadius: ability.explosionRadius || 0, knockback: ability.knockback || 0, stun: ability.stun ?? 0.2,
      hitstop: ability.hitstop || 0.03, heavy: !!ability.heavy, interrupt: !!ability.interrupt,
      slow: ability.slow || null, drain: ability.drain || 0,
      vfx: ability.vfx || (kind === 'drain' ? 'seed' : 'generic'), color, colors,
      trailTimer: 0, dead: false,
    };
    this.projectiles.push(p);

    this.effects.spawnParticles(start, {
      count: 9, colors: [colors[0] || '#ffffff', color], speed: [2, 5], size: [0.06, 0.16], life: [0.12, 0.28],
      direction: dir, spread: 0.75, radius: 0.15,
    });
    return p;
  },

  removeProjectile(p) {
    if (p.dead) return;
    p.dead = true;
    this.effects.fx.drop(p.core); this.effects.fx.drop(p.tail);
  },

  fizzleProjectile(p) {
    this.effects.spawnParticles(p.pos, { count: 7, colors: [p.colors[0] || '#ffffff', p.color], speed: [0.6, 2], size: [0.05, 0.13], life: [0.15, 0.3], radius: p.radius * 0.4 });
    this.removeProjectile(p);
  },

  clearProjectiles() {
    if (!this.projectiles?.length) { this.projectiles = []; return; }
    for (const p of this.projectiles) this.removeProjectile(p);
    this.projectiles = [];
  },

  projectileHit(p, target) {
    if (p.dead) return;
    const dir = p.vel.clone().setY(0);
    if (dir.lengthSq() < 0.0001) dir.set(p.source.facingX, 0, p.source.facingZ);
    dir.normalize();
    const hitPoint = { x: p.pos.x, y: p.pos.y, z: p.pos.z };
    const radius = Math.max(p.explodeRadius, p.radius * 1.6);
    const cols = [p.colors[0] || '#ffffff', p.color, '#ffffff'];

    this.effects.explosion({ x: hitPoint.x, y: hitPoint.y, z: hitPoint.z }, {
      el: p.el,
      radius, color: p.color, colors: cols, count: p.kind === 'drain' ? 16 : 20,
      light: radius > 1.4, life: 0.42, ring: true,
    });
    if (p.vfx === 'lightning') {
      const from = new THREE.Vector3(hitPoint.x + rand(-0.4, 0.4), hitPoint.y + 2.4, hitPoint.z + rand(-0.4, 0.4));
      const to = new THREE.Vector3(hitPoint.x, hitPoint.y, hitPoint.z);
      this.effects.lightning(from, to, { color: p.color, radius: 0.09, life: 0.22, jitter: 0.45, segments: 4, branches: 0 });
    }
    this.removeProjectile(p);

    if (target) {
      const res = this.applyDamage(target, p.damage, p.source, {
        knockback: p.knockback, stun: p.stun, hitstop: p.hitstop, heavy: p.heavy, interrupt: p.interrupt,
        showAffinity: true, dir: { x: dir.x, z: dir.z }, hitType: 'ability', projectile: true,
      });
      if (res?.hit) {
        if (p.el === 'volt') this.effects.crackle({ x: target.pos.x, y: target.pos.y + target.mid, z: target.pos.z }, { radius: target.mid * 1.1, life: 0.55, count: 9 });
        if (p.slow) {
          target.buffs.slow = Math.max(target.buffs.slow, p.slow.dur);
          target.buffs.slowMult = p.slow.mult;
          this.effects.spawnParticles({ x: target.pos.x, y: target.pos.y + target.mid, z: target.pos.z }, { count: 9, colors: ['#8fe6ff', '#ffffff'], speed: [0.8, 2.2], size: [0.05, 0.12], life: [0.25, 0.5], gravity: 2 });
        }
        if (p.drain) {
          const healed = this.healActor(p.source, p.drain);
          if (healed > 0) {
            this.effects.ring(p.source.pos, { color: '#86ff70', startRadius: 0.4, endRadius: 1.8, life: 0.35, thickness: 0.15 });
            this.effects.spawnParticles({ x: p.source.pos.x, y: p.source.pos.y + 0.4 * p.source.size, z: p.source.pos.z }, { count: 12, colors: ['#f0ffd0', '#86ff70'], speed: [1, 2.5], direction: { x: 0, y: 1, z: 0 }, spread: 0.7, life: [0.35, 0.7], gravity: -2 });
          }
        }
      }
    }
    audio.impact(p.vfx === 'lightning' ? 'lightning' : p.vfx === 'fire' ? 'fire' : (p.vfx === 'water' || p.vfx === 'seed') ? p.vfx : '');
  },

  updateProjectiles(dt) {
    for (const p of this.projectiles) {
      if (p.dead) continue;
      p.time += dt;
      p.life -= dt;
      const target = p.target && !p.target.dead ? p.target : null;

      if (target && p.homing > 0) {
        _t1.set(target.pos.x, target.pos.y + target.mid, target.pos.z);
        _t2.copy(_t1).sub(p.pos);
        if (_t2.lengthSq() > 0.0001) {
          _t2.normalize();
          const speed = p.vel.length();
          _t3.copy(p.vel).normalize();
          const angle = _t3.angleTo(_t2);
          if (angle > 0.0001) {
            const step = Math.min(angle, p.homing * dt);
            _t4.crossVectors(_t3, _t2);
            if (_t4.lengthSq() > 1e-7) _t3.applyAxisAngle(_t4.normalize(), step);
            else _t3.copy(_t2);
            p.vel.copy(_t3).multiplyScalar(speed);
          }
        }
      }

      p.pos.addScaledVector(p.vel, dt);
      const vl = p.vel.length() || 1, back = p.radius * p.look.wide * (0.55 + p.look.long * 0.55);
      for (const s of [p.core, p.tail]) { s.x = p.pos.x; s.y = p.pos.y; s.z = p.pos.z; s.dx = p.vel.x / vl; s.dy = p.vel.y / vl; s.dz = p.vel.z / vl; }
      p.tail.x -= p.tail.dx * back; p.tail.y -= p.tail.dy * back; p.tail.z -= p.tail.dz * back;
      p.core.rot += dt * 9;
      if (!this.effects.glow) this.effects.glowAt(p.pos, p.rim, 6, 14, 0.12);

      p.trailTimer -= dt;
      if (p.trailTimer <= 0) {
        p.trailTimer = 0.035;
        if (p.el === 'volt') this.effects.crackle(p.pos, { radius: p.radius * 1.5, life: 0.05, count: 2, a: p.hot, b: p.rim });
        this.effects.spawnParticles(p.pos, {
          count: 1, colors: [p.hot, p.rim], speed: [0.15, 1], size: [0.07, Math.max(0.1, p.radius * 0.38)],
          life: [0.16, 0.34], gravity: p.vfx === 'fire' ? -2 : 0.4, radius: p.radius * 0.45,
          shape: p.look.bit,
        });
      }

      if (target) {
        _t1.set(target.pos.x, target.pos.y + target.mid, target.pos.z);
        if (Math.hypot(p.pos.x - _t1.x, p.pos.z - _t1.z) <= p.radius + target.radius * 0.85 && Math.abs(p.pos.y - _t1.y) <= p.radius + target.mid) {
          this.projectileHit(p, target);
          continue;
        }
      }
      const prop = this.propAt(p.pos, p.radius, p.source?.perch);
      if (prop) {
        const l = Math.hypot(p.vel.x, p.vel.z) || 1;
        this.projectileHit(p, null);
        this.damageProp(prop, p.damage, p.source, { x: p.vel.x / l, z: p.vel.z / l });
        if (this.phase !== 'fight') return;
        continue;
      }
      if (p.pos.y <= 0.14) {
        p.pos.y = 0.14;
        this.projectileHit(p, null);
        continue;
      }
      if (p.life <= 0 || Math.hypot(p.pos.x, p.pos.z) > 46 || p.pos.y > 24) {
        this.fizzleProjectile(p);
      }
    }
    if (this.projectiles.some((p) => p.dead)) this.projectiles = this.projectiles.filter((p) => !p.dead);
  },

  // -------------------------------------------------------------- áreas (AoE)
  addHazard(source, ability, x, z) {
    const interval = ability.interval || 0.3;
    const pulses = ability.pulses || 1;
    const life = ability.delay + (pulses - 1) * interval + 0.2;
    const hazard = {
      source, ability, x, z, radius: ability.radius, delay: ability.delay, interval,
      pulses, pulsesLeft: pulses, pulseTimer: ability.delay, first: true, finished: false,
      vfx: ability.vfx, color: ability.color,
    };
    this.hazards.push(hazard);
    this.effects.telegraph({ x, z }, hazard.radius, { color: ability.color, life, fillOpacity: ability.vfx === 'firePillar' ? 0.26 : 0.16 });
    return hazard;
  },

  updateHazards(dt) {
    for (const h of this.hazards) {
      if (h.finished) continue;
      h.pulseTimer -= dt;
      while (h.pulseTimer <= 0 && h.pulsesLeft > 0) {
        const isFirst = h.first;
        const isLast = h.pulsesLeft === 1;
        h.first = false;
        h.pulsesLeft -= 1;
        this.triggerHazardPulse(h, isFirst, isLast);
        if (this.phase !== 'fight') break;
        if (h.pulsesLeft > 0) h.pulseTimer += h.interval;
        else h.finished = true;
      }
    }
    if (this.hazards.some((h) => h.finished)) this.hazards = this.hazards.filter((h) => !h.finished);
  },

  triggerHazardPulse(h, isFirst, isLast) {
    const ab = h.ability;
    const pos = { x: h.x, y: 0, z: h.z };
    if (h.vfx === 'lightningStorm') {
      for (let i = 0; i < 3; i++) {
        const a = rand(0, Math.PI * 2), r = rand(0, h.radius * 0.62);
        const bx = h.x + Math.cos(a) * r, bz = h.z + Math.sin(a) * r;
        const from = new THREE.Vector3(bx + rand(-1.4, 1.4), 16.5, bz + rand(-1.4, 1.4));
        const to = new THREE.Vector3(bx, 0.3, bz);
        this.effects.lightning(from, to, { color: h.color, coreColor: '#ffffff', radius: 0.2, life: 0.27, segments: 7, jitter: 0.95, branches: i === 0 ? 2 : 1, skyBolt: true });
      }
      this.effects.lightning(new THREE.Vector3(h.x, 17, h.z), new THREE.Vector3(h.x, 0.3, h.z), { color: h.color, coreColor: '#ffffff', radius: 0.24, life: 0.28, segments: 8, jitter: 0.85, branches: 2, skyBolt: true });
      this.effects.ring(pos, { color: h.color, startRadius: h.radius * 0.4, endRadius: h.radius * 1.15, life: 0.34, thickness: 0.16, opacity: 0.9 });
      this.effects.explosion({ ...pos, y: 0.5 }, { el: 'volt', radius: h.radius * 0.72, color: h.color, colors: ['#fff7b0', h.color, '#7df9ff'], count: 18, light: isFirst, life: 0.42, ring: false });
      audio.impact('lightning');
      this.addShake(isLast ? 0.42 : 0.24);
    } else if (h.vfx === 'firePillar') {
      this.effects.pillar(pos, { radius: h.radius * 0.8, height: 10, color: '#ff4a12', coreColor: '#ffd23f', life: 0.95 });
      this.effects.explosion({ ...pos, y: h.radius * 0.25 }, { el: 'fire', radius: h.radius, count: 36, light: true, life: 0.7, ring: true });
      audio.impact('fire');
      this.addShake(0.65);
    } else {
      const el = elementOf(h.source, ab);
      this.effects.eruption(pos, h.radius, { el, color: el === 'hit' || el === 'psy' || el === 'wind' ? h.color : undefined, life: 0.75, light: isFirst });
      audio.impact(el === 'water' || el === 'ice' ? 'water' : el === 'fire' || el === 'dragon' ? 'fire' : el === 'leaf' ? 'seed' : el === 'volt' ? 'lightning' : '');
      this.addShake(isLast ? 0.4 : 0.22);
    }

    const res = this.damageInRadius(pos, h.radius, h.source, {
      damage: ab.damage, knockback: ab.knockback, launch: isLast ? (ab.launchLast || 0) : 0,
      stun: ab.stun, hitstop: isLast && ab.heavyLast ? 0.09 : (ab.hitstop || 0.03),
      heavy: isLast && !!ab.heavyLast, interrupt: isLast && !!ab.interruptLast,
      showAffinity: isFirst && ab.announce === 'first', hitType: 'ability',
    });
    if (res?.hit && isLast && ab.heavyLast) audio.hit(true);
  },

  // ------------------------------------------------------------- canalização
  channelHitTest(actor, ch, opp) {
    const ab = ch.ability;
    const muzzle = this.getMuzzle(actor, ch.dir, 0.85);
    ch.cover = this.propOnRay(muzzle, ch.dir, ab.range, false, actor.perch);
    if (!opp || opp.dead) return null;
    const tc = _t4.set(opp.pos.x, opp.pos.y + opp.mid, opp.pos.z);
    const toT = _t5.copy(tc).sub(muzzle);
    const along = toT.dot(ch.dir);
    if (along < -0.3 || along > ab.range + 0.8) return null;
    const tAlong = clamp(along, 0, ab.range);
    if (ch.cover && ch.cover.t < tAlong) return null; // obstáculo na frente do alvo
    const closest = _t6.copy(muzzle).addScaledVector(ch.dir, tAlong);
    if (closest.distanceTo(tc) > ab.width + opp.radius * 0.55) return null;
    return { t: Math.max(0.5, tAlong), point: closest.clone() };
  },

  beamTick(actor, ch, opp, showAffinity, hitInfo) {
    const ab = ch.ability;
    ch.tickCount = (ch.tickCount || 0) + 1;
    const dir = { x: ch.dir.x, z: ch.dir.z };
    const hl = Math.hypot(dir.x, dir.z) || 1;
    dir.x /= hl; dir.z /= hl;
    const res = this.applyDamage(opp, ab.tickDamage, actor, {
      stun: 0.03, hitstop: ab.hitstop, heavy: false, interrupt: false,
      showAffinity: !!showAffinity && ab.announce === 'first', knockback: 0, launch: 0,
      hitType: 'ability', dir, hazard: true,
    });
    if (ch.tickCount === 1 || ch.tickCount % 3 === 0) audio.impact(ab.vfx === 'solarBeam' ? 'seed' : 'water');
    if (!res?.hit) return;
    this.effects.spawnParticles(hitInfo.point, {
      count: 5, colors: [ab.coreColor || '#ffffff', ...ch.colors], speed: [2, 5], size: [0.06, 0.17], life: [0.15, 0.3], radius: ab.width * 0.35,
    });
    if (res.killed || opp.dead) this.endChannel(actor, true);
  },

  updateChannel(actor, dt) {
    const ch = actor.channel;
    if (!ch) return;
    const ab = ch.ability;
    const opp = this.opponentOf(actor);
    ch.time += dt;
    const total = ch.chargeTime + ab.duration;

    if (ch.hasTarget && opp && !opp.dead && ab.trackSpeed > 0) {
      const muzzle = this.getMuzzle(actor, ch.dir, 0.85);
      const target = _t1.set(opp.pos.x, opp.pos.y + opp.mid, opp.pos.z);
      const desired = _t2.copy(target).sub(muzzle);
      if (desired.lengthSq() > 0.0001) {
        desired.normalize();
        const angle = ch.dir.angleTo(desired);
        if (angle > 0.0001) {
          const step = Math.min(angle, ab.trackSpeed * dt);
          const axis = _t3.crossVectors(ch.dir, desired);
          if (axis.lengthSq() > 1e-7) ch.dir.applyAxisAngle(axis.normalize(), step);
          else ch.dir.copy(desired);
          ch.dir.normalize();
        }
      }
    }

    const firing = ch.time >= ch.chargeTime;
    ch.firing = firing;
    const muzzle = this.getMuzzle(actor, ch.dir, 0.85);
    const hitInfo = this.channelHitTest(actor, ch, opp);

    const fadeIn = firing ? clamp((ch.time - ch.chargeTime) / 0.1, 0, 1) : 0;
    const fadeOut = clamp((total - ch.time) / 0.14, 0, 1);
    const alpha = Math.min(fadeIn, fadeOut);

    if (firing && alpha > 0) {
      const endVec = _t7.copy(muzzle).addScaledVector(ch.dir, hitInfo ? hitInfo.t : (ch.cover?.t ?? ab.range));
      ch.beamFx.group.visible = true;
      ch.beamFx.update(muzzle, endVec, { width: ab.width, alpha: 0.35 + 0.65 * alpha, time: ch.time });
      ch.fxTimer -= dt;
      if (ch.fxTimer <= 0) {
        ch.fxTimer = 0.045;
        const ep = hitInfo ? hitInfo.point : endVec;
        this.effects.spawnParticles({ x: ep.x, y: ep.y, z: ep.z }, {
          count: hitInfo ? 3 : 1, colors: ch.colors, speed: hitInfo ? [2, 5.5] : [0.4, 1.5],
          size: [0.07, 0.18], life: [0.18, 0.38], radius: ab.width * 0.4,
        });
      }
    } else {
      ch.beamFx.group.visible = false;
      if (!firing) {
        ch.fxTimer -= dt;
        if (ch.fxTimer <= 0) {
          ch.fxTimer = 0.05;
          const a = rand(0, Math.PI * 2), r = rand(0.8, 1.7);
          const sx = muzzle.x + Math.cos(a) * r, sy = muzzle.y + rand(-0.6, 0.9), sz = muzzle.z + Math.sin(a) * r;
          const dir = { x: muzzle.x - sx, y: muzzle.y - sy, z: muzzle.z - sz };
          const l = Math.hypot(dir.x, dir.y, dir.z) || 1;
          dir.x /= l; dir.y /= l; dir.z /= l;
          this.effects.spawnParticles({ x: sx, y: sy, z: sz }, {
            count: 1, colors: ch.colors, speed: [5, 9], size: [0.07, 0.15], life: [0.12, 0.24], direction: dir, spread: 0.15, radius: 0.05, drag: 0.5,
          });
        }
        ch.pulseTimer -= dt;
        if (ch.pulseTimer <= 0) {
          ch.pulseTimer = 0.16;
          this.effects.ring(actor.pos, { color: ab.color, startRadius: 0.5, endRadius: 2.0, life: 0.32, thickness: 0.12, opacity: 0.5 });
        }
      }
    }

    if (firing) {
      ch.tickTimer -= dt;
      if (ch.tickTimer <= 0) {
        ch.tickTimer += ab.tickInterval;
        if (!hitInfo && ch.cover) {
          this.damageProp(ch.cover.prop, ab.tickDamage * 1.6, actor, ch.dir);
          if (!actor.channel || this.phase !== 'fight') return;
        }
        if (hitInfo && opp && !opp.dead) {
          this.beamTick(actor, ch, opp, ch.firstTick, hitInfo);
          ch.firstTick = false;
          if (!actor.channel) return;
        }
      }
    }

    if (ch.time >= total) {
      const finalHit = this.channelHitTest(actor, ch, opp);
      if (finalHit && opp && !opp.dead) {
        const dir = { x: ch.dir.x, z: ch.dir.z };
        const hl = Math.hypot(dir.x, dir.z) || 1;
        dir.x /= hl; dir.z /= hl;
        const res = this.applyDamage(opp, ab.finalDamage ?? 2, actor, {
          knockback: ab.finalKnockback, launch: ab.finalLaunch, stun: ab.finalStun, hitstop: 0.07,
          heavy: true, showAffinity: false, dir, hitType: 'ability', hazard: true,
        });
        if (res?.hit) {
          const hp = finalHit.point;
          this.effects.explosion({ x: hp.x, y: hp.y, z: hp.z }, {
            el: elementOf(actor, ab),
            radius: 3.2, color: ab.color, colors: [ab.coreColor || '#ffffff', ab.color, '#ffffff'], count: 30, light: true, life: 0.55, ring: true,
          });
          this.addShake(0.55);
          audio.hit(true);
          audio.impact(ab.vfx === 'solarBeam' ? 'seed' : 'water');
        }
      }
      this.endChannel(actor, false);
    }
  },

  endChannel(actor, interrupted) {
    const ch = actor.channel;
    if (!ch) return;
    if (ch.beamFx) {
      ch.beamFx.dispose();
      ch.beamFx = null;
    }
    if (interrupted) {
      const muzzle = this.getMuzzle(actor, ch.dir, 0.85);
      this.effects.explosion({ x: muzzle.x, y: muzzle.y, z: muzzle.z }, {
        el: elementOf(actor, ch.ability),
        radius: 1.3, color: ch.ability.color, colors: [ch.ability.coreColor || '#ffffff', ch.ability.color], count: 10, light: false, life: 0.3, ring: false,
      });
    }
    actor.channel = null;
  },
};
