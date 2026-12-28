import { ARENA_RADIUS, GRAB } from './config.js';
import { clamp, rand } from './utils.js';
import { tryAbility } from './abilities.js';

// ---------------------------------------------------------------------------
// IA do rival: aproxima/orbita, encadeia o combo básico, desvia de projéteis,
// áreas e investidas, e escolhe habilidades conforme a distância e a situação.
// ---------------------------------------------------------------------------

const EDGE = ARENA_RADIUS - 3.6;

function tryDodge(battle, actor, dx, dz, diff, ai, chanceMul = 1) {
  if (actor.dashCooldown > 0 || actor.dash || actor.channel) return false;
  if (ai.dodgeCooldown > 0) return false;
  if (Math.random() > clamp(diff.dodgeChance * chanceMul, 0, 0.95)) return false;
  let len = Math.hypot(dx, dz);
  if (len < 0.001) return false;
  dx /= len;
  dz /= len;
  // não vale a pena dashear para fora da arena: inverte o sentido
  const px = actor.pos.x + dx * 4.4;
  const pz = actor.pos.z + dz * 4.4;
  if (Math.hypot(px, pz) > ARENA_RADIUS - 1.4) {
    dx = -dx;
    dz = -dz;
  }
  if (!battle.tryDash(actor, { x: dx, z: dz })) return false;
  ai.dodgeCooldown = rand(0.85, 1.5);
  ai.think = Math.min(ai.think, 0.14);
  return true;
}

function handleDodges(battle, actor, target, nx, nz) {
  const diff = battle.difficulty;
  const ai = actor.ai;
  if (ai.dodgeCooldown > 0 || actor.dash || actor.channel) return;

  // --------------------------------------------------------------- projéteis
  for (const p of battle.projectiles) {
    if (p.dead || p.source === actor) continue;
    if (ai.dodgedProjectiles.has(p.id)) continue;
    const ddx = actor.pos.x - p.pos.x;
    const ddz = actor.pos.z - p.pos.z;
    const d = Math.hypot(ddx, ddz);
    if (d > 9) continue;
    const vl = Math.hypot(p.vel.x, p.vel.z) || 1;
    const approaching = (p.vel.x * ddx + p.vel.z * ddz) / (vl * (d || 1));
    if (approaching < 0.1 && d > p.radius + 2.2) continue;
    ai.dodgedProjectiles.add(p.id);
    const side = ai.strafeDir || (Math.random() < 0.5 ? 1 : -1);
    const vx = p.vel.x / vl;
    const vz = p.vel.z / vl;
    if (tryDodge(battle, actor, -vz * side, vx * side, diff, ai, 1.05)) return;
  }
  if (ai.dodgedProjectiles.size > 40) ai.dodgedProjectiles.clear();

  // ----------------------------------------------------------- áreas (AoE)
  for (const h of battle.hazards) {
    if (h.finished || h.source === actor) continue;
    if (ai.dodgedHazard.has(h)) continue;
    const ddx = actor.pos.x - h.x;
    const ddz = actor.pos.z - h.z;
    const d = Math.hypot(ddx, ddz);
    if (d > h.radius + 1.5) continue;
    ai.dodgedHazard.add(h);
    const ox = d > 0.15 ? ddx / d : nx;
    const oz = d > 0.15 ? ddz / d : nz;
    // foge da área andando enquanto o primeiro pulso não chega
    ai.flee = { x: h.x, z: h.z, radius: h.radius + 1.3, timer: 1.2 };
    if (h.pulsesLeft > 1) {
      ai.flee.timer = h.delay + h.interval * h.pulsesLeft;
    }
    if (h.pulseTimer > 0.2) {
      tryDodge(battle, actor, ox, oz, diff, ai, 1.0);
      return;
    }
  }
  if (ai.dodgedHazard.size > 40) ai.dodgedHazard.clear();

  // ---------------------------------------------------- canalização inimiga
  if (target.channel) {
    const ch = target.channel;
    if (ch !== ai.dodgedChannel) {
      ai.dodgedChannel = ch;
      const side = Math.random() < 0.5 ? 1 : -1;
      const hl = Math.hypot(ch.dir.x, ch.dir.z) || 1;
      tryDodge(battle, actor, (-ch.dir.z / hl) * side, (ch.dir.x / hl) * side, diff, ai, 1.3);
      return;
    }
  } else if (ai.dodgedChannel) {
    ai.dodgedChannel = null;
  }

  // ------------------------------------------------------ investida inimiga
  if (target.dash?.ability && target.dash !== ai.dodgedDash) {
    const d = target.dash;
    const tx = actor.pos.x - target.pos.x;
    const tz = actor.pos.z - target.pos.z;
    const td = Math.hypot(tx, tz) || 1;
    const coming = (d.dir.x * tx + d.dir.z * tz) / td;
    if (coming > 0.5 && td < d.ability.distance + 1.8) {
      ai.dodgedDash = d;
      const side = Math.random() < 0.5 ? 1 : -1;
      const probeX = actor.pos.x + -d.dir.z * side * 4.4;
      const probeZ = actor.pos.z + d.dir.x * side * 4.4;
      const s = Math.hypot(probeX, probeZ) > ARENA_RADIUS - 1.4 ? -side : side;
      tryDodge(battle, actor, -d.dir.z * s, d.dir.x * s, diff, ai, 1.1);
    }
  }
}

