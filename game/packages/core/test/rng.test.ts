import { describe, expect, it } from 'vitest';
import { createRng, hashString } from '../src/rng.ts';

describe('rng', () => {
  it('same seed gives the same sequence, different seeds differ', () => {
    const a = createRng('seed-1');
    const b = createRng('seed-1');
    const c = createRng('seed-2');
    const seqA = Array.from({ length: 8 }, () => a.next());
    expect(Array.from({ length: 8 }, () => b.next())).toEqual(seqA);
    expect(Array.from({ length: 8 }, () => c.next())).not.toEqual(seqA);
  });

  it('next() stays in [0, 1) and normal() is finite', () => {
    const r = createRng(42);
    for (let i = 0; i < 1000; i++) {
      const x = r.next();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
      expect(Number.isFinite(r.normal())).toBe(true);
    }
  });

  it('hashString is stable', () => {
    expect(hashString('openworld')).toBe(hashString('openworld'));
    expect(hashString('a')).not.toBe(hashString('b'));
  });
});
