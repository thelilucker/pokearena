import * as THREE from 'three';
import { GRAB, GRAVITY, TYPES } from './config.js';
import { clamp, rand, yawFromDir } from './utils.js';
import { audio } from './audio.js';
import { elementOf } from './effects.js';
import { updateActorVisual } from './actor.js';
import { fire, num, seek, triple } from './choreo.js';
import { frontOf, grabMoveOf } from './grab-moves.js';

// ---------------------------------------------------------------------------
// Agarrão: quebra a guarda na hora e abre a cena própria de cada Pokémon
// (grab-moves.js). A luta fica em pausa (phase = 'cinematic') enquanto as trilhas
// movem os dois e os golpes caem nos tempos marcados.
// ---------------------------------------------------------------------------

const _camPos = new THREE.Vector3(), _camLook = new THREE.Vector3(), _g = new THREE.Vector3(), _w = new THREE.Vector3();
// tranco da câmera e pausa do impacto por tipo de golpe
const WEIGHT = { tap: { r: 0.75, shake: 0.14, stop: 0.03 }, cut: { r: 0.8, shake: 0.2, stop: 0.04 }, heavy: { r: 1.35, shake: 0.42, stop: 0.075 }, end: { r: 2.3, shake: 0.8, stop: 0.12 } };

function grabImpactSound(vfx) {
  if (vfx === 'lightning') audio.impact('lightning');
  else if (vfx === 'fire') audio.impact('fire');
  else if (vfx === 'water') audio.impact('water');
  else if (vfx === 'vine') audio.impact('seed');
}

