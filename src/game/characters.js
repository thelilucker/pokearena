import { createProceduralModel, disposeModel, poseModelIdle } from './models.js';
import { createGLBModel, isGLBReady, preloadGLBModels, getGLBStatus } from './glbModels.js';

// Fachada única para os modelos dos lutadores: usa o GLB real quando disponível
// e cai no modelo procedural (models.js) caso contrário.
export function createCharacterModel(charId) {
  if (isGLBReady(charId)) {
    const model = createGLBModel(charId);
    if (model) return model;
  }
  return createProceduralModel(charId);
}

export { disposeModel, poseModelIdle, preloadGLBModels as preloadCharacterModels, isGLBReady, getGLBStatus };
