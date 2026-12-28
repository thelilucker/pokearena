import { runGait, planSteps, AIRBORNE } from './gaits.js';
import { attackOf, castOf, castWeights, legRoom, poseAttack } from './attacks.js';
import { clamp } from './utils.js';
import { playTrack, poseVictim } from './choreo.js';

// ---------------------------------------------------------------------------
// Coreografia procedural dos quadrúpedes (boneAnim.js chama poseQuadruped()
// quando rig.body === 'quadruped' e o modelo não usa clipes).
//
// Mapa de ossos do arquétipo quadrúpede (mesmos nomes de rig usados nos bípedes):
//   patas dianteiras -> armL/armR (ombro), foreL/foreR (antebraço), handL/handR (pata)
//   patas traseiras  -> thighL/thighR (quadril), shinL/shinR (canela), footL/footR (pata)
//   tronco/cabeça    -> spine, hips, head, neck, jaw
//   secundários      -> tails, ears, feelers
// Convenção (mesma do boneAnim.js, espaço do personagem: frente +Z, esquerda +X):
//   X+ inclina para frente / gira membro para trás; X- joga o membro para frente
//   nos membros anteriores/posteriores, Z+ desloca a pata para a esquerda.
// Todas as poses são aditivas em relação à pose de repouso do GLB.
// ---------------------------------------------------------------------------

const TAU = Math.PI * 2;
const smooth = (x) => {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};
const sstep = (a, b, x) => smooth(clamp((x - a) / (b - a), 0, 1));

