// ---------------------------------------------------------------------------
// Arquétipos de corpo e variantes de animação (compartilhado por boneAnim.js,
// quadPoses.js, actor.js e battle.js).
//
// - BODY_TYPES: 'biped' (Pikachu, Charmander, Squirtle e futuros bípedes) ou
//   'quadruped' (Bulbasaur e futuros quadrúpedes). Em MODEL_DEFS o campo
//   rig.body (ou def.body) declara o arquétipo; sem declaração o padrão é
//   'biped'. O corpo fica disponível em rig.body depois de buildBoneRig().
// - Variantes: cada ator guarda sacolas embaralhadas por conjunto ('jump'). A escolha evita repetir a mesma animação em sequência e
//   garante que todas apareçam antes de qualquer repetição.
// -----------------------------------------------------------------------

export const BODY_TYPES = Object.freeze({
  BIPED: 'biped',
  QUADRUPED: 'quadruped',
});

export const SINGLE_JUMP_VARIANTS = Object.freeze([
  'impulso', // subida com a perna esquerda recolhida e braços abrindo
  'felino',  // passada de ar com a perna direita à frente e tronco inclinado
]);

export function normalizeBodyType(value) {
  if (value === true) return BODY_TYPES.QUADRUPED;
  if (value === false || value == null) return null;
  const key = String(value).trim().toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (['quadruped', 'quadrupede', 'quadrupedal', 'quad', '4', 'four'].includes(key)) return BODY_TYPES.QUADRUPED;
  if (['biped', 'bipede', 'bipedal', 'bipedo', '2', 'two'].includes(key)) return BODY_TYPES.BIPED;
  return null;
}

// Resolve o arquétipo a partir de opts.body, def.body ou rig.body/map.body.
export function resolveBodyType(map = {}, explicit) {
  const raw = explicit ?? map.body ?? map.archetype ?? map.bodyType ?? map.quadruped;
  if (raw === false || raw == null || raw === '') {
    return { body: BODY_TYPES.BIPED, source: 'default' };
  }
  const body = normalizeBodyType(raw);
  if (body) return { body, source: 'explicit' };
  return { body: BODY_TYPES.BIPED, source: 'fallback', invalid: raw };
}

function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = list[i];
    list[i] = list[j];
    list[j] = tmp;
  }
  return list;
}

// Sorteia uma variante de um conjunto sem repetir a anterior. O estado fica no
// próprio ator (some junto com ele em cada batalha/showcase).
export function pickVariant(actor, set, variants) {
  if (!variants || !variants.length) return null;
  if (variants.length === 1) return variants[0];
  if (!actor) return variants[Math.floor(Math.random() * variants.length)];
  const bags = actor._variantBags || (actor._variantBags = {});
  let bag = bags[set];
  if (!bag) bag = bags[set] = { queue: [], last: null };
  if (!bag.queue.length) {
    // nova sacola: permutação completa das variantes. Se a primeira a sair
    // (o topo da pilha) for a última da sacola anterior, troca com outra
    // posição para nunca repetir em sequência.
    bag.queue = shuffle(variants.slice());
    const top = bag.queue.length - 1;
    if (top > 0 && bag.queue[top] === bag.last) {
      const j = Math.floor(Math.random() * top);
      const tmp = bag.queue[top];
      bag.queue[top] = bag.queue[j];
      bag.queue[j] = tmp;
    }
  }
  const picked = bag.queue.pop() || variants[0];
  bag.last = picked;
  return picked;
}

export function pickJumpVariant(actor) {
  return pickVariant(actor, 'jump', SINGLE_JUMP_VARIANTS);
}
