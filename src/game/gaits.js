// Marchas: como cada Pokémon se desloca. MODEL_DEFS.gait escolhe uma delas.
//
//   run     corrida leve (padrão)                   heavy   passada pesada, sem voo
//   waddle  gingado de braços abertos               bound   saltos de quatro patas
//   hover   desliza no ar, membros recolhidos       fly     voa batendo as asas
//   gallop  galope                                  trot    trote de pescoço comprido
//
// Quem anda no chão tem os pés resolvidos em body-solver.js: aqui ficam o ritmo
// (STEPS) e o resto do corpo. `phi` avança 2π por ciclo e vale 0 quando o pé
// esquerdo (ou a traseira esquerda) toca o chão.
//
// Sinais dos ossos: coxa/braço em X, + vai para trás; braço esquerdo em Z, + levanta.
const sin = Math.sin, cos = Math.cos, TAU = Math.PI * 2;
const up = (v) => Math.max(0, v);

export const CADENCE = { run: 0.90, heavy: 0.66, waddle: 1.02, bound: 0.74, hover: 0.5, fly: 0.62, gallop: 0.80, trot: 0.62 };
export const AIRBORNE = new Set(['hover', 'fly']);

// duty = parte do ciclo com o pé no chão; stride e lift em comprimentos de perna;
// at = momento do contato de cada pé: traseiros E/D, dianteiros E/D
const STEPS = {
  run: { duty: 0.36, stride: 1.40, lift: 0.52, at: [0, 0.5] },
  heavy: { duty: 0.56, stride: 1.25, lift: 0.40, at: [0, 0.5] },
  waddle: { duty: 0.48, stride: 1.05, lift: 0.50, at: [0, 0.5] },
  bound: { duty: 0.36, stride: 1.05, lift: 0.34, at: [0, 0.05, 0.44, 0.50] },
  gallop: { duty: 0.31, stride: 1.45, lift: 0.50, at: [0, 0.11, 0.43, 0.55] },
  trot: { duty: 0.52, stride: 1.05, lift: 0.36, at: [0, 0.5, 0.54, 0.04] },
};
const SHUFFLE = [0, 0.5, 0.5, 0];

// Prepara o ciclo dos pés para o solucionador. Para a frente usa a marcha; de
// lado e para trás, passos curtos em pares diagonais.
export function planSteps(rig, { phi, amp, localX, localZ, wF }) {
  if (!rig.solver) return;
  const st = rig.step || (rig.step = { w: 0, dx: 0, dz: 1, narrow: 1, shift: 0, legs: [0, 1, 2, 3].map(() => ({ phase: 0, duty: 0.4, stride: 0, lift: 0 })) });
  const g = STEPS[rig.gait] || STEPS.run, style = rig.style, p = phi / TAU;
  st.dx = localX; st.dz = localZ; st.narrow = 1 - 0.28 * wF * (rig.gait === 'run' || rig.gait === 'heavy' ? 1 : 0);
  st.shift = rig.gait === 'bound' ? -0.36 * wF : 0;
  rig.solver.legs.forEach((L, k) => {
    const s = st.legs[k], len = L.la + L.lb, a = Math.min(1.1, 0.35 + 0.75 * amp);
    let at = SHUFFLE[k] - g.at[k]; at -= Math.round(at);
    s.phase = p - (g.at[k] + at * (1 - wF));
    s.duty = g.duty + (0.52 - g.duty) * (1 - wF);
    s.stride = len * style.stride * (g.stride * wF + 0.72 * (1 - wF)) * a;
    s.lift = len * style.lift * (g.lift * wF + 0.24 * (1 - wF)) * a;
  });
}

// O corpo inteiro (altura e inclinação) muda com suavidade ao entrar e sair da
// marcha. O giro é em torno do meio do corpo, não dos pés.
export function settleGait(rig, out, dt, active) {
  const g = rig.gaitBody || (rig.gaitBody = { y: 0, rx: 0, rz: 0 });
  const k = 1 - Math.exp(-(active ? 9 : 7) * dt), t = active ? rig.gaitTarget : null;
  g.y += ((t?.y || 0) - g.y) * k; g.rx += ((t?.rx || 0) - g.rx) * k; g.rz += ((t?.rz || 0) - g.rz) * k;
  if (Math.abs(g.y) + Math.abs(g.rx) + Math.abs(g.rz) < 1e-3) return;
  const h = (rig.height || 1.9) * 0.45;
  out.y += g.y + h * (1 - cos(g.rx) * cos(g.rz));
  out.z -= h * sin(g.rx);
  out.x += h * sin(g.rz);
  out.rx += g.rx; out.rz += g.rz;
}