export function poseQuadruped(rig, actor, env) {
  const P = rig.parts;
  const { add, addSpine, out, t, grounded, action, sp, spd2, localX, localZ, leanF, leanL, turn = 0 } = env;
  const sin = Math.sin, cos = Math.cos;

  const armL = P.armL ?? -1, armR = P.armR ?? -1;
  const foreL = P.foreL ?? -1, foreR = P.foreR ?? -1;
  const handL = P.handL ?? -1, handR = P.handR ?? -1;
  const thighL = P.thighL ?? -1, thighR = P.thighR ?? -1;
  const shinL = P.shinL ?? -1, shinR = P.shinR ?? -1;
  const footL = P.footL ?? -1, footR = P.footR ?? -1;
  const head = P.head ?? -1, jaw = P.jaw ?? -1;
  const tails = P.tails || [];
  const ears = P.ears || [];
  const feelers = P.feelers || [];

  let jawT = 0;

  // Base de combate quadrúpede: corpo baixo, quatro patas flexionadas e
  // afastadas, cabeça protegida e cauda pronta. Substitui a postura bípede.
  const stance = (mul = 1) => {
    if (mul <= 0.001) return;
    addSpine(0.07 * mul, -0.04 * mul, 0);
    add(head, -0.04 * mul, 0.05 * mul, 0);
    add(armL, -0.32 * mul, 0.03 * mul, 0.07 * mul);
    add(foreL, 0.9 * mul);
    add(armR, -0.32 * mul, -0.03 * mul, -0.07 * mul);
    add(foreR, 0.9 * mul);
    add(thighL, -0.32 * mul, 0.03 * mul, 0.06 * mul);
    add(shinL, 0.9 * mul);
    add(thighR, -0.32 * mul, -0.03 * mul, -0.06 * mul);
    add(shinR, 0.9 * mul);
    add(footL, -0.12 * mul);
    add(footR, -0.12 * mul);
    if (handL >= 0) add(handL, -0.06 * mul);
    if (handR >= 0) add(handR, -0.06 * mul);
    tails.forEach((ti, k) => add(ti, (0.07 + 0.015 * k) * mul, 0.025 * mul, 0));
    ears.forEach((ei) => add(ei, 0.02 * mul, 0, 0));
    rig.stagger = Math.max(rig.stagger, rig.style.stagger * mul);
    out.y -= rig.style.crouch * rig.height * mul;
    out.rx += 0.018 * mul;
  };

  // ---------------------------------------------------------------- nocaute
  if (!actor.victory) rig.victoryT = 0;
  if (actor.dead) {
    addSpine(-0.1, 0.04, 0.05);
    add(head, -0.2, 0.08, 0.08);
    add(armL, 0.22, 0, 0.5);
    add(foreL, 0.55);
    add(armR, -0.12, 0, -0.55);
    add(foreR, 0.35);
    add(thighL, 0.42, 0, 0.42);
    add(shinL, 0.65);
    add(thighR, 0.22, 0, -0.42);
    add(shinR, 0.85);
    add(footL, -0.1);
    add(footR, -0.1);
    tails.forEach((ti, k) => add(ti, 0.05, 0.1 * sin(t * 3 - k * 0.6), 0));
    ears.forEach((ei) => add(ei, -0.18, 0, 0.05));
    jawT = 0.24;
  } else if (actor.cinematic) {
    // --------------------------------------------------- cutscene de agarrão
    const c = actor.cinematic;
    jawT = c.role === 'attacker' ? playTrack(rig, c.track, c.time, { add, addSpine, out }) : poseVictim(rig, c, { add, addSpine, out });
  } else if (actor.victory && grounded) {
    // ------------------------------------------------ comemoração (K.O.)
    // peito erguido, cabeça alta e um rugido sustentado
    const vt = rig.victoryT = (rig.victoryT || 0) + env.dtc, rise = smooth(vt / 0.6), pump = 0.5 - 0.5 * cos(t * 2.2), wig = sin(t * 1.1);
    stance(0.3);
    addSpine(-0.12 * rise - 0.03 * pump, 0.05 * wig, 0);
    add(head, -0.24 * rise - 0.05 * pump, 0.10 * wig, 0);
    tails.forEach((ti, k) => add(ti, 0.08 * rise, 0.16 * sin(t * 2.2 - k * 0.45), 0));
    out.rx -= 0.05 * rise;
    jawT = 0.24 * rise + 0.08 * pump;
  } else if (actor.guardBreakTimer > 0) {
    // --------------------------------------------------- guarda quebrada
    const k = clamp(actor.guardBreakTimer / 1.2, 0, 1);
    const wob = sin(t * 22) * 0.035 * k;
    addSpine(0.2 * k, 0.05 * wob, 0.06 * wob);
    add(head, 0.18 * k, 0, wob);
    add(armL, -0.24 * k, 0, 0.08 * k);
    add(foreL, 0.95 * k);
    add(armR, -0.3 * k, 0, -0.08 * k);
    add(foreR, 0.85 * k);
    add(thighL, -0.28 * k, 0, 0.1 * k);
    add(shinL, 0.72 * k);
    add(thighR, -0.24 * k, 0, -0.1 * k);
    add(shinR, 0.65 * k);
    tails.forEach((ti, k2) => add(ti, -0.05 * k, 0.15 * sin(t * 9 + k2 * 0.5) * k, 0));
    ears.forEach((ei) => add(ei, -0.2 * k, 0, 0));
    out.y -= 0.065 * k;
    out.rx += 0.07 * k;
    out.rz += wob * 0.8;
    out.sy *= 1 - 0.04 * k;
    jawT = 0.22 * k;
  } else if (actor.guardActive) {
    // --------------------------------------------------------- guarda alta
    const gf = clamp((actor.guardFlash || 0) / 0.2, 0, 1);
    const hitK = 1 - Math.pow(1 - gf, 2);
    // fecha-se atrás dos ombros: peito baixo, cabeça recolhida, as quatro patas firmes
    const walk = rig.walkBlend || 0, still = 1 - walk, q = actor.runPhase || 0;
    const low = legRoom(rig);
    stance(0.55 * still * low);
    addSpine(0.08 - 0.08 * hitK, 0.02 * sin(t * 3.5) + 0.05 * walk * cos(q), 0);
    add(head, (0.30 + 0.10 * hitK) * (0.5 + 0.5 * low), -0.05 * walk * cos(q), 0);
    if (P.wings?.length) P.wings.forEach((w, i) => add(w, 0, 0, (i % 2 ? 1 : -1) * 0.25));
    if (walk > 0.01 && AIRBORNE.has(rig.gait)) runGait(rig, { a: 0.55 * walk, phi: q, localX, localZ, turn: 0, add, addSpine, out }, true);
    tails.forEach((ti, k) => add(ti, -0.04 - 0.12 * hitK, 0.05 * sin(t * 2.2 + k), 0));
    ears.forEach((ei, k) => add(ei, 0.05 - 0.08 * hitK, 0, 0.03 * sin(t * 3 + k)));
    out.z -= 0.10 * hitK;
    out.y -= (0.045 + 0.04 * hitK) * low - 0.012 * walk * Math.abs(cos(q));
    out.rx += 0.05 - 0.10 * hitK;
    jawT = 0.05 + 0.1 * hitK;
  } else if (!grounded && (actor.launched || 0) > 0.001) {
    // -------------------------------------- arremesso: cambalhota no ar
    if (!rig.tumbleActive) {
      rig.tumbleActive = true;
      rig.tumbleAngle = 0;
      const vy0 = Math.max(actor.vy || 0, 0);
      const y0 = Math.max(actor.pos?.y || 0, 0);
      const tAir = (vy0 + Math.sqrt(vy0 * vy0 + 2 * 30 * y0)) / 30;
      rig.tumbleSpeed = TAU / clamp(tAir, 0.34, 0.95);
      rig.tumbleDir = (rig.hitBack ?? 1) >= -0.15 ? -1 : 1;
    }
    rig.tumbleAngle += rig.tumbleDir * rig.tumbleSpeed * env.dtc;
    const th = rig.tumbleAngle;
    const h = 0.64;
    const prog = clamp(Math.abs(th) / TAU, 0, 1);
    const tuck = sin(prog * Math.PI);
    const fl = sin(t * 26);
    out.rx += th;
    out.y += h * (1 - cos(th));
    out.z += -h * sin(th);
    addSpine(-0.12 - 0.25 * tuck, 0.35 * sin(th), 0.14 * sin(th * 0.5));
    add(head, -0.2 - 0.1 * tuck, 0.12, 0);
    add(armL, -0.35 - 0.38 * tuck + 0.28 * fl * (1 - tuck), 0, 0.28 + 0.25 * tuck);
    add(foreL, 0.35 + 0.85 * tuck - 0.16 * fl);
    add(armR, -0.35 - 0.38 * tuck - 0.28 * fl * (1 - tuck), 0, -0.28 - 0.25 * tuck);
    add(foreR, 0.35 + 0.85 * tuck + 0.16 * fl);
    add(thighL, -0.3 - 0.4 * tuck + 0.2 * fl * (1 - tuck), 0, 0.22);
    add(shinL, 0.45 + 0.85 * tuck);
    add(thighR, -0.3 - 0.4 * tuck - 0.2 * fl * (1 - tuck), 0, -0.22);
    add(shinR, 0.45 + 0.85 * tuck);
    tails.forEach((ti, k) => add(ti, 0.12 + 0.08 * sin(t * 20 + k), 0.14 * sin(t * 18 + k), 0));
    ears.forEach((ei) => add(ei, 0.2 + 0.06 * fl, 0, 0));
    jawT = 0.26;
  } else if (actor.dash) {
    // ------------------------------------------------- investida / esquiva
    const dsh = actor.dash;
    const dp = dsh.dur ? clamp((dsh.time || 0) / dsh.dur, 0, 1) : 0.3;
    const ability = dsh.ability;
    const enter = smooth(clamp(dp / 0.22, 0, 1));
    const exit = 1 - smooth(clamp((dp - 0.72) / 0.28, 0, 1));
    const push = enter * exit;
    const cyc = dp * Math.PI * (ability ? 3.4 : 2.2);
    const cs = sin(cyc);
    if (ability) {
      // bote: corpo esticado, garras dianteiras à frente e patas traseiras impulsionando
      addSpine(0.2 * push, -0.16 * push, 0.05 * cs * push);
      add(head, -0.2 * push, 0.24 * push, 0);
      add(armL, -1.05 * push + 0.2 * cs, 0, 0.1 * push);
      add(foreL, -0.24 * push);
      if (handL >= 0) add(handL, -0.22 * push);
      add(armR, -0.42 * push - 0.2 * cs, 0, -0.1 * push);
      add(foreR, 0.5 * push);
      add(thighL, 0.82 * push - 0.2 * cs, 0, 0.08);
      add(shinL, 0.24 * push);
      add(thighR, 0.92 * push + 0.2 * cs, 0, -0.08);
      add(shinR, 0.3 * push);
      tails.forEach((ti, k) => add(ti, -0.04 + 0.06 * push, 0.14 * push + 0.07 * sin(cyc * 1.5 + k), 0));
      ears.forEach((ei) => add(ei, 0.26 * push, 0, 0));
      out.z += 0.25 * push;
      out.rx += 0.14 * push;
      out.y += 0.05 * push;
      out.sy *= 1 - 0.045 * push;
      out.sx *= 1 - 0.02 * push;
      out.sz *= 1 + 0.08 * push;
    } else {
      // esquiva: agacha e desliza para o lado com as quatro patas em finta
      const side = dsh.dir ? (dsh.dir.x * env.cyaw - dsh.dir.z * env.syaw) : 0;
      const fwd = dsh.dir ? (dsh.dir.x * env.syaw + dsh.dir.z * env.cyaw) : 1;
      const lat = clamp(side, -1, 1);
      addSpine(0.18 + 0.06 * push, -0.2 * lat * push, 0.08 * cs * push);
      add(head, -0.12, 0.24 * lat * push, 0);
      add(armL, -0.3 - 0.18 * cs * push, 0, 0.18 + 0.26 * lat * push);
      add(foreL, 0.7 + 0.25 * cs * push);
      add(armR, -0.3 + 0.18 * cs * push, 0, -0.18 + 0.26 * lat * push);
      add(foreR, 0.7 - 0.25 * cs * push);
      add(thighL, -0.34 - 0.24 * cs * push, 0, 0.16 + 0.2 * lat * push);
      add(shinL, 0.82 + 0.22 * cs * push);
      add(thighR, -0.34 + 0.24 * cs * push, 0, -0.16 + 0.2 * lat * push);
      add(shinR, 0.82 - 0.22 * cs * push);
      tails.forEach((ti, k) => add(ti, 0.12 + 0.04 * push, 0.1 * sin(cyc * 1.6 + k), 0));
      ears.forEach((ei) => add(ei, 0.22 * push, 0, 0));
      out.z += 0.15 * push * fwd;
      out.x += 0.08 * lat * push;
      out.y += 0.025 * push;
      out.rx += 0.1 * push * Math.max(0, fwd);
      out.rz += -lat * 0.3 * push;
      out.sy *= 1 - 0.035 * push;
      out.sz *= 1 + 0.06 * push;
    }
    jawT = ability ? 0.22 * push + 0.04 : 0.08 * push;
  } else if (actor.channel) {
    // ---------------------------------------------------------- canalização
    const ch = actor.channel;
    const ctime = ch.time || 0;
    const firingNow = ctime >= ch.chargeTime;
    const elev = Math.asin(clamp(ch.dir?.y || 0, -1, 1));
    
    if (!firingNow) {
      const ck = smooth(clamp(ctime / Math.max(0.05, ch.chargeTime), 0, 1));
      addSpine(0.08 * ck, 0.08 * ck, 0);
      add(head, 0.08 * ck, -0.08 * ck, 0);
      add(armL, -0.12 * ck, 0.08 * ck, 0.1);
      add(foreL, 0.68 * ck);
      add(armR, -0.12 * ck, -0.08 * ck, -0.1);
      add(foreR, 0.68 * ck);
      add(thighL, -0.3 * ck, 0, 0.12);
      add(shinL, 0.76 * ck);
      add(thighR, -0.3 * ck, 0, -0.12);
      add(shinR, 0.76 * ck);
      tails.forEach((ti, k) => add(ti, 0.1 * ck, 0.06 * sin(t * 9 + k), 0));
      ears.forEach((ei, k) => add(ei, -0.08 * ck, 0, 0.04 * sin(t * 7 + k)));
      out.y -= 0.06 * ck;
      out.sy *= 1 - 0.03 * ck;
      jawT = 0.07 * ck;
    } else {
      const aim = -elev * 0.5;
      const ft = ctime - ch.chargeTime;
      const kick = clamp(ft / 0.16, 0, 1);
      const recoil = (1 - kick) * (1 - kick);
      addSpine(0.12 + aim * 0.35 - 0.12 * recoil, 0.04, 0);
      add(head, -0.06 + aim * 0.45, -0.03, 0);
      add(armL, -0.56 + aim * 0.45 - 0.1 * recoil, 0, 0.13 + 0.04 * recoil);
      add(foreL, 0.48 - 0.1 * recoil);
      add(armR, -0.42 + aim * 0.35 - 0.08 * recoil, 0, -0.13 - 0.04 * recoil);
      add(foreR, 0.46 - 0.08 * recoil);
      add(thighL, -0.44, 0, 0.15);
      add(shinL, 0.8);
      add(footL, -0.16);
      add(thighR, -0.36, 0, -0.15);
      add(shinR, 0.72);
      add(footR, -0.14);
      tails.forEach((ti, k) => add(ti, 0.12 + 0.06 * recoil, 0.09 * sin(t * 11 + k * 0.6), 0));
      ears.forEach((ei, k) => add(ei, 0.08 + 0.08 * recoil, 0, 0.04 * sin(t * 14 + k)));
      out.z -= 0.1 * recoil;
      out.y -= 0.035;
      out.rx -= 0.06 * recoil;
      out.sy *= 1 - 0.02 * recoil;
      jawT = 0.1 + 0.08 * recoil;
    }
  } else if (action?.type === 'attack' && attackOf(rig.style.attack, action.step)?.w) {
    stance(0.7);
    jawT = poseAttack(rig, attackOf(rig.style.attack, action.step), clamp(action.time / action.dur, 0, 1), clamp((action.hitTime ?? action.dur * 0.32) / action.dur, 0.14, 0.62), { add, addSpine, out });
  } else if (action?.type === 'attack') {
    // ----------------------------------------------------------- combo básico
    const pr = clamp(action.time / action.dur, 0, 1);
    const hp = clamp((action.hitTime ?? action.dur * 0.32) / action.dur, 0.14, 0.62);
    if (action.step === 2) {
      // finalizador: encolhe, salta girando com as patas abertas (o giro do
      // corpo inteiro fica em actor.js) e aterrissa absorvendo
      const coil = 1 - sstep(0, 0.14, pr);
      const up = sstep(0.04, 0.2, pr);
      const down = 1 - sstep(0.72, 0.88, pr);
      const land = sstep(0.72, 0.82, pr) * (1 - sstep(0.92, 1, pr));
      const spinK = up * down;
      addSpine(0.1 * coil - 0.08 * spinK + 0.12 * land, 0.16 * coil - 0.25 * spinK, 0);
      add(head, -0.02 * coil + 0.04 * spinK + 0.06 * land, 0.2 * spinK, 0);
      add(armL, -0.28 * coil - 0.5 * spinK, 0, 0.12 * coil + 0.5 * spinK);
      add(foreL, 0.72 * coil + 0.35 * spinK + 0.35 * land);
      add(armR, -0.28 * coil - 0.5 * spinK, 0, -0.12 * coil - 0.5 * spinK);
      add(foreR, 0.72 * coil + 0.35 * spinK + 0.35 * land);
      add(thighL, -0.3 * coil - 0.26 * spinK - 0.24 * land, 0, 0.12 * coil + 0.22 * spinK);
      add(shinL, 0.66 * coil + 0.3 * spinK + 0.46 * land);
      add(thighR, -0.3 * coil - 0.26 * spinK - 0.24 * land, 0, -0.12 * coil - 0.22 * spinK);
      add(shinR, 0.66 * coil + 0.3 * spinK + 0.46 * land);
      add(footL, -0.12 * land);
      add(footR, -0.12 * land);
      tails.forEach((ti, k) => add(ti, 0.06 * spinK + 0.04 * k * coil - 0.03 * land,
        spinK * 0.22 * sin(t * 26 + k * 0.8) + spinK * 0.14 * (k % 2 ? 1 : -1), 0));
      ears.forEach((ei, k) => add(ei, -0.14 * spinK + 0.08 * coil + 0.1 * land, 0, (k % 2 ? -0.16 : 0.16) * spinK));
      out.y += 0.11 * spinK - 0.075 * land - 0.03 * coil;
      out.rx += -0.04 * spinK + 0.05 * land + 0.04 * coil;
      out.sy *= 1 + 0.04 * spinK - 0.05 * land - 0.02 * coil;
      out.sx *= 1 - 0.02 * spinK + 0.035 * land;
      out.sz *= 1 - 0.015 * spinK + 0.03 * land;
      jawT = 0.16 * coil + 0.22 * up * down;
    } else {
      // dois golpes de pata dianteira (esquerda/direita); o segundo é um gancho ascendente
      const side = action.step === 0 ? 1 : -1;
      const upper = action.step === 1;
      const wp = clamp(pr / hp, 0, 1);
      const ap = clamp((pr - hp) / Math.max(1e-3, 1 - hp), 0, 1);
      const wind = sin(clamp(wp / 0.86, 0, 1) * Math.PI) * (1 - 0.2 * wp);
      const strike = Math.pow(clamp((wp - 0.42) / 0.58, 0, 1), 1.55);
      const rec = smooth(clamp(ap / 0.8, 0, 1));
      const over = sin(clamp(ap / 0.55, 0, 1) * Math.PI) * (1 - 0.3 * ap);
      const act = strike * (1 - rec);
      const wound = wind * (1 - 0.72 * strike);
      const twist = side * (0.34 * wound - 0.62 * act - 0.12 * over);
      const aArm = side > 0 ? armL : armR;
      const aFore = side > 0 ? foreL : foreR;
      const aHand = side > 0 ? handL : handR;
      const oArm = side > 0 ? armR : armL;
      const oFore = side > 0 ? foreR : foreL;
      const jit = 0;
      addSpine(0.1 * act + 0.04 * over - 0.06 * wound - (upper ? 0.06 * act : 0), twist, -side * 0.05 * act + jit);
      add(head, 0.04 * act - 0.03 * wound - 0.02 * over - (upper ? 0.08 * act : 0), -twist * 0.7, side * 0.04 * act);
      // pata que ataca: puxa para trás/encolhe na carga e açoita à frente
      add(aArm, 0.3 * wound - (upper ? 1.55 : 1.38) * act - 0.18 * over, 0,
        side * (-0.16 * wound + 0.3 * act + 0.1 * over));
      add(aFore, 1.0 * wound - 0.28 * act + 0.42 * over);
      if (aHand >= 0) add(aHand, -0.22 * act);
      // pata oposta firma o corpo
      add(oArm, -0.16 * wound + 0.16 * act + 0.04 * over, 0, -side * (0.06 * wound + 0.08 * act));
      add(oFore, 0.55 * wound + 0.32 * act + 0.08 * over);
      // traseiras: a oposta avança, a do mesmo lado empurra
      const fThigh = side > 0 ? thighR : thighL;
      const fShin = side > 0 ? shinR : shinL;
      const fFoot = side > 0 ? footR : footL;
      const bThigh = side > 0 ? thighL : thighR;
      const bShin = side > 0 ? shinL : shinR;
      const bFoot = side > 0 ? footL : footR;
      add(fThigh, -0.34 * act + 0.16 * wound, 0, -side * 0.06 * act);
      add(fShin, 0.34 * wound + 0.42 * act);
      add(fFoot, -0.1 * act);
      add(bThigh, 0.26 * act + 0.12 * wound, 0, side * 0.06 * act);
      add(bShin, 0.26 * wound + 0.2 * act + 0.12 * over);
      add(bFoot, 0.14 * act);
      tails.forEach((ti, k) => add(ti, 0.05 + 0.06 * over - 0.03 * wound,
        side * (0.36 * wound - 0.82 * act - 0.24 * over) * (1 - 0.08 * k) + 0.05 * sin(pr * 9 + k * 0.7), 0));
      ears.forEach((ei, k) => add(ei, 0.12 * act + 0.07 * over - 0.08 * wound, 0, side * 0.1 * act * (k % 2 ? 1 : -1)));
      out.z += 0.12 * act + 0.06 * over - 0.05 * wound;
      out.x += side * (0.045 * act + 0.02 * wound);
      out.y += (upper ? 0.07 : 0.012) * act - 0.035 * wound;
      out.rx += 0.085 * act + 0.045 * over - 0.04 * wound - (upper ? 0.07 * act : 0);
      out.rz += side * (0.06 * act + 0.025 * over - 0.02 * wound);
      out.sy *= 1 - 0.025 * act + 0.02 * wound + (upper ? 0.04 * act : 0);
      out.sx *= 1 + 0.02 * act - 0.01 * wound;
      out.sz *= 1 + 0.03 * act - 0.01 * wound;
      jawT = 0.08 * wound + (upper ? 0.24 : 0.2) * act;
    }
  } else if (action?.type === 'cast') {
    // ------------------------------------------------------------- habilidades
    if (action.kind === 'spinAoe') out.ry += smooth(clamp((action.time - (action.windup || 0) * 0.7) / 0.42, 0, 1)) * TAU;
    jawT = poseAttack(rig, castOf(action.kind, '', true), 0, 1, { add, addSpine, out }, castWeights(action));
  } else if (actor.hitStun > 0) {
    // --------------------------------------------------------------- atordoado
    const hk = smooth(clamp((rig.hitTimer || 0) / 0.32, 0, 1));
    const k = clamp(actor.hitStun / 0.32, 0, 1);
    const side = rig.hitSide || 0;
    const back = rig.hitBack ?? 1;
    const backPos = Math.max(0, back);
    const power = clamp(rig.hitPower || 1, 0.7, 1.6);
    const envK = clamp(Math.max(hk, k * 0.35) * power, 0, 1.45);
    const jit = sin(t * 62) * 0.028 * envK;
    addSpine(-(0.2 + 0.2 * backPos) * envK + jit, 0.26 * side * envK, -0.24 * side * envK);
    add(head, -(0.26 * backPos + 0.13 + 0.12 * Math.max(0, -back)) * envK + jit, -0.18 * side * envK, -0.12 * side * envK);
    // patas dianteiras abrem para frear; traseiras escorregam e agacham
    add(armL, (-0.28 - 0.1 * Math.max(0, side)) * envK, 0, (0.3 + 0.15 * Math.max(0, side)) * envK);
    add(foreL, 0.5 * envK + 0.16 * hk);
    add(armR, (-0.28 - 0.1 * Math.max(0, -side)) * envK, 0, -(0.3 + 0.15 * Math.max(0, -side)) * envK);
    add(foreR, 0.5 * envK + 0.16 * hk);
    add(thighL, (-0.26 - 0.1 * Math.max(0, side)) * envK, 0, 0.1 + 0.14 * envK);
    add(shinL, (0.55 + 0.12 * Math.max(0, side)) * envK);
    add(thighR, (-0.26 - 0.1 * Math.max(0, -side)) * envK, 0, -0.1 - 0.14 * envK);
    add(shinR, (0.55 + 0.12 * Math.max(0, -side)) * envK);
    tails.forEach((ti, k2) => add(ti, (0.1 + 0.05 * backPos) * envK, 0.22 * side * envK + 0.05 * sin(t * 44 + k2), 0));
    ears.forEach((ei, k2) => add(ei, 0.16 * envK, 0, (0.12 * side + 0.08 * (k2 % 2 ? 1 : -1) * envK) * envK));
    out.z -= 0.14 * back * envK;
    out.x += 0.09 * side * envK;
    out.y += 0.012 * envK - 0.04 * envK * envK;
    out.rx -= 0.11 * backPos * envK;
    out.rz += -0.09 * side * envK;
    out.sy *= 1 - 0.035 * envK;
    out.sz *= 1 + 0.02 * envK;
    jawT = 0.22 * envK;
  } else if (!grounded && actor.airMove) {
    // pulo duplo próprio de cada Pokémon
    jawT = playTrack(rig, actor.airMove.def.keys, actor.airMove.t, { add, addSpine, out });
  } else if (!grounded) {
    // ------------------------------------------------------------------- pulo
    const rising = clamp((actor.vy || 0) / 9, -1, 1);
    const rise = Math.max(0, rising), fall = Math.max(0, -rising);
    const apex = clamp(1 - Math.abs(rising) * 1.6, 0, 1);
    const tuck = clamp(rise * 0.65 + apex * 0.55, 0, 1);
    addSpine(0.03 - 0.08 * rise + 0.12 * fall, 0.04 * sin(t * 3), 0);
    add(head, -0.08 * rise + 0.1 * fall, 0, 0);
    // dianteiras alcançam à frente na subida, recolhem no ápice e descem na queda
    add(armL, -0.62 * rise - 0.45 * tuck - 0.18 * fall, 0, 0.16 * rise + 0.1 * apex);
    add(foreL, -0.28 * rise + 0.75 * tuck + 0.25 * fall);
    add(armR, -0.62 * rise - 0.45 * tuck - 0.18 * fall, 0, -0.16 * rise - 0.1 * apex);
    add(foreR, -0.28 * rise + 0.75 * tuck + 0.25 * fall);
    // traseiras empurram para trás na subida e se recolhem no ápice
    add(thighL, 0.35 * rise - 0.5 * tuck - 0.25 * fall, 0, 0.06);
    add(shinL, 0.2 * rise + 0.75 * tuck + 0.28 * fall);
    add(thighR, 0.35 * rise - 0.5 * tuck - 0.25 * fall, 0, -0.06);
    add(shinR, 0.2 * rise + 0.75 * tuck + 0.28 * fall);
    add(footL, 0.14 * rise);
    add(footR, 0.14 * rise);
    tails.forEach((ti, k) => add(ti, -0.14 * rise + 0.22 * fall, 0.08 * sin(t * 9 + k), 0));
    ears.forEach((ei, k) => add(ei, -0.2 * rise + 0.14 * fall, 0, 0.04 * sin(t * 8 + k)));
    out.sy *= 1 + 0.07 * rise + 0.03 * fall - 0.025 * apex;
    out.sx *= 1 - 0.035 * rise - 0.015 * fall + 0.015 * apex;
    out.sz *= 1 - 0.035 * rise - 0.015 * fall + 0.015 * apex;
    out.rx += 0.08 * rise - 0.05 * fall;
    jawT = 0.06 * clamp(Math.abs(actor.vy || 0) / 8, 0, 1.2);

    // variante do pulo simples: passada de ar com a pata dianteira direita à frente
    if (actor.jumpVariant === 'felino') {
      const k = clamp(rise * 0.9 + apex * 0.6, 0, 1) * (1 - 0.2 * fall);
      addSpine(0.05 * k, 0.14 * k, 0.05 * k);
      add(head, 0.04 * k, -0.14 * k, 0);
      add(armL, 0.22 * k, 0, 0.1 * k);
      add(foreL, 0.52 * k);
      add(armR, -0.35 * k, 0, -0.08 * k);
      add(foreR, -0.24 * k);
      add(thighL, 0.24 * k, 0, 0.06 * k);
      add(shinL, 0.34 * k);
      add(thighR, -0.34 * k, 0, -0.06 * k);
      add(shinR, 0.34 * k);
      tails.forEach((ti, k2) => add(ti, 0.04 * k, 0.1 * k * (k2 % 2 ? 1 : -1), 0));
      out.rz += 0.035 * k;
      out.ry += 0.08 * k;
    }

  } else if (spd2 > 0.4) {
    // ---------------------------------------------------------------- locomoção
    const rb = 0.3 + 0.7 * rig.runBlend;
    const amp = clamp(sp / (actor.char?.speed || 8.4), 0.3, 1.18) * rb;
    const phi = actor.runPhase || 0;
    const free = AIRBORNE.has(rig.gait);
    const wF = free ? 1 : smooth(clamp((localZ - 0.2) / 0.35, 0, 1));
    const wB = free ? 0 : smooth(clamp((-localZ - 0.3) / 0.35, 0, 1));
    const wS = Math.max(0, 1 - wF - wB);

    planSteps(rig, { phi, amp, localX, localZ, wF });
    if (wF > 0.001) runGait(rig, { a: amp * wF, phi, localX, localZ, turn, add, addSpine, out }, true);

    if (wS > 0.001) {
      // passada lateral: quatro patas em passo rápido, corpo inclinado para o lado
      const al = amp * wS;
      const sL = localX >= 0 ? 1 : -1;
      const q = phi * 1.2;
      const sn = sin(q), cs = cos(q);
      for (const leg of [1, -1]) {
        const ph = q + (leg > 0 ? 0 : Math.PI);
        const lift = Math.max(0, sin(ph));
        const upperF = leg > 0 ? armL : armR;
        const lowerF = leg > 0 ? foreL : foreR;
        const upperH = leg > 0 ? thighL : thighR;
        const lowerH = leg > 0 ? shinL : shinR;
        const foot = leg > 0 ? footL : footR;
        add(upperF, -0.14 * al - 0.1 * al * lift, 0, leg * 0.06 * al + sL * 0.28 * al * lift);
        add(lowerF, al * (0.36 + 0.3 * lift));
        add(upperH, -0.14 * al - 0.1 * al * lift, 0, leg * 0.06 * al + sL * 0.26 * al * lift);
        add(lowerH, al * (0.36 + 0.3 * lift));
        add(foot, -0.1 * al * lift);
      }
      addSpine(0.05 * al, 0.13 * al * sn, -sL * 0.09 * al);
      add(head, -0.03 * al, -0.1 * al * sn, sL * 0.07 * al);
      tails.forEach((ti, k) => add(ti, 0.06 * al, -sL * al * (0.22 + 0.06 * k) + 0.06 * al * sin(q - k * 0.5), 0));
      ears.forEach((ei, k) => add(ei, 0.04 * al, 0, -sL * 0.08 * al * (k % 2 ? 1 : -1)));
      out.x += sL * 0.055 * al * (0.4 + 0.6 * sn);
      out.y += (Math.abs(cs) * 0.055 - 0.03) * al;
      out.rz += -sL * 0.17 * al;
      out.rx += 0.025 * al;
      out.sy *= 1 - 0.02 * al * (1 - Math.abs(cs));
      jawT = Math.max(jawT, 0.03 * al);
    }

    if (wB > 0.001) {
      // recuo: passos curtos e abaixados de costas para o movimento
      const ab = amp * wB;
      const q = phi * 1.35 + 0.6;
      const sn = sin(q), cs = cos(q);
      for (const leg of [1, -1]) {
        const phF = q + (leg > 0 ? 0 : Math.PI);
        const phH = phF + Math.PI;
        const liftF = Math.max(0, sin(phF));
        const liftH = Math.max(0, sin(phH));
        const upperF = leg > 0 ? armL : armR;
        const lowerF = leg > 0 ? foreL : foreR;
        const upperH = leg > 0 ? thighL : thighR;
        const lowerH = leg > 0 ? shinL : shinR;
        add(upperF, 0.36 * ab * sin(phF), 0, leg * 0.05 * ab);
        add(lowerF, ab * (0.36 + 0.34 * liftF));
        add(upperH, 0.4 * ab * sin(phH), 0, leg * 0.05 * ab);
        add(lowerH, ab * (0.36 + 0.34 * liftH));
      }
      addSpine(0.07 * ab, 0.08 * ab * sn, 0.025 * ab * sn);
      add(head, -0.03 * ab, -0.07 * ab * sn, 0);
      tails.forEach((ti, k) => add(ti, 0.1 * ab, 0.08 * ab * sn + 0.02 * k * ab, 0));
      ears.forEach((ei) => add(ei, 0.08 * ab, 0, 0));
      out.y += (Math.abs(cs) * 0.055 - 0.025) * ab;
      out.x += 0.02 * ab * sn;
      out.rx += (0.02 + 0.02 * sn) * ab;
      out.sy *= 1 - 0.018 * ab * (1 - Math.abs(cs));
      jawT = Math.max(jawT, 0.03 * ab);
    }

    out.rx += leanF * 0.8;
    out.rz += leanL * 0.6;
  } else {
    // -------------------------------------------------------------------- idle
    const st = rig.stanceBlend;
    stance(st);
    const br = sin(t * 1.6), late = sin(t * 1.6 - 0.6), sway = sin(t * 0.6);
    addSpine(0.014 * br, 0.018 * sway, 0);
    add(head, -0.018 * late, 0.05 * sway, 0);
    tails.forEach((ti, k) => add(ti, 0.02 * sin(t * 0.9 - k * 0.35), 0.085 * sin(t * 1.0 - k * 0.45), 0));
    ears.forEach((ei, k) => add(ei, 0.016 * sin(t * 1.1 + (k % 2) * 0.4), 0, 0));
    feelers.forEach((fi, k) => add(fi, 0.015 * sin(t * 1.0 - k * 0.3), 0.03 * sin(t * 0.8 - k * 0.3), 0));
    if (st > 0.01) {
      const beat = t * (1.0 + 0.2 * rig.style.tempo), wsw = sin(t * (0.28 + 0.07 * rig.style.tempo)) * rig.style.sway;
      out.y -= 0.008 * (0.5 - 0.5 * cos(beat)) * rig.style.bounce * st;
      out.x += 0.014 * wsw * st;
      out.rz += (-0.008 * wsw + leanL) * st;
      out.rx += leanF * st;
      addSpine(0.010 * sin(beat) * st, 0.022 * wsw * st, 0);
    }
    const rest = 1 - st;
    if (rest > 0.01) {
      out.x += sin(t * 0.75) * 0.016 * rest;
      out.y += sin(t * 2.0) * 0.007 * rest;
      out.rz += sin(t * 1.0) * 0.012 * rest;
      out.rx += sin(t * 0.9 + 0.5) * 0.006 * rest;
    } else if (st <= 0.01) {
      out.rz += leanL * 0.3;
      out.rx += leanF * 0.3;
    }
  }

  // ------------------------------------- impulsos globais de corpo (pouso/salto)
  if (rig.landTimer > 0) {
    const lp = 1 - rig.landTimer / 0.28;
    const sq = Math.sin(clamp(lp, 0, 1) * Math.PI) * (1 - 0.22 * lp) * (rig.landPower || 1);
    out.y -= 0.05 * sq;
    out.rx += 0.05 * sq;
    out.sy *= 1 - 0.085 * sq;
    out.sx *= 1 + 0.045 * sq;
    out.sz *= 1 + 0.045 * sq;
    add(armL, -0.16 * sq, 0, 0.06 * sq);
    add(foreL, 0.34 * sq);
    add(armR, -0.16 * sq, 0, -0.06 * sq);
    add(foreR, 0.34 * sq);
    add(thighL, -0.2 * sq, 0, 0.06 * sq);
    add(shinL, 0.42 * sq);
    add(thighR, -0.2 * sq, 0, -0.06 * sq);
    add(shinR, 0.42 * sq);
    addSpine(0.07 * sq, 0, 0);
    add(head, 0.05 * sq, 0, 0);
    tails.forEach((ti, k) => add(ti, -0.12 * sq, 0.09 * sq * (k % 2 ? 1 : -1), 0));
  }
  if (rig.jumpTimer > 0) {
    const jt = 1 - rig.jumpTimer / 0.26;
    const stJ = Math.sin(jt * Math.PI);
    out.sy *= 1 + 0.055 * stJ;
    out.sx *= 1 - 0.03 * stJ;
    out.sz *= 1 - 0.03 * stJ;
  }

  if (jaw >= 0) add(jaw, jawT, 0, 0);
}
