import { describe, expect, it } from 'vitest';
import { classic, generateMatch, haversineKm, getMinigame } from '../src/index.ts';
import { testPool } from './pool.ts';
import type { Answer, Round } from '../src/index.ts';

const placeOf = (round: Round): Extract<Answer, { kind: 'place' }> => {
  if (round.answer.kind !== 'place') throw new Error('not a place answer');
  return round.answer;
};

describe('Classic Pin Drop', () => {
  const pool = testPool(30);

  it('the same seed yields the same 5 rounds', () => {
    const a = generateMatch(classic, 'seed-A', 0.5, pool, 5);
    const b = generateMatch(classic, 'seed-A', 0.5, pool, 5);
    expect(a).toHaveLength(5);
    expect(b).toEqual(a);
  });

  it('a different seed gives different rounds, and a match never repeats a clue', () => {
    const a = generateMatch(classic, 'seed-A', 0.5, pool, 5);
    const c = generateMatch(classic, 'seed-B', 0.5, pool, 5);
    expect(c.map((r) => r.clue.id)).not.toEqual(a.map((r) => r.clue.id));
    expect(new Set(a.map((r) => r.clue.id)).size).toBe(5);
  });

  it('a perfect guess scores 5000', () => {
    const [round] = generateMatch(classic, 'perfect', 0.5, pool, 1);
    const { lat, lon } = placeOf(round!);
    expect(classic.score(round!, { kind: 'pin', lat, lon }, 1000)).toBe(5000);
  });

  it('scoring is deterministic, monotonic in distance and stays within 0-5000', () => {
    const [round] = generateMatch(classic, 'range', 0.5, pool, 1);
    const { lat, lon } = placeOf(round!);
    let last = 5001;
    for (const dLat of [0, 0.5, 2, 10, 40, 90]) {
      const guess = { kind: 'pin' as const, lat: Math.max(-90, lat - dLat), lon };
      const s = classic.score(round!, guess, 5000);
      expect(classic.score(round!, guess, 5000)).toBe(s);
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThanOrEqual(5000);
      expect(s).toBeLessThanOrEqual(last);
      last = s;
    }
    const antipode = { kind: 'pin' as const, lat: -lat, lon: lon > 0 ? lon - 180 : lon + 180 };
    expect(classic.score(round!, antipode, 0)).toBeGreaterThanOrEqual(0);
    expect(classic.score(round!, antipode, 0)).toBeLessThan(5);
  });

  it('a guess of the wrong kind scores 0', () => {
    const [round] = generateMatch(classic, 'kind', 0.5, pool, 1);
    expect(classic.score(round!, { kind: 'country', country: 'FR' }, 0)).toBe(0);
  });

  it('the public clue carries only an opaque media key', () => {
    const [round] = generateMatch(classic, 'view', 0.5, pool, 1);
    const view = classic.clientView(round!);
    expect(view.kind).toBe('image');
    expect(view.inputKind).toBe('pin');
    expect(view.kind === 'image' && view.mediaKey).toMatch(/^[0-9a-f]{16,}$/);
    expect(JSON.stringify(view)).not.toContain(round!.clue.id);
  });

  it('keeps its answer, credit and country on the round, apart from the public clue', () => {
    const [round] = generateMatch(classic, 'answer', 0.5, pool, 1);
    expect(round!.answer).toMatchObject({ kind: 'place', country: expect.stringMatching(/^[A-Z]{2}$/) });
    expect(round!.credit).toEqual({ licence: 'CC-BY-SA-4.0', attribution: 'test fixture' });
  });

  it('is registered under its id and haversine matches a known distance', () => {
    expect(getMinigame('classic')).toBe(classic);
    // Paris to London is about 344 km.
    const d = haversineKm(48.8566, 2.3522, 51.5074, -0.1278);
    expect(d).toBeGreaterThan(335);
    expect(d).toBeLessThan(350);
  });
});
