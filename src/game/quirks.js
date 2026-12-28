// Partes que só um Pokémon tem: bochechas de veneno, élitros, asas de inseto.
// Cada função soma rotações com add(osso, x, y, z) e pode definir escalas em scale(osso, k).
const sin = Math.sin;
const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

const ease = (m, key, to, rate, dt) => { m[key] = (m[key] ?? to) + (to - (m[key] ?? to)) * (1 - Math.exp(-rate * dt)); return m[key]; };

const QUIRKS = {
  // bolsas de veneno: murchas em repouso; incham de vez em quando, na guarda e nos golpes
  croagunk: { bones: ['LCheek', 'RCheek'], run(k) {
    const { m, t, actor: a, dt } = k;
    const busy = a.channel || a.action?.type === 'cast';
    const cycle = t % 5.4, puff = smooth(cycle / 0.9) * (1 - smooth((cycle - 1.9) / 1.1));
    const want = busy ? 1 : a.guardActive ? 0.85 : a.hitStun > 0 ? 0.1 : a.greetAt !== undefined && k.time - a.greetAt < 1.2 ? 1 : 0.8 * puff;
    const v = ease(m, 'puff', want, busy ? 9 : 5, dt);
    k.scale(0, 0.46 + 0.56 * v); k.scale(1, 0.46 + 0.56 * v);
  } },
  // élitros fechados; no ar, na corrida e na investida eles abrem e as asas vibram
  heracross: { bones: ['LFeelerB', 'RFeelerB', 'LFeelerC', 'RFeelerC'], run(k) {
    const { m, t, actor: a, dt } = k;
    const want = a.dead ? 0 : !a.grounded || a.dash ? 1 : 0;
    const v = ease(m, 'open', want, want ? 15 : 9, dt), buzz = v * 0.34 * sin(t * 95);
    k.add(0, 0.25 * v, 0.10 * v, 0.80 * v); k.add(1, 0.25 * v, -0.10 * v, -0.80 * v);
    k.add(2, 0, 0.35 * v, 0.40 * v + buzz); k.add(3, 0, -0.35 * v, -0.40 * v - buzz);
    k.scale(2, 0.02 + 0.98 * smooth(v * 1.3 - 0.2)); k.scale(3, 0.02 + 0.98 * smooth(v * 1.3 - 0.2));
  } },
  // asas curtas que tremem em rajadas e não param quando ele desliza
  scizor: { bones: ['LFeelerA_16', 'RFeelerA_19', 'LFeelerB_17', 'RFeelerB_20'], run(k) {
    const { m, t, actor: a, dt } = k;
    const fast = !a.grounded || a.dash || (a.moveVel?.lengthSq?.() || 0) > 0.4;
    const v = ease(m, 'buzz', fast ? 1 : 0, 12, dt), w = 0.30 * v * sin(t * 88);
    k.add(0, 0, w, 0.10 * v); k.add(1, 0, -w, -0.10 * v); k.add(2, 0, w * 0.8, 0.06 * v); k.add(3, 0, -w * 0.8, -0.06 * v);
  } },
};

export function setupQuirk(rig, id) {
  const def = QUIRKS[id];
  if (!def) return;
  const bones = def.bones.map((n) => rig.list.findIndex((e) => e.bone.name === n));
  if (bones.some((i) => i < 0)) return;
  rig.quirk = { def, bones, memory: {} };
  for (const i of bones) rig.springSet.delete(i);
  rig.springCfg = rig.springCfg.filter((c) => rig.springSet.has(c.i));
}

export function runQuirk(rig, actor, dt, add) {
  const q = rig.quirk;
  if (!q) return;
  const time = actor.battle?.time || 0;
  q.def.run({
    actor, dt, time, m: q.memory, t: time + (rig.phase || 0),
    add: (i, x, y, z) => add(q.bones[i], x, y, z),
    scale: (i, v) => rig.list[q.bones[i]].bone.scale.setScalar(v),
  });
}