export const cinematicMethods = {
  // --------------------------------------------------------------- agarrão
  tryGrab(actor) {
    if (!actor || actor.dead || this.phase !== 'fight' || actor.grabCooldown > 0) return false;
    if (actor.channel || actor.dash || actor.hitStun > 0.12) return false;

    const opp = this.opponentOf(actor);
    if (!opp || opp.dead) return false;

    const dx = opp.pos.x - actor.pos.x;
    const dz = opp.pos.z - actor.pos.z;
    const dist = Math.hypot(dx, dz);
    const dot = dist > 0.001
      ? (dx / dist) * Math.sin(actor.yaw) + (dz / dist) * Math.cos(actor.yaw)
      : 1;

    if (dist > GRAB.range + this.bulk(actor, opp) || Math.abs(opp.pos.y - actor.pos.y) > 1.7 * Math.max(1, opp.size, actor.size) || dot < 0.05) {
      this.whiffGrab(actor);
      return false;
    }

    // esquiva com invulnerabilidade (dash) escapa do agarrão
    if (opp.invuln > 0.05 || opp.dash) {
      actor.grabCooldown = GRAB.whiffCooldown;
      actor.action = {
        type: 'cast', kind: 'grabWhiff', ability: { castTime: 0.28, color: '#b79bff' },
        time: 0, dur: 0.28, aimYaw: actor.yaw, hitDone: true,
      };
      this.ui.damage({ x: opp.pos.x, y: opp.pos.y + opp.headY, z: opp.pos.z }, '', 'dodge');
      audio.swing(2);
      return false;
    }

    this.startGrabCinematic(actor, opp);
    return true;
  },

  whiffGrab(actor) {
    actor.grabCooldown = GRAB.whiffCooldown;
    actor.action = {
      type: 'cast', kind: 'grabWhiff', ability: { castTime: 0.3, color: '#b79bff' },
      time: 0, dur: 0.3, aimYaw: actor.yaw, hitDone: true,
    };
    actor.guardActive = false;
    actor.guardHeld = false;
    audio.swing(2);
    this.effects.spawnParticles({ x: actor.pos.x, y: actor.pos.y + actor.mid, z: actor.pos.z }, {
      count: 5, colors: ['#c9b8ff', '#ffffff'], speed: [0.8, 2], size: [0.04, 0.1], life: [0.15, 0.3],
    });
  },

  startGrabCinematic(attacker, target) {
    if (this.phase !== 'fight' || !attacker || !target) return;
    const grab = attacker.char.grab || {
      name: 'Ataque Especial', line: '', damage: 28, color: TYPES[attacker.type].color,
      colors: [TYPES[attacker.type].color, '#ffffff'], vfx: 'generic',
    };


    // limpa estados dos dois lutadores e alinha o alvo à frente do atacante
    for (const actor of [attacker, target]) {
      actor.action = null;
      actor.dash = null;
      if (actor.channel) this.endChannel(actor, false);
      actor.hitStun = 0;
      actor.basicQueuedAt = -999;
      actor.moveDir.set(0, 0, 0);
      actor.moveVel.set(0, 0, 0);
      actor.extVel.set(0, 0, 0);
      actor.vy = 0;
      actor.ground = true;
      actor.grounded = true;
      actor.flash = 0;
    }
    if (target.guardActive) this.breakGuard(target, attacker);
    target.guardActive = false;
    target.guardHeld = false;
    target.pendingKO = false;

    attacker.yaw = yawFromDir(target.pos.x - attacker.pos.x, target.pos.z - attacker.pos.z);
    target.yaw = attacker.yaw + Math.PI;
    attacker.root.rotation.y = attacker.yaw;
    target.root.rotation.y = target.yaw;
    target.pos.x = attacker.pos.x + Math.sin(attacker.yaw) * 0.95 * (frontOf(attacker) + frontOf(target));
    target.pos.z = attacker.pos.z + Math.cos(attacker.yaw) * 0.95 * (frontOf(attacker) + frontOf(target));
    target.pos.y = attacker.pos.y;

    const move = grabMoveOf(attacker.charId), kept = [];
    this.cinematic = {
      attacker, target, grab, move, time: 0, hitIndex: 0, fired: 0, freeze: 0, released: false, ko: false,
      base: attacker.pos.clone(), yaw: attacker.yaw, gap: 0.95 * (frontOf(attacker) + frontOf(target)), unit: 0.5 * (attacker.headY + target.headY),
      // câmera do lado em que ela já estava
      side: Math.sin(attacker.yaw) * (this.camera.position.z - attacker.pos.z) - Math.cos(attacker.yaw) * (this.camera.position.x - attacker.pos.x) > 0 ? -1 : 1,
      kept, keep: (h) => { kept.push(h); return h; },
      ropes: move.vines ? [this.effects.tether(), this.effects.tether()] : [],
    };
    attacker.cinematic = { role: 'attacker', track: move.me, time: 0, plant: true };
    target.cinematic = { role: 'victim', time: 0, flail: 0, jolt: 0, drop: 0, rot: [0, 0, 0] };

    this.phase = 'cinematic';
    this.phaseTime = 0;
    this.hitStop = 0;
    this.cam.orbit = 0;

    this.effects.ring(attacker.pos, { color: grab.color, startRadius: 0.5, endRadius: 2.2, life: 0.4, thickness: 0.16, opacity: 0.8 });
    this.effects.spawnParticles({ x: target.pos.x, y: target.mid, z: target.pos.z }, {
      count: 16, colors: grab.colors || ['#ffffff'], speed: [1.5, 4], size: [0.06, 0.16], life: [0.25, 0.5],
    });
    audio.grabStart();
    this.onGrab(attacker, target, grab.name);
    this.ui.showCutscene(grab.name);
  },

  cinematicHit(c, [, share, kind, extra]) {
    const { attacker, target, grab } = c, last = kind === 'end', W = WEIGHT[kind];
    const dir = { x: target.pos.x - attacker.pos.x, z: target.pos.z - attacker.pos.z }, l = Math.hypot(dir.x, dir.z) || 1;
    dir.x /= l; dir.z /= l;
    const res = this.applyDamage(target, grab.damage * share, attacker, {
      cinematic: true, noStun: true, showAffinity: false, hitType: 'ability', dir, color: grab.color, heavy: last,
    });
    if (!res?.hit) return;
    const p = { x: target.pos.x, y: target.pos.y + target.mid - target.cinematic.drop, z: target.pos.z }, colors = [...(grab.colors || []), '#ffffff'];
    if (kind === 'cut') this.effects.slash({ x: p.x, y: 0, z: p.z }, attacker.yaw + rand(-0.6, 0.6), { color: grab.color, radius: 1.1 + 0.6 * target.size, arc: 1.9, sweep: Math.random() < 0.5 ? -1.8 : 1.8, life: 0.26, y: p.y, tilt: rand(-0.2, 0.2) });
    this.effects.explosion(p, { el: elementOf(attacker), radius: W.r * (0.55 + 0.45 * target.size), color: grab.color, colors, count: last ? 34 : kind === 'heavy' ? 18 : 9, light: last, life: last ? 0.6 : 0.32, ring: last });
    if (last) {
      this.effects.ring({ x: p.x, y: 0, z: p.z }, { color: grab.color, startRadius: 0.5, endRadius: 5.2, life: 0.5 });
      this.ui.cutsceneFlash(grab.color);
    }
    extra?.(this, attacker, target);
    target.cinematic.jolt = last ? 1 : kind === 'heavy' ? 0.85 : 0.5;
    c.freeze = W.stop;
    audio.grabImpact(last || kind === 'heavy');
    if (last || kind !== 'tap' || c.hitIndex % 2 === 0) grabImpactSound(grab.vfx);
    this.addShake(W.shake);
    if (target.pendingKO || target.hp <= 0) c.ko = true;
  },

  updateCinematic(real) {
    const c = this.cinematic;
    if (!c) {
      this.phase = 'fight';
      return;
    }
    // o impacto segura a cena por um instante
    let dt = real;
    if (c.freeze > 0) { c.freeze -= real; dt = real * 0.06; }
    c.time += dt;
    const t = c.time, { attacker: a, target: v, move, base, gap, unit } = c;
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);

    // ---- quem agarra
    const me = seek(move.me, t), go = triple(me, 'go'), q = triple(me, 'Q'), spinning = Math.abs(q[1] - (c.lastSpin ?? 0)) > 0.4 * dt;
    c.lastSpin = q[1];
    a.pos.set(base.x + (fx * go[0] + fz * go[2]) * gap, base.y + go[1] * unit, base.z + (fz * go[0] - fx * go[2]) * gap);
    this.clampToArena(a, false);
    a.cinematic.time = t;
    a.cinematic.plant = go[1] < 0.02 && Math.abs(q[0]) + Math.abs(q[2]) < 0.35 && !spinning && Math.cos(q[1]) > 0.8;

    // ---- quem foi pego
    const V = v.cinematic, foe = seek(move.foe, Math.min(t, move.release));
    V.time = t;
    V.jolt *= Math.exp(-7 * dt);
    if (!c.released) {
      const g = triple(foe, 'go'), yaw = c.yaw + num(foe, 'orb'), hold = num(foe, 'hold');
      const sx = Math.sin(yaw), sz = Math.cos(yaw);
      v.pos.set(base.x + (sx * g[0] + sz * g[2]) * gap, base.y + g[1] * unit, base.z + (sz * g[0] - sx * g[2]) * gap);
      if (hold > 0 && move.grip) { // acompanha a boca, o chifre, as garras
        const G = move.grip, r = a.rig.bones, i = [r.parts[G.bone]].flat().at(-1), f = c.yaw + q[1];
        r.list[i].bone.getWorldPosition(_g);
        _g.x += Math.sin(f) * G.out * v.radius; _g.z += Math.cos(f) * G.out * v.radius; _g.y += G.up * unit - v.mid;
        v.pos.lerp(_g, hold);
        v.pos.y = Math.max(base.y, v.pos.y);
      }
      V.rot = triple(foe, 'rot');
      V.flail = num(foe, 'flail');
      v.yaw = yaw + Math.PI;
    } else {
      // arremesso: física simples até o fim da cena
      const floor = this.floorAt(v.pos, v.pos.y).height;
      v.vy -= GRAVITY * dt;
      v.pos.x += v.extVel.x * dt;
      v.pos.z += v.extVel.z * dt;
      v.pos.y += v.vy * dt;
      v.extVel.multiplyScalar(Math.exp(-1.4 * dt));
      // o arremesso do agarrão arrebenta o que estiver no caminho
      for (const p of this.world.obstacles.list) {
        if (p.broken || p === a.perch || v.pos.y > p.h || Math.hypot(p.x - v.pos.x, p.z - v.pos.z) > p.r + v.radius) continue;
        if (!p.solid) this.breakProp(p, { x: fx, z: fz });
        else if (v.extVel.x || v.extVel.z) { // bate no sólido e cai ali mesmo, sem entrar nele
          this.damageProp(p, 0, a); this.addShake(0.25); audio.hit(true); v.extVel.set(0, 0, 0);
          const d = Math.hypot(v.pos.x - p.x, v.pos.z - p.z) || 1, k = (p.r + v.radius) / d;
          v.pos.x = p.x + (v.pos.x - p.x) * k; v.pos.z = p.z + (v.pos.z - p.z) * k;
        }
      }
      if (v.pos.y <= floor && v.vy < 0) {
        v.pos.y = floor;
        if (!v.grounded) { this.effects.ring({ x: v.pos.x, y: floor, z: v.pos.z }, { color: '#ffffff', startRadius: 0.4, endRadius: 2.2 * (0.5 + 0.5 * v.size), life: 0.32 }); this.addShake(0.18); }
        v.vy = 0; v.grounded = true; v.extVel.multiplyScalar(Math.exp(-7 * dt));
      }
      // dá a volta no ar e termina de costas no chão
      const lying = -Math.PI / 2, turn = Math.PI * 2;
      if (v.grounded) { const to = Math.round((V.rot[0] - lying) / turn) * turn + lying; V.rot[0] += (to - V.rot[0]) * (1 - Math.exp(-16 * dt)); } else V.rot[0] -= 7 * dt;
      V.rot[1] = Math.round(V.rot[1] / turn) * turn; V.rot[2] += (Math.round(V.rot[2] / turn) * turn - V.rot[2]) * (1 - Math.exp(-9 * dt));
      V.flail = v.grounded ? 0 : 0.8;
    }
    this.clampToArena(v, false);
    // deitado, o corpo encosta no chão em vez de flutuar na altura da barriga
    const upright = Math.abs(Math.cos(V.rot[0]) * Math.cos(V.rot[2])), low = clamp(1 - (v.pos.y - base.y) / (0.6 * unit), 0, 1);
    V.drop = (1 - upright) * low * Math.max(0, v.mid * 0.9 - v.radius * 0.62);
    v.root.rotation.y = v.yaw;
    v.root.position.copy(v.pos);
    a.root.position.copy(a.pos);

    // ---- cipós, efeitos e golpes
    c.ropes.forEach((r, i) => {
      if (c.released) { r.dispose(); return; }
      const s = i ? -1 : 1;
      _g.set(a.pos.x + fz * s * 0.3 * a.radius, a.pos.y + a.headY * 0.62, a.pos.z - fx * s * 0.3 * a.radius);
      _w.set(v.pos.x + fz * s * v.radius * 0.55, v.pos.y + v.mid * 1.1, v.pos.z - fx * s * v.radius * 0.55);
      const k = clamp(t / 0.3, 0.02, 1); _w.lerpVectors(_g, _w, k);
      r.update(_g, _w);
    });
    fire(move.fx, c, t, this, a, v);
    move.each?.(this, c, t, dt);
    while (c.hitIndex < move.hits.length && t >= move.hits[c.hitIndex][0]) this.cinematicHit(c, move.hits[c.hitIndex++]);

    if (!c.released && t >= move.release) {
      c.released = true;
      c.kept.forEach((h) => this.effects.fx.drop(h));
      const [ahead, lift] = move.throw, out = Math.sign(ahead) * Math.max(GRAB.throwMin, Math.abs(ahead) * GRAB.throwOut), up = lift * GRAB.throwUp;
      v.extVel.set(fx * out, 0, fz * out);
      v.vy = up;
      v.grounded = false;
    }

    if (t >= move.dur) {
      this.finishCinematic();
      return;
    }

    this.updateCinematicCamera(real);
    for (const actor of [a, v]) {
      actor.flash = Math.max(0, actor.flash - real * 1.8);
      updateActorVisual(actor, dt);
    }
    this.effects.update(dt);
  },

  updateCinematicCamera(dt) {
    const c = this.cinematic;
    if (!c) return;
    const { attacker: a, target: v } = c, cam = c.move.cam;
    let i = 0;
    while (i < cam.length - 2 && c.time >= cam[i + 1][0]) i++;
    const A = cam[i], B = cam[i + 1], k0 = clamp((c.time - A[0]) / (B[0] - A[0]), 0, 1), k = k0 * k0 * (3 - 2 * k0), at = (n) => A[n] + (B[n] - A[n]) * k;
    const big = clamp(Math.max(a.size, v.size), 0.5, 2.2), sep = Math.hypot(a.pos.x - v.pos.x, a.pos.z - v.pos.z);
    const dist = 4.1 * (0.34 + 0.66 * big) * at(2) + 0.35 * sep + 0.3 * Math.abs(a.pos.y - v.pos.y), ang = c.yaw + Math.PI + c.side * at(1);
    const w = c.released ? 0.55 : 0.5;
    _camLook.set(a.pos.x + (v.pos.x - a.pos.x) * w, (a.pos.y + a.mid) * (1 - w) + (v.pos.y + v.mid) * w, a.pos.z + (v.pos.z - a.pos.z) * w);
    _camPos.set(_camLook.x + Math.sin(ang) * dist, Math.max(0.45, _camLook.y + at(3) * dist * 0.42), _camLook.z + Math.cos(ang) * dist);

    const q = 1 - Math.exp(-(c.time < 0.35 ? 8 : 11) * dt);
    this.cam.pos.lerp(_camPos, q);
    this.cam.look.lerp(_camLook, q);

    let shx = 0, shy = 0, shz = 0;
    if (this.shake > 0.002) {
      const s = this.shake * this.shake * 0.5;
      shx = rand(-s, s);
      shy = rand(-s, s);
      shz = rand(-s, s);
      this.shake *= Math.exp(-6 * dt);
    }
    this.camera.position.set(this.cam.pos.x + shx, this.cam.pos.y + shy, this.cam.pos.z + shz);
    this.camera.lookAt(this.cam.look);
    if (Math.abs(this.camera.fov - 52) > 0.01) {
      this.camera.fov = 52;
      this.camera.updateProjectionMatrix();
    }
  },

  finishCinematic() {
    const c = this.cinematic;
    if (!c) return;
    this.cinematic = null;
    const a = c.attacker;
    const v = c.target;
    a.cinematic = null;
    v.cinematic = null;
    c.ropes.forEach((r) => r.dispose());
    c.kept.forEach((h) => this.effects.fx.drop(h));
    a.grabCooldown = GRAB.cooldown;
    a.action = null;
    a.hitStun = Math.max(a.hitStun, 0.16);
    a.guardActive = false;
    a.guardHeld = false;
    a.basicQueuedAt = -999;
    // levanta-se do chão sem pular de uma pose para a outra
    for (const actor of [a, v]) if (actor.rig.bones) actor.rig.bones.getUp = 0.45;

    v.pos.y = Math.max(v.pos.y, 0);
    v.grounded = v.pos.y <= 0.02;
    // cena acabou com o rival ainda voando: ele segue o arremesso até cair
    if (!v.grounded && !c.ko) { v.launched = 1; v.slamCooldown = 0.8; }
    v.hitStun = Math.max(v.hitStun, 0.7);
    v.flash = 0.18;
    v.pendingKO = false;
    v.root.position.copy(v.pos);

    this.phase = 'fight';
    this.phaseTime = 0;
    this.cam.orbit = 0;
    this.ui.hideCutscene();
    if (c.ko) {
      this.knockout(v, a);
      // já estava caído: não tomba outra vez
      v.deathTime = 0.6;
      const now = v.rig.bones?.outNow;
      if (now) { now.rx += 1.22; now.y -= 0.24; }
    } else {
      this.effects.ring(v.pos, { color: '#ffffff', startRadius: 0.4, endRadius: 2.2, life: 0.3, thickness: 0.1, opacity: 0.5 });
    }
  },
};