export function runGait(rig, { a, phi, localX = 0, localZ = 1, turn = 0, add, addSpine, out }, quad = false) {
  const P = rig.parts, b = (n) => P[n] ?? -1;
  const tails = P.tails || [], ears = P.ears || [], feelers = P.feelers || [], wings = P.wings || [];
  const H = rig.height || 1.9;
  const T = rig.gaitTarget || (rig.gaitTarget = { y: 0, rx: 0, rz: 0 });
  T.y = 0; T.rx = 0; T.rz = Math.max(-0.24, Math.min(0.24, -turn * 0.026)) * a;
  const head = (x, y = 0, z = 0) => add(b('head'), x, y, z);

  switch (rig.gait) {
    case 'run': {
      // L = 1 com a perna esquerda à frente; o braço contrário acompanha com atraso
      const L = cos(phi), lag = cos(phi - 0.42), lag2 = cos(phi - 0.85), hop = cos(2 * (phi - 2.70)), side = cos(phi - 1.13);
      const w = a * (rig.style.armSwing ?? 1), fwd = 0.55;
      add(b('armL'), w * (0.92 * lag - 0.10), 0.10 * a * lag, 0.12 * a); add(b('armR'), w * (-0.92 * lag - 0.10), 0.10 * a * lag, -0.12 * a);
      add(b('foreL'), -w * (fwd + 0.55 - 0.40 * lag2)); add(b('foreR'), -w * (fwd + 0.55 + 0.40 * lag2));
      add(b('handL'), -0.22 * w * lag2); add(b('handR'), 0.22 * w * lag2);
      add(b('hips'), 0.03 * a, -0.20 * a * L, 0.07 * a * side);
      addSpine(0.13 * a + 0.045 * a * cos(2 * phi - 1.2), 0.34 * a * cos(phi - 0.2), -0.09 * a * side);
      // a cabeça fica firme: desfaz o giro do tronco e assenta um instante depois
      head(-0.13 * a - 0.05 * a * cos(2 * phi - 2.0), -0.26 * a * cos(phi - 0.3), 0.05 * a * side);
      tails.forEach((t, i) => add(t, a * (0.13 + 0.09 * cos(2 * phi - 2.4 - i * 0.5)), 0.22 * a * cos(phi - 0.9 - i * 0.55), 0));
      ears.forEach((e, i) => add(e, a * (-0.24 - 0.12 * cos(2 * phi - 1.9 - (i % 3) * 0.4)), 0, 0.05 * a * lag));
      feelers.forEach((f, i) => add(f, a * (0.10 + 0.07 * cos(2 * phi - 2 - i * 0.3)), 0, 0));
      out.y += a * H * (0.017 * hop + 0.002); out.x += a * H * 0.012 * side; out.rz += -0.035 * a * side;
      T.rx = 0.16 * a;
      break;
    }
    case 'heavy': {
      const L = cos(phi), lag = cos(phi - 0.5), lag2 = cos(phi - 1.0), side = cos(phi - 1.76);
      // cada contato afunda e volta numa curva só, sem tranco: é o que dá peso
      const since = ((phi / Math.PI) % 1 + 1) % 1, thud = sin(Math.PI * Math.min(1, since / 0.55)) ** 2;
      const w = a * (rig.style.armSwing ?? 1);
      add(b('armL'), w * (0.62 * lag - 0.22), 0, 0.14 * a + 0.05 * a * thud); add(b('armR'), w * (-0.62 * lag - 0.22), 0, -0.14 * a - 0.05 * a * thud);
      add(b('foreL'), -w * (0.42 - 0.24 * lag2)); add(b('foreR'), -w * (0.42 + 0.24 * lag2));
      add(b('handL'), -0.16 * w * lag2 + 0.10 * a * thud); add(b('handR'), 0.16 * w * lag2 + 0.10 * a * thud);
      add(b('hips'), 0.02 * a, -0.15 * a * L, 0.08 * a * side);
      addSpine(0.15 * a + 0.07 * a * thud, 0.30 * a * cos(phi - 0.3), -0.13 * a * side);
      head(-0.15 * a + 0.06 * a * cos(2 * phi - 1.6), -0.20 * a * cos(phi - 0.4), 0.09 * a * side);
      tails.forEach((t, i) => add(t, a * (0.08 + 0.05 * cos(2 * phi - 1.4 - i * 0.4)), 0.24 * a * cos(phi - 1.1 - i * 0.5), 0));
      ears.forEach((e, i) => add(e, a * (-0.10 + 0.10 * cos(2 * phi - 1.5 - i * 0.2)), 0, 0));
      out.y += a * H * (0.022 * cos(2 * (phi - 1.76)) - 0.014 * thud + 0.004); out.x += 0.022 * a * H * side; out.rz += -0.05 * a * side;
      T.rx = 0.13 * a;
      break;
    }
    case 'waddle': {
      const L = cos(phi), side = cos(phi - 1.5), late = cos(phi - 2.1), hop = 0.5 - 0.5 * cos(2 * (phi - 1.5));
      add(b('armL'), 0, -0.25 * a * L, a * (0.30 + 0.30 * late)); add(b('armR'), 0, -0.25 * a * L, -a * (0.30 - 0.30 * late));
      add(b('foreL'), 0, 0, 0.26 * a * cos(phi - 2.6)); add(b('foreR'), 0, 0, 0.26 * a * cos(phi - 2.6));
      addSpine(0.04 * a, 0.20 * a * L, -0.05 * a * side); head(-0.05 * a, -0.14 * a * L, 0.10 * a * side);
      ears.forEach((e) => add(e, a * (-0.12 + 0.12 * cos(2 * phi - 2)), 0, 0.14 * a * late));
      out.y += a * H * (0.024 * hop - 0.008); out.rz += -0.09 * a * side; out.x += 0.025 * a * H * side;
      T.rx = 0.10 * a;
      break;
    }
    case 'bound': case 'gallop': {
      // um arco por ciclo: sobe encolhido, desce esticando
      const E = cos(phi - 2.45), pitch = cos(phi - 3.9), fly = cos(phi - 5.6), late = cos(phi - 2.9);
      const bound = rig.gait === 'bound', flex = bound ? 0.14 : 0.12;
      add(b('hips'), a * (0.10 * -E)); addSpine(a * (0.04 - flex * E), 0, 0.03 * a * cos(phi - 1));
      const necks = Array.isArray(P.neck) ? P.neck : P.neck >= 0 ? [P.neck] : [];
      for (const n of necks) add(n, a * (0.16 + 0.10 * late - 0.08 * pitch) / necks.length);
      head(a * ((bound ? -0.98 : -0.10) + 0.10 * late - 0.10 * pitch));
      ears.forEach((e, i) => add(e, a * (-0.30 - 0.10 * cos(phi - 2.9 - (i % 3) * 0.35)), 0, 0));
      tails.forEach((t, i) => add(t, a * ((bound ? -0.32 : -0.06) + 0.14 * cos(phi - 3.4 - i * 0.4)), 0.07 * a * cos(phi - i * 0.5), 0));
      feelers.forEach((q, i) => add(q, 0.12 * a * cos(phi - 3 - i * 0.4), 0, 0));
      wings.forEach((q, i) => add(q, 0, 0, (i % 2 ? 1 : -1) * a * (0.35 + 0.05 * late)));
      out.y += a * H * (0.022 * fly - (bound ? 0 : 0.035 * (rig.style.squat ?? 1))); out.rx += (bound ? 0.10 : 0.06) * a * pitch;
      if (bound) { T.rx = 1.18 * a; T.y = -0.055 * H * a; } else T.rx = 0.03 * a;
      break;
    }
    case 'trot': {
      const L = cos(phi), beat = cos(2 * (phi - 1.6)), side = cos(phi - 1.6);
      add(b('hips'), 0, -0.07 * a * L, 0.04 * a * side); addSpine(0.02 * a, 0.10 * a * L, -0.05 * a * side);
      const nod = 0.08 * a * cos(2 * phi - 2.6), necks = Array.isArray(P.neck) ? P.neck : P.neck >= 0 ? [P.neck] : [];
      for (const n of necks) add(n, (0.13 * a + nod) / necks.length, -0.05 * a * L / necks.length, 0);
      head(-0.12 * a - nod * 0.75 + 0.03 * a * cos(2 * phi - 3.4), -0.03 * a * L);
      tails.forEach((t, i) => add(t, 0.03 * a * cos(2 * phi - 2 - i * 0.35), 0.10 * a * cos(phi - 1 - i * 0.42), 0));
      feelers.forEach((f, i) => add(f, 0.05 * a * cos(2 * phi - i * 0.3), 0.05 * a * cos(phi - i * 0.3), 0));
      out.y += a * H * (0.016 * beat - 0.014); out.rz += -0.03 * a * side; out.x += 0.010 * a * H * side;
      break;
    }
    case 'hover': {
      const tilt = rig.tilt ?? 0.4, drift = sin(phi), soft = sin(phi - 0.8);
      if (quad) {
        // recolhe as quatro pernas sob o corpo e deixa o vento puxá-las para trás
        for (const [n, m, z, k] of [['armL', 'foreL', 1, 0], ['armR', 'foreR', -1, 0.5], ['thighL', 'shinL', 1, 1.0], ['thighR', 'shinR', -1, 1.5]]) {
          const q = sin(phi - k);
          add(b(n), a * (0.16 * localZ + 0.03 * q), 0, -z * a * (0.42 + 0.04 * q) - 0.14 * a * localX);
          add(b(m), a * (0.24 * localZ + 0.05 * sin(phi - k - 0.7)), 0, -z * a * (0.66 + 0.07 * sin(phi - k - 0.7)));
        }
        T.y = (rig.lift ?? 0.3) * a + 0.05 * a * drift; T.rx = tilt * a * localZ; T.rz += -0.24 * a * localX;
        break;
      }
      add(b('thighL'), a * (0.55 + 0.10 * drift), 0, 0.06 * a); add(b('thighR'), a * (0.40 + 0.10 * soft), 0, -0.06 * a);
      add(b('shinL'), a * (0.35 + 0.10 * soft)); add(b('shinR'), a * (0.60 + 0.10 * drift));
      add(b('footL'), 0.45 * a); add(b('footR'), 0.45 * a);
      add(b('armL'), a * (0.62 + 0.08 * soft), 0, a * (0.34 + 0.06 * drift)); add(b('armR'), a * (0.62 + 0.08 * drift), 0, -a * (0.34 + 0.06 * soft));
      add(b('foreL'), -0.25 * a); add(b('foreR'), -0.25 * a);
      addSpine(0.10 * a, 0.05 * a * drift, 0.03 * a * soft);
      head(-0.8 * tilt * a * localZ, 0, 0.05 * a * soft);
      tails.forEach((t, i) => add(t, a * (0.35 + 0.12 * sin(phi - i * 0.8)), 0.10 * a * sin(phi * 0.7 - i * 0.6), 0));
      feelers.forEach((f, i) => add(f, a * (0.16 + 0.12 * sin(phi * 1.6 - i * 0.37)), 0, 0.08 * a * sin(phi * 1.3 + i)));
      T.y = (rig.lift ?? 0.3) * a + 0.05 * a * drift; T.rx = tilt * a * localZ; T.rz += -0.30 * a * localX;
      break;
    }
    case 'fly': {
      const flap = sin(phi), late = sin(phi - 0.8), tip = sin(phi - 1.4);
      if (quad) {
        wings.forEach((w, i) => { const v = i > 1 ? 0.42 * late : 0.12 + 0.62 * flap; add(w, 0, 0, (i % 2 ? -v : v) * a); });
        for (const S of ['L', 'R']) { add(b(`arm${S}`), 0.38 * a); add(b(`fore${S}`), 0.95 * a); add(b(`thigh${S}`), 0.42 * a); add(b(`shin${S}`), 0.75 * a); add(b(`foot${S}`), 0.5 * a); }
        addSpine(-0.04 * a * flap, 0, 0); head(-0.06 * a + 0.05 * a * late);
        tails.forEach((t, i) => add(t, a * 0.10 * sin(phi - 1 - i * 0.7), 0.10 * a * sin(phi * 0.5 - i * 0.6), 0));
        T.rx = 0.10 * a * localZ;
      } else {
        // o braço é a asa: parte da pose de repouso até ficar aberta, e bate
        const open = rig.wingRest || 0, v = open + 0.10 + 0.72 * flap;
        add(b('armL'), 0, 0.10 * a * cos(phi), v * a); add(b('armR'), 0, -0.10 * a * cos(phi), -v * a);
        add(b('foreL'), 0, 0, 0.42 * a * late); add(b('foreR'), 0, 0, -0.42 * a * late);
        add(b('handL'), 0, 0, 0.36 * a * tip); add(b('handR'), 0, 0, -0.36 * a * tip);
        for (const S of ['L', 'R']) { add(b(`thigh${S}`), 0.20 * a); add(b(`shin${S}`), 0.45 * a); add(b(`foot${S}`), 0.6 * a); }
        head(-0.72 * a * up(localZ) + 0.06 * a * late);
        if (P.neck >= 0) add(P.neck, -0.12 * a * up(localZ));
        tails.forEach((t) => add(t, 0.08 * a * late, 0, 0));
        T.rx = 0.86 * a * up(localZ);
      }
      T.y = (rig.lift ?? 0.6) * a - 0.10 * a * sin(phi - 0.3); T.rz += -0.34 * a * localX;
      break;
    }
  }
}