function projectileThreat(battle, actor) {
  for (const p of battle.projectiles) {
    if (p.dead || p.source === actor) continue;
    const dx = actor.pos.x - p.pos.x;
    const dz = actor.pos.z - p.pos.z;
    const d = Math.hypot(dx, dz);
    if (d > 7.5 || d < 0.01) continue;
    const vl = Math.hypot(p.vel.x, p.vel.z) || 1;
    if ((p.vel.x * dx + p.vel.z * dz) / (vl * d) > 0.45) return true;
  }
  return false;
}

function attempt(battle, actor, index, chance) {
  if (actor.cooldowns[index] > 0) return false;
  if (Math.random() > clamp(chance, 0, 0.95)) return false;
  const used = tryAbility(battle, actor, index);
  if (used) {
    // pausa entre conjurações: evita que a IA despeje o kit inteiro de uma vez
    const gap = (battle.difficulty.castGap ?? 1.55) * rand(0.85, 1.25);
    actor.ai.abilityCooldown = gap;
  }
  return used;
}

function decideAbility(battle, actor, target, dist, nx, nz, diff, ai) {
  if (actor.guardActive || actor.channel || actor.dash) return;
  if (actor.action && !(actor.action.type === 'attack' && actor.action.hitDone)) return;

  const abs = actor.char.abilities;
  const rate = diff.abilityRate;
  const aggr = diff.aggression;
  const hp = actor.hp / actor.maxHp;
  const time = battle.time;

  const covered = battle.solidBetween(actor, target);
  for (let i = 0; i < 4; i++) {
    if (actor.cooldowns[i] > 0) continue;
    const ab = abs[i];
    const kind = ab.kind;
    // não gasta disparo em um rival atrás de cobertura sólida
    if (covered && (kind === 'projectile' || kind === 'drainProjectile' || kind === 'beam')) continue;

    // ------------------------------------------------------------- cura
    if (kind === 'heal') {
      if (time - ai.lastHeal < 2.5) continue;
      const chance = (hp < 0.62 ? 0.92 : hp < 0.8 ? 0.42 : 0) * rate;
      if (attempt(battle, actor, i, chance)) {
        ai.lastHeal = time;
        return;
      }
      continue;
    }

    // ------------------------------------------------------------ escudo
    if (kind === 'shield') {
      if (time - (ai.lastShield ?? -10) < 1.6) continue;
      const threat = dist <= ab.burstRadius * 0.92 || projectileThreat(battle, actor);
      let chance = threat ? 0.9 * rate : 0;
      if (!threat && hp < 0.55 && dist < ab.burstRadius + 2) chance = 0.3 * rate;
      if (attempt(battle, actor, i, chance)) {
        ai.lastShield = time;
        return;
      }
      continue;
    }

    // -------------------------------------------------------- giro / redemoinho
    if (kind === 'spinAoe') {
      if (dist > ab.radius * 0.88 + target.radius) continue;
      const chance = 0.95 * rate;
      if (attempt(battle, actor, i, chance)) return;
      continue;
    }

    // -------------------------------------------------------------- buffs
    if (kind === 'buff') {
      if (time - ai.lastBuff < 2.2) continue;
      let useful = false;
      if (ab.heal) {
        // Chama Vital: cura e aumenta dano (só vale a pena se já levou dano ou está perto)
        useful = hp < 0.72 || (hp < 0.95 && dist < 9) || (target.hitStun > 0.25 && dist < 10);
      } else if (ab.speedMult > 1) {
        // Agilidade: acelera e recarrega o dash
        useful = !ai.opening || dist < 9 || actor.dashCooldown > 0.5;
      } else {
        useful = true;
      }
      const chance = (useful ? 0.66 : 0.08) * rate;
      if (attempt(battle, actor, i, chance)) {
        ai.lastBuff = time;
        return;
      }
      continue;
    }

    // ------------------------------------------------------------ AoE no alvo
    if (kind === 'aoeTarget') {
      // não usa o golpe de área à distância máxima: prefere quando já está mais perto
      const maxDist = Math.min(ab.range - 0.6, 12.5);
      if (dist > maxDist) continue;
      let mult = 0.42;
      if (target.channel) mult = target.channel.firing ? 0.95 : 0.85;
      else if (target.hitStun > 0.16) mult = 1.0;
      else if (target.dash) mult = 0.08;
      else if (target.action?.type === 'attack' || target.action?.type === 'cast') mult = 0.8;
      else if (target.pos.y > 1.6) mult = 0.6;
      const chance = 0.82 * rate * mult * (0.75 + aggr * 0.3);
      if (attempt(battle, actor, i, chance)) return;
      continue;
    }

    // ---------------------------------------------------------------- feixe
    if (kind === 'beam') {
      if (dist > ab.range * 0.82 || dist < 2.0) continue;
      let mult = target.dashCooldown > 0.3 ? 1.15 : 0.62;
      if (target.channel) mult = 1.2;
      if (target.hitStun > 0.2) mult = 1.35;
      const chance = 0.8 * rate * mult;
      if (attempt(battle, actor, i, chance)) return;
      continue;
    }

    // ------------------------------------------------------ investida / dreno
    if (kind === 'dashStrike') {
      if (dist < 2.0 || dist > ab.distance + 4.8) continue;
      let mult = 1;
      if (target.channel) mult = 1.35;
      else if (target.hitStun > 0.12) mult = 1.15;
      else if (target.dash) mult = 0.2;
      else if (dist > ab.distance) mult = 0.7;
      const chance = 0.74 * rate * mult * (0.7 + aggr * 0.35);
      if (attempt(battle, actor, i, chance)) return;
      continue;
    }
    if (kind === 'drainProjectile') {
      const maxRange = ab.speed * ab.life * 0.85;
      if (dist < 1.3 || dist > maxRange) continue;
      let mult = hp < 0.7 ? 1.25 : 0.88;
      if (target.channel) mult = 1.2;
      const chance = 0.72 * rate * mult;
      if (attempt(battle, actor, i, chance)) return;
      continue;
    }

    // ---------------------------------------------------- projétil / chicote
    if (kind === 'projectile') {
      const maxRange = ab.speed * ab.life * 0.85;
      if (dist < 1.3 || dist > maxRange) continue;
      let mult = 1;
      if (target.channel) mult = 1.25;
      else if (target.pos.y > 2.2) mult = 0.4;
      const chance = 0.62 * rate * mult;
      if (attempt(battle, actor, i, chance)) return;
      continue;
    }
    if (kind === 'meleeArc') {
      if (dist < 1.0 || dist > ab.range - 0.5) continue;
      let mult = 0.85;
      if (target.channel) mult = 1.35;
      else if (dist > 4.2) mult = 1.05;
      const chance = 0.82 * rate * mult;
      if (attempt(battle, actor, i, chance)) return;
      continue;
    }
  }
}

