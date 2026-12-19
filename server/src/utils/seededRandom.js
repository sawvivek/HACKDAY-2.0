/**
 * Deterministic seeded PRNG (FNV-1a hash + Mulberry32).
 * Guarantees identical synthetic datasets for a given seed and config.
 */
function hashSeed(seed) {
  const str = String(seed ?? 'netragraph-2026');
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0 || 1;
}

export function createSeededRng(seed) {
  let state = hashSeed(seed);

  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function int(min, max) {
    const low = Math.ceil(min);
    const high = Math.floor(max);
    return Math.floor(next() * (high - low + 1)) + low;
  }

  function float(min, max) {
    return next() * (max - min) + min;
  }

  function amount(min, max) {
    return Math.round(float(min, max) * 100) / 100;
  }

  function pick(list) {
    if (!list || list.length === 0) {
      throw new Error('Cannot pick from an empty array.');
    }
    return list[Math.floor(next() * list.length)];
  }

  function shuffle(list) {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(next() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function sample(list, count) {
    const shuffled = shuffle(list);
    return shuffled.slice(0, Math.min(count, shuffled.length));
  }

  function normal(mean, stdDev) {
    const u1 = Math.max(next(), 1e-9);
    const u2 = next();
    const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
    return mean + z * stdDev;
  }

  return {
    next,
    int,
    float,
    amount,
    pick,
    shuffle,
    sample,
    normal,
  };
}
