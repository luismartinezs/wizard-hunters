// Simple seeded RNG (mulberry32) used for reproducible per-run random choices.
export const makeRng = (seed: number) => {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export const pick = <T>(rng: () => number, arr: T[]): T =>
  arr[Math.floor(rng() * arr.length)];

export const pickN = <T>(rng: () => number, arr: T[], n: number): T[] => {
  const copy = arr.slice();
  const out: T[] = [];
  const take = Math.min(n, copy.length);
  for (let i = 0; i < take; i++) {
    const idx = Math.floor(rng() * copy.length);
    out.push(copy.splice(idx, 1)[0]);
  }
  return out;
};

export const chance = (rng: () => number, p: number) => rng() < p;

export const range = (rng: () => number, min: number, max: number) =>
  min + rng() * (max - min);
