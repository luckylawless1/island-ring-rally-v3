// random.js — small deterministic RNG so every pilot flies the same world.
// A mulberry-style generator: fast, seedable, and good enough for scattering
// palms, clouds and gusts. Nothing here touches Math.random, so a given seed
// always builds the identical archipelago.

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rngRange(rng, lo, hi) {
  return lo + rng() * (hi - lo);
}

export function rngPick(rng, list) {
  return list[Math.floor(rng() * list.length) % list.length];
}

// A cheap value-noise gust field: smooth wobble from summed sines, seeded.
export function gustAt(seed, t, x, z) {
  const s = seed * 0.0137;
  return (
    Math.sin(t * 0.43 + s + x * 0.0011) * 0.55 +
    Math.sin(t * 0.91 + s * 2.7 + z * 0.0017) * 0.3 +
    Math.sin(t * 1.73 + s * 5.1 + (x + z) * 0.0006) * 0.15
  );
}
