// Regras dos obstáculos: colisão, cobertura, dano, explosão e impacto de quem
// é arremessado contra eles. Os modelos ficam em obstacles.js.
import { PROPS } from './config.js';
import { audio } from './audio.js';

const alive = (p) => !p.broken && p.grow > 0.6;
const STEP = 0.5; // degrau que se sobe andando
const FEET = [[0, 0], [0.28, 0], [-0.28, 0], [0, 0.28], [0, -0.28]];

export const obstacleMethods = {
  // ----------------------------------------------------------------- dano
  damageProp(p, amount, source, dir) {
    if (p.broken) return;
    p.shake = 1;
    if (p.solid) {
      this.world.obstacles.debris(p, dir, 3, 0.6);
      return;
    }
    p.hp -= amount;
    if (p.hp > 0) {
      this.world.obstacles.debris(p, dir, 5, 0.7);
      audio.propHit();
      return;
    }
    this.breakProp(p, dir);
  },

  breakProp(p, dir) {
    p.broken = true;
    p.hp = 0;
    p.respawn = PROPS.respawn;
    p.group.visible = false;
    this.world.obstacles.debris(p, dir, p.def.boom ? 30 : 22, p.def.boom ? 1.5 : 1);
    audio.propBreak();
    this.addShake(0.24, 0.15, 0);
    this.effects.ring({ x: p.x, y: 0, z: p.z }, { color: p.def.debris[0], startRadius: 0.5, endRadius: p.r + 2, life: 0.32, thickness: 0.14, opacity: 0.6 });
    if (p.def.boom) this.explodeProp(p);
  },

  explodeProp(p) {
    const [c1, c2] = p.def.debris, R = PROPS.boomRadius;
    this.effects.explosion({ x: p.x, y: 0.6, z: p.z }, { radius: R, color: c1, colors: ['#ffffff', c2, c1], count: 38, light: true, life: 0.6, ring: true });
    audio.impact('fire');
    this.addShake(0.6, 0.5, -0.4);
    // atinge os dois lutadores, sem dono: também pune quem estava perto demais
    for (const a of [...this.actors]) {
      const dx = a.pos.x - p.x, dz = a.pos.z - p.z, d = Math.hypot(dx, dz) || 0.01;
      if (d > R + a.radius || a.pos.y > 3.4) continue;
      this.applyDamage(a, PROPS.boomDamage, null, { knockback: 8, launch: 4.6, stun: 0.34, heavy: true, hitstop: 0.05, dir: { x: dx / d, z: dz / d }, hazard: true });
    }
    // reação em cadeia
    for (const q of this.world.obstacles.list) if (alive(q) && !q.solid && Math.hypot(q.x - p.x, q.z - p.z) < R + q.r) this.damageProp(q, 14, null, { x: (q.x - p.x) / R, z: (q.z - p.z) / R });
  },

  damagePropsInRadius(pos, radius, source, amount) {
    for (const p of this.world.obstacles.list) {
      const dx = p.x - pos.x, dz = p.z - pos.z, d = Math.hypot(dx, dz) || 0.01;
      if (alive(p) && d < radius + p.r) this.damageProp(p, amount, source, { x: dx / d, z: dz / d });
    }
  },

  // golpe em cone à frente do lutador
  damagePropsInArc(actor, dir, reach, amount) {
    if (actor.pos.y > 2.6) return;
    for (const p of this.world.obstacles.list) {
      const dx = p.x - actor.pos.x, dz = p.z - actor.pos.z, d = Math.hypot(dx, dz) || 0.01;
      if (alive(p) && d < reach + p.r * 0.8 && (dx * dir.x + dz * dir.z) / d > 0.45) this.damageProp(p, amount, actor, dir);
    }
  },

  // --------------------------------------------------------------- consulta
  propAt(pos, radius, ignore = null) {
    return this.world.obstacles.list.find((p) => p !== ignore && alive(p) && pos.y < p.h + radius * 0.5 && Math.hypot(p.x - pos.x, p.z - pos.z) < p.r * 0.85 + radius * 0.6) || null;
  },

  // primeiro obstáculo na linha: { prop, t }
  propOnRay(from, dir, range, solidOnly = false, ignore = null) {
    const hl = Math.hypot(dir.x, dir.z);
    if (hl < 0.05) return null;
    let best = null;
    for (const p of this.world.obstacles.list) {
      if (p === ignore || !alive(p) || (solidOnly && !p.solid)) continue;
      const along = ((p.x - from.x) * dir.x + (p.z - from.z) * dir.z) / hl;
      if (along < 0) continue;
      const side = Math.abs((p.x - from.x) * dir.z - (p.z - from.z) * dir.x) / hl;
      if (side > p.r * 0.85) continue;
      const t = Math.max(0.2, along - Math.sqrt(p.r * p.r - side * side)) / hl;
      if (t > range || from.y + (dir.y || 0) * t > p.h) continue;
      if (!best || t < best.t) best = { prop: p, t };
    }
    return best;
  },

  solidBetween(a, b) {
    const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz) || 1;
    return !!this.propOnRay({ x: a.pos.x, y: a.pos.y + a.mid, z: a.pos.z }, { x: dx / d, y: 0, z: dz / d }, d - 1, true, a.perch);
  },

  nearestProp(actor, range) {
    let best = null, bd = range;
    for (const p of this.world.obstacles.list) {
      const d = Math.hypot(p.x - actor.pos.x, p.z - actor.pos.z) - p.r;
      if (alive(p) && !p.solid && d < bd) { bd = d; best = p; }
    }
    return best;
  },

  // desvio usado pela IA: contorna o que estiver logo à frente
  steerAroundProps(actor) {
    const m = actor.moveDir;
    if (m.lengthSq() < 0.1) return;
    for (const p of this.world.obstacles.list) {
      if (!alive(p) || p === actor.perch || p === this.opponentOf(actor)?.perch) continue;
      const dx = p.x - actor.pos.x, dz = p.z - actor.pos.z, d = Math.hypot(dx, dz) || 0.01;
      if (d > p.r + 2.4 || (dx * m.x + dz * m.z) / d < 0.5) continue;
      const s = dx * m.z - dz * m.x > 0 ? 1 : -1;
      m.x += (-dz / d) * s * 1.3;
      m.z += (dx / d) * s * 1.3;
      m.normalize();
    }
  },

  // ----------------------------------------------------------- plataformas
  // chão sob os pés: 0 é a quadra; mais que isso, o topo de um objeto.
  // y é a altura dos pés antes do movimento, para não puxar quem está ao lado.
  floorAt(pos, y) {
    const O = this.world.obstacles;
    let height = 0, prop = null;
    for (const p of O.list) {
      if (!p.top || !alive(p) || Math.hypot(p.x - pos.x, p.z - pos.z) > p.r + 0.7) continue;
      for (const [dx, dz] of FEET) { const h = O.heightAt(p, pos.x + dx, pos.z + dz); if (h > height && h <= y + STEP) { height = h; prop = p; } }
    }
    return { height, prop };
  },

  // --------------------------------------------------------------- colisão
  updateObstacles(dt) {
    for (const p of this.world.obstacles.list) {
      if (!p.broken) continue;
      p.respawn -= dt;
      if (p.respawn <= 0 && this.actors.every((a) => Math.hypot(a.pos.x - p.x, a.pos.z - p.z) > p.r + 2.5)) this.world.obstacles.restore(p);
    }
    for (const a of this.actors) if (!a.dead) this.collideProps(a, dt);
  },

  collideProps(a, dt) {
    a.slamCooldown = Math.max(0, (a.slamCooldown || 0) - dt);
    const px = a.lastX ?? a.pos.x, pz = a.lastZ ?? a.pos.z;
    // dash rápido: testa também o ponto mais próximo do trajeto do quadro
    const mx = a.pos.x - px, mz = a.pos.z - pz, len2 = mx * mx + mz * mz;
    for (const p of this.world.obstacles.list) {
      if (!alive(p) || a.pos.y > p.h * 0.85) continue;
      // em cima do objeto: não empurra para fora; só barra a parte mais alta
      if (p.top) {
        const on = this.floorAt(a.pos, a.pos.y);
        if (on.prop === p) {
          if (this.world.obstacles.heightAt(p, a.pos.x, a.pos.z) <= a.pos.y + STEP) continue;
          if (a.perch === p) { a.pos.x = px; a.pos.z = pz; a.moveVel.set(0, 0, 0); continue; }
        }
      }
      const min = p.r + a.radius;
      const t = len2 > 0.01 && len2 < 16 ? Math.min(1, Math.max(0, ((p.x - px) * mx + (p.z - pz) * mz) / len2)) : 1;
      if (Math.hypot(px + mx * t - p.x, pz + mz * t - p.z) >= min) continue;

      // habilidades de investida atravessam o que é quebrável
      if (a.dash?.ability && !p.solid) {
        this.breakProp(p, { x: a.dash.dir.x, z: a.dash.dir.z });
        if (this.phase !== 'fight') return;
        continue;
      }
      let dx = a.pos.x - p.x, dz = a.pos.z - p.z, d = Math.hypot(dx, dz);
      if (d >= min) continue;
      if (d < 0.01) { dx = 1; dz = 0; d = 1; }
      const nx = dx / d, nz = dz / d;

      // arremessado contra o objeto
      const into = -(a.extVel.x * nx + a.extVel.z * nz);
      if (into > PROPS.slamSpeed && (a.hitStun > 0.02 || a.launched > 0) && a.slamCooldown <= 0) {
        this.slamIntoProp(a, p, nx, nz);
        if (this.phase !== 'fight' || a.dead) return;
        if (p.broken) continue;
      }
      a.pos.x = p.x + nx * min;
      a.pos.z = p.z + nz * min;
      // desliza: remove só a velocidade que entra no objeto
      for (const v of [a.moveVel, a.extVel]) { const k = v.x * nx + v.z * nz; if (k < 0) { v.x -= nx * k; v.z -= nz * k; } }
    }
    this.clampToArena(a, false);
    a.lastX = a.pos.x;
    a.lastZ = a.pos.z;
  },

  slamIntoProp(a, p, nx, nz) {
    a.slamCooldown = 0.8;
    const foe = this.opponentOf(a);
    const dir = { x: -nx, z: -nz };
    this.effects.explosion({ x: a.pos.x - nx * a.radius, y: a.pos.y + 0.7 * a.size, z: a.pos.z - nz * a.radius }, { radius: 1.7, color: p.def.debris[0], colors: ['#ffffff', ...p.def.debris], count: 16, light: false, life: 0.35, ring: true });
    audio.hit(true);
    if (p.solid) {
      this.damageProp(p, 0, foe, dir);
      a.extVel.set(0, 0, 0);
      this.applyDamage(a, PROPS.slamSolid, foe, { knockback: 3.4, launch: 2.4, stun: 0.42, heavy: true, hitstop: 0.06, dir: { x: nx, z: nz }, unblockable: true });
    } else {
      a.extVel.multiplyScalar(0.55);
      this.applyDamage(a, PROPS.slamBreak, foe, { knockback: 0, stun: 0.32, heavy: true, hitstop: 0.06, dir, unblockable: true });
      // a explosão, se houver, vem depois do impacto
      if (!p.broken) this.breakProp(p, dir);
    }
  },
};