function hasRangedOption(actor, dist) {
  const abs = actor.char.abilities;
  for (let i = 0; i < 4; i++) {
    if (actor.cooldowns[i] > 0) continue;
    const ab = abs[i];
    if (ab.kind === 'projectile' || ab.kind === 'drainProjectile') {
      if (dist <= ab.speed * ab.life * 0.85) return true;
    } else if (ab.kind === 'aoeTarget' || ab.kind === 'beam') {
      if (dist <= ab.range * 0.85) return true;
    } else if (ab.kind === 'meleeArc') {
      if (dist <= ab.range - 0.6) return true;
    }
  }
  return false;
}

function updateBasicAI(battle, actor, target, dist) {
  const ai = actor.ai;
  const diff = battle.difficulty;
  if (actor.guardActive || actor.channel || actor.dash || actor.hitStun > 0.06) return;

  if (actor.action?.type === 'attack') {
    const a = actor.action;
    if ((ai.comboLeft || 0) > 0 && ai.queuedStep !== a.step && a.time >= Math.max(a.hitTime + 0.03, a.dur * 0.42)) {
      battle.requestBasic(actor);
      ai.queuedStep = a.step;
      ai.comboLeft -= 1;
    }
    return;
  }
  if (actor.action) return;
  ai.queuedStep = -1;
  if (!diff.aggression) return; // Treino: o boneco só apanha

  const reach = actor.char.basic.steps[0].reach;
  if (dist > reach + battle.bulk(actor, target) + 0.33) return;
  // o rival errou ou se desequilibrou: contra-ataca sem esperar
  const opening = target.action?.pace < 1 || target.hitStun > 0.22;
  if (opening && ai.punished !== target.action && Math.random() < diff.aggression) ai.attackCooldown = 0;
  ai.punished = target.action;
  if ((ai.attackCooldown || 0) > 0) return;
  if (target.pos.y - actor.pos.y > 1.9) return;

  battle.requestBasic(actor);
  let planned = 1;
  if (Math.random() < diff.comboChain) planned = 2;
  if (Math.random() < diff.comboChain * 0.85) planned = 3;
  ai.comboLeft = planned - 1;
  ai.queuedStep = -1;
  ai.attackCooldown = diff.reaction * rand(0.3, 0.75) + rand(0.2, 0.9) * (1.25 - diff.aggression);
}

