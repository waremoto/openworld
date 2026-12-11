/** Seeded pseudo-random numbers: deterministic, no platform APIs (no Math.random, no crypto). */
export interface Rng {
  /** Uniform float in [0, 1). */
  next(): number;
  /** Standard normal draw (Box-Muller). */
  normal(): number;
  /** Uniform integer in [0, n). */
  int(n: number): number;
}

/** FNV-1a style 32-bit string hash with a final avalanche; stable across engines. */
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** mulberry32 over a 32-bit seed derived from a number or string. */
export function createRng(seed: number | string): Rng {
  let a = (typeof seed === 'number' ? seed >>> 0 : hashString(seed)) || 0x9e3779b9;
  const next = (): number => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    normal() {
      const u = 1 - next();
      const v = next();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    },
    int(n) {
      return Math.floor(next() * n);
    },
  };
}

/** A 32-hex-digit opaque key from several mixed hashes of the parts. */
export function opaqueKey(...parts: string[]): string {
  const joined = parts.join('\u0001');
  let out = '';
  for (let i = 0; i < 4; i++) {
    out += hashString(`${i}:${joined}`).toString(16).padStart(8, '0');
  }
  return out;
}
