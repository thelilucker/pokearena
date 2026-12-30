// Vida do Pokémon parado na tela de seleção. Animação de pose, como num desenho:
// respiração lenta o tempo todo e, de vez em quando, um gesto que entra macio,
// segura e volta. Nada quica, treme ou estica.
// Soma rotações aos ossos (add) e deslocamento ao corpo (out), como boneAnim.js.
const sin = Math.sin;
// curva de quinto grau: começa e termina sem velocidade nem tranco
const ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
// entra entre a e b, segura, e sai entre c e d
const hold = (t, a, b, c, d) => ease((t - a) / (b - a)) * (1 - ease((t - c) / (d - c)));

// Cada gesto recebe o tempo t desde o início (s) e dura `len`. Partes mais leves
// começam um pouco depois (o segundo tempo de cada linha).
const GESTURES = {
  // inclina a cabeça, curioso
  tilt: { len: 3.4, run(t, k) {
    const a = hold(t, 0, 0.7, 2.2, 3.1) * k.side, b = hold(t, 0.12, 0.85, 2.3, 3.3) * k.side;
    k.head(-0.04 * Math.abs(a), 0.08 * a, 0.20 * a);
    k.spine(0.02 * Math.abs(a), 0, 0.03 * a);
    k.ears(() => [0, 0, 0.05 * b]);
    k.tails(() => [0, 0.05 * b, 0]);
  } },
  // olha para um lado, demora-se, e olha para o outro
  look: { len: 5.2, run(t, k) {
    const v = (hold(t, 0, 0.8, 1.7, 2.7) - hold(t, 2.0, 3.0, 4.0, 5.1)) * k.side, w = (hold(t, 0.15, 0.95, 1.85, 2.85) - hold(t, 2.15, 3.15, 4.1, 5.2)) * k.side;
    k.head(-0.02, 0.42 * v, 0);
    k.spine(0, 0.09 * w, 0);
    k.tails(() => [0, -0.04 * w, 0]);
  } },
  // enche o peito e olha para cima
  proud: { len: 3.6, run(t, k) {
    const a = hold(t, 0, 0.9, 2.2, 3.4), b = hold(t, 0.15, 1.05, 2.3, 3.6);
    k.spine(-0.09 * a, 0, 0); k.head(-0.10 * b, 0, 0); k.arms(0.10 * b, 0.08 * b, -0.08 * b);
    k.wings(0.10 * b); k.tails(() => [0.05 * b, 0, 0]);
  } },
  // cumprimento dos pequenos: ergue o rosto e abre os braços
  hello: { len: 2.3, run(t, k) {
    const a = hold(t, 0, 0.45, 1.3, 2.1), b = hold(t, 0.08, 0.55, 1.4, 2.3);
    k.spine(-0.07 * a, 0, 0); k.head(-0.11 * a, 0, 0.07 * b * k.side);
    k.arms(-0.45 * b, 0.30 * b, -0.30 * b); k.jaw(0.22 * a);
    k.ears(() => [-0.06 * b, 0, 0]); k.tails(() => [0.06 * b, 0, 0]);
  } },
  // cumprimento dos grandes: recolhe, abre o peito e solta a voz
  roar: { len: 2.9, run(t, k) {
    const wind = hold(t, 0, 0.45, 0.45, 0.95), cry = hold(t, 0.45, 0.95, 1.8, 2.8);
    k.spine(0.12 * wind - 0.15 * cry, 0, 0); k.head(0.14 * wind - 0.22 * cry, 0, 0);
    k.arms(0.12 * wind - 0.35 * cry, 0.05 * wind + 0.38 * cry, -0.25 * wind - 0.30 * cry);
    k.jaw(0.36 * cry); k.wings(-0.10 * wind + 0.25 * cry); k.tails(() => [0.05 * wind - 0.06 * cry, 0, 0]);
    k.out.y -= 0.02 * wind;
  } },
};
// Postura de descanso de quem, na pose do modelo, atravessa o chão: asas do Noctowl,
// garras do Heracross e ponta da cauda do Aggron. arms = [frente, abre, antebraço]
const CLEAR = {
  noctowl: { arms: [0.12, 0.54, 0] },
  heracross: { arms: [-0.12, 0.10, -0.25] },
  aggron: { tail: 0.09 },
};
const CYCLE = ['look', 'tilt', 'proud', 'look'];

export function restLife(rig, actor, { add, addSpine, out }, quad) {
  const P = rig.parts, time = actor.battle.time, seed = rig.phase || 0, t = time + seed;
  const get = (n) => P[n] ?? -1;
  const pair = (n, x, z) => { add(get(`${n}L`), x, 0, z); add(get(`${n}R`), x, 0, -z); };
  const necks = Array.isArray(P.neck) ? P.neck : P.neck >= 0 ? [P.neck] : [];
  const k = {
    out, side: 1,
    // o pescoço divide o giro da cabeça, quando existe
    head: (x, y, z) => { const w = necks.length ? 0.6 : 1; add(get('head'), x * w, y * w, z * w); for (const n of necks) add(n, x * 0.4 / necks.length, y * 0.4 / necks.length, z * 0.4 / necks.length); if (get('head') < 0) { out.rx += x * 0.35; out.ry += y * 0.35; out.rz += z * 0.35; } },
    // quadrúpede: o tronco torce pouco, senão o peito descola das patas
    spine: (x, y, z) => { const q = quad ? 0.35 : 1; if (P.spine?.length) addSpine(x * q, y * q, z * q); else { out.rx += x * 0.4 * q; out.ry += y * 0.4 * q; out.rz += z * 0.4 * q; } },
    arms: (x, z, fore) => { if (!quad) { pair('arm', x, z); pair('fore', fore, 0); } },
    ears: (f) => (P.ears || []).forEach((b, i) => add(b, ...f(b, i))),
    tails: (f) => (P.tails || []).forEach((b, i) => add(b, ...f(b, i))),
    jaw: (x) => add(get('jaw'), x),
    wings: (z) => (P.wings || []).forEach((b, i) => add(b, 0, 0, (i % 2 ? -z : z) * (i > 1 ? 0.6 : 1))),
  };

  const clear = CLEAR[rig.id];
  if (clear?.arms) k.arms(...clear.arms);
  if (clear?.tail) k.tails(() => [clear.tail, 0, 0]);

  // respiração: peito primeiro, ombros e cabeça logo atrás
  const br = sin(t * 1.5), late = sin(t * 1.5 - 0.6), w = sin(t * 0.45);
  k.spine(-0.022 * br, 0, 0.008 * w);
  k.arms(0.02 * late, 0.028 * late, -0.03 * late);
  k.head(0.016 * late, 0.04 * sin(t * 0.31), -0.008 * w);
  k.wings(0.03 * sin(t * 1.0));
  out.x += 0.010 * w; out.y += 0.004 * br;
  if (rig.hover) out.y += 0.035 * sin(t * 1.1);

  const since = time - (actor.greetAt ?? -99), hello = GESTURES[rig.big ? 'roar' : 'hello'];
  k.side = Math.floor(t / 26 + seed * 7) % 2 ? -1 : 1;
  if (since >= 0 && since < hello.len) { hello.run(since, k); return; }
  const slot = 7.5, n = Math.floor(t / slot), g = GESTURES[CYCLE[n % CYCLE.length]], u = t - n * slot - 1.8;
  // logo depois do cumprimento não emenda outro gesto
  if (u > 0 && u < g.len && since - u > hello.len + 0.8) g.run(u, k);
}