export function updateAI(battle, actor, target, dt) {
  if (!actor || !target || actor.dead || target.dead || battle.phase !== 'fight') {
    if (actor) actor.moveDir.set(0, 0, 0);
    return;
  }
  const diff = battle.difficulty;
  const ai = actor.ai;
  const profile = actor.char.ai;

  if (!ai.opening) {
    // pequeno respiro no início da luta antes da primeira habilidade
    ai.opening = true;
    ai.abilityCooldown = 1.35 - diff.aggression * 0.6;
  }

  ai.think -= dt;
  ai.abilityCooldown = Math.max(0, (ai.abilityCooldown || 0) - dt);
  ai.dodgeCooldown = Math.max(0, ai.dodgeCooldown - dt);
  ai.approachCooldown = Math.max(0, ai.approachCooldown - dt);
  ai.attackCooldown = Math.max(0, (ai.attackCooldown || 0) - dt);
  ai.guardCooldown = Math.max(0, (ai.guardCooldown || 0) - dt);
  ai.grabCooldown = Math.max(0, (ai.grabCooldown || 0) - dt);
  ai.strafeTimer -= dt;
  if (ai.flee) {
    ai.flee.timer -= dt;
    if (ai.flee.timer <= 0) ai.flee = null;
  }
  if (ai.strafeTimer <= 0) {
    ai.strafeTimer = rand(1.1, 2.6);
    if (Math.random() < 0.55) ai.strafeDir = -ai.strafeDir;
    else ai.strafeDir = Math.random() < 0.5 ? 1 : -1;
  }

  const dx = target.pos.x - actor.pos.x;
  const dz = target.pos.z - actor.pos.z;
  const dist = Math.hypot(dx, dz) || 0.001;
  const nx = dx / dist;
  const nz = dz / dist;
  const tx = -nz * ai.strafeDir;
  const tz = nx * ai.strafeDir;

  // ---------------------------------------------------------------- desvios
  handleDodges(battle, actor, target, nx, nz);

  // ----------------------------------------------------------- defesa ativa
  const threat = (target.action?.type === 'attack' && dist < 4.5 + battle.bulk(actor, target))
    || !!target.channel
    || !!target.dash?.ability
    || projectileThreat(battle, actor);
  if (actor.guardActive && battle.time >= ai.guardUntil) battle.setGuard(actor, false);
  if (!actor.guardActive && ai.guardCooldown <= 0 && !actor.action && !actor.dash && !actor.channel && actor.hitStun <= 0.05) {
    const chance = diff.guardChance * (threat ? 1 : 0.12);
    if (Math.random() < chance * dt * 4.2) {
      battle.setGuard(actor, true);
      if (actor.guardActive) {
        ai.guardUntil = battle.time + rand(0.45, 1.05);
        ai.guardCooldown = rand(1.2, 2.6);
      }
    }
  }

  // ----------------------------------------------- agarrão contra a guarda
  if (ai.grabCooldown <= 0 && !actor.action && !actor.dash && !actor.channel && actor.hitStun <= 0.05
      && dist < GRAB.range + battle.bulk(actor, target)) {
    const chance = target.guardActive ? diff.grabChance : diff.grabChance * 0.08;
    if (Math.random() < chance * dt * 5) {
      const grabbed = battle.tryGrab(actor);
      ai.grabCooldown = grabbed ? rand(9, 14) : rand(3, 5);
      if (grabbed) return;
    }
  }

  // -------------------------------------------------------------- movimento
  if (actor.dash) {
    actor.moveDir.set(0, 0, 0);
  } else {
    let mx = 0;
    let mz = 0;
    const aggr = diff.aggression;

    if (ai.flee) {
      const fx = actor.pos.x - ai.flee.x;
      const fz = actor.pos.z - ai.flee.z;
      const fd = Math.hypot(fx, fz) || 0.001;
      if (fd < ai.flee.radius) {
        // corre para fora da área de perigo
        mx = (fx / fd) + tx * 0.25;
        mz = (fz / fd) + tz * 0.25;
      }
    }

    if (mx === 0 && mz === 0 && !actor.channel) {
      if (dist > profile.maxRange) {
        // aproxima em diagonal leve
        mx = nx + tx * 0.22;
        mz = nz + tz * 0.22;
      } else if (dist < profile.minRange) {
        // recua mantendo distância; se muito perto, recua mais forte
        const back = dist < profile.minRange * 0.62 ? 1.1 : 0.78;
        const orbit = 0.8 - aggr * 0.35;
        mx = -nx * back + tx * orbit;
        mz = -nz * back + tz * orbit;
      } else {
        // faixa ideal: orbita e fecha gradualmente até a distância de ataque
        const span = Math.max(1.2, profile.maxRange - profile.minRange);
        const depth = clamp((dist - profile.minRange + 0.4) / span, 0, 1);
        let inward = depth * (0.32 + aggr * 0.5);
        const reach = actor.char.basic.steps[0].reach;
        if (dist > reach + battle.bulk(actor, target) + 0.7 && !hasRangedOption(actor, dist)) inward += 0.45;
        mx = tx + nx * inward;
        mz = tz + nz * inward;
      }
    } else if (mx === 0 && mz === 0 && actor.channel) {
      // durante o feixe, anda pouco para o lado para não ficar parado demais
      mx = tx * 0.4;
      mz = tz * 0.4;
    }

    // viés para o centro quando perto da borda
    const r = Math.hypot(actor.pos.x, actor.pos.z);
    if (r > EDGE) {
      const k = clamp((r - EDGE) / (ARENA_RADIUS - EDGE), 0, 1.5);
      mx -= (actor.pos.x / r) * k * 2.3;
      mz -= (actor.pos.z / r) * k * 2.3;
    }

    const ml = Math.hypot(mx, mz);
    if (ml > 0.001) {
      actor.moveDir.set(mx / ml, 0, mz / ml);
      battle.steerAroundProps(actor);
    }
    else actor.moveDir.set(0, 0, 0);
  }

  // pulinhos ocasionais para esquivar de golpes rasteiros
  if (profile.hop > 0 && actor.grounded && !actor.channel && !actor.action && !actor.dash && ai.flee && Math.random() < profile.hop * dt * 6) {
    battle.tryJump(actor, actor.moveDir);
  }

  // rival em cima de um objeto: sobe atrás dele (com pulo duplo se precisar)
  const perch = target.perch;
  if (perch && actor.perch !== perch && target.pos.y - actor.pos.y > 1.1 && dist < perch.r + 3 && !actor.channel && !actor.action && !actor.dash) {
    actor.moveDir.set(nx, 0, nz);
    if (actor.grounded ? Math.random() < diff.aggression * dt * 5 : actor.vy < 2.5 && actor.jumpsLeft > 0) battle.tryJump(actor, actor.moveDir);
  }

  // ---------------------------------------------------------- ataque básico
  updateBasicAI(battle, actor, target, dist);

  // -------------------------------------------------- dash de aproximação
  if (!actor.channel && !actor.action && !actor.dash && ai.approachCooldown <= 0 && actor.dashCooldown <= 0
      && dist > profile.maxRange + 3 && dist < 18) {
    ai.approachCooldown = rand(2.2, 4.6) / Math.max(0.45, diff.aggression);
    if (Math.random() < 0.32 + diff.aggression * 0.45) {
      const side = ai.strafeDir * 0.25;
      const ax = nx - nz * side;
      const az = nz + nx * side;
      battle.tryDash(actor, { x: ax, z: az });
    }
  }

  // ------------------------------------------------------------ habilidades
  if (ai.think <= 0 && (ai.abilityCooldown || 0) <= 0) {
    ai.think = diff.reaction * rand(0.85, 1.3) + 0.04;
    decideAbility(battle, actor, target, dist, nx, nz, diff, ai);
  }
}

export { decideAbility };
