/**
 * Apply the baked LazyRig expression sampled by THREE.AnimationMixer.
 * Call after mixer.update(dt), passing the LazyMouth instance for Vy.
 * A clip with no active expression track leaves the current atlas cell alone.
 */
export function applyLazyRigExpression(mouth) {
  const decal = mouth.decal;
  const weights = decal?.morphTargetInfluences;
  if (!weights) return;
  let cell = -1;
  let weight = 0;
  for (const [name, index] of Object.entries(decal.morphTargetDictionary ?? {})) {
    if (!name.startsWith('LazyExpression_') || weights[index] <= weight) continue;
    cell = Number(name.slice('LazyExpression_'.length));
    weight = weights[index];
  }
  if (cell >= 0 && mouth.current !== cell) mouth.setExpression(cell);
}
