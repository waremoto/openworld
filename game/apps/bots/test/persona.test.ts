import { describe, expect, it } from 'vitest';
import { classic, createRng, haversineKm } from '@openworld/core';
import type { Round } from '@openworld/core';
import { createConfusion, confusionWeights } from '../src/confusion.ts';
import { isTilted, makePersona, skillFor } from '../src/persona.ts';
import type { Persona } from '../src/persona.ts';
import { thinkTimeMs } from '../src/behaviour.ts';

const persona = (over: Partial<Persona> = {}): Persona => ({
  name: 'Test Bot',
  elo: 1500,
  homeRegion: 'Western Europe',
  style: 'slow-careful',
  tilt: 0.3,
  ...over,
});
const confuse = createConfusion('test');
const ctx = (over = {}) => ({ clueDifficulty: 0.5, clueCountry: 'JP', recentScores: [] as number[], ...over });

describe('skill from persona', () => {
  it('a higher Elo knows the country more often and misses by less', () => {
    const lo = skillFor(persona({ elo: 1000 }), ctx(), confuse);
    const mid = skillFor(persona({ elo: 1500 }), ctx(), confuse);
    const hi = skillFor(persona({ elo: 2000 }), ctx(), confuse);
    expect(lo.pCountry).toBeLessThan(mid.pCountry);
    expect(mid.pCountry).toBeLessThan(hi.pCountry);
    expect(lo.medianKm).toBeGreaterThan(mid.medianKm);
    expect(mid.medianKm).toBeGreaterThan(hi.medianKm);
  });

  it('a harder clue lowers the chance of the right country', () => {
    const easy = skillFor(persona(), ctx({ clueDifficulty: 0.2 }), confuse);
    const hard = skillFor(persona(), ctx({ clueDifficulty: 0.8 }), confuse);
    expect(hard.pCountry).toBeLessThan(easy.pCountry);
  });

  it('a bot is better near home', () => {
    const home = skillFor(persona(), ctx({ clueCountry: 'FR' }), confuse);
    const away = skillFor(persona(), ctx({ clueCountry: 'JP' }), confuse);
    expect(home.pCountry).toBeGreaterThan(away.pCountry);
  });

  it('tilt: two bad rounds in a row make the bot play worse, one does not', () => {
    const base = skillFor(persona(), ctx(), confuse);
    const tilted = skillFor(persona(), ctx({ recentScores: [4000, 200, 300] }), confuse);
    const once = skillFor(persona(), ctx({ recentScores: [4000, 200] }), confuse);
    expect(isTilted([4000, 200, 300])).toBe(true);
    expect(isTilted([4000, 200])).toBe(false);
    expect(tilted.pCountry).toBeLessThan(base.pCountry);
    expect(once.pCountry).toBe(base.pCountry);
  });

  it('makePersona is seeded and carries the requested Elo', () => {
    expect(makePersona(1500, 'seed-1')).toEqual(makePersona(1500, 'seed-1'));
    expect(makePersona(1500, 'seed-1').elo).toBe(1500);
    expect(makePersona(1500, 'seed-1').name).not.toBe(makePersona(1500, 'seed-2').name);
  });
});

describe('country confusion matrix', () => {
  it('is deterministic for a seed and never returns the truth', () => {
    const a = createConfusion('m1');
    const b = createConfusion('m1');
    const ra = createRng(5);
    const rb = createRng(5);
    for (const truth of ['PT', 'RU', 'JP', 'BR']) {
      for (let i = 0; i < 20; i++) {
        const x = a(truth, ra);
        expect(x).toBe(b(truth, rb));
        expect(x).not.toBe(truth);
      }
    }
  });

  it('confuses Portugal with Spain and Russia with Ukraine far more than by chance', () => {
    const c = createConfusion('m2');
    const r = createRng(9);
    const share = (truth: string, other: string) => Array.from({ length: 2000 }, () => c(truth, r)).filter((x) => x === other).length / 2000;
    expect(share('PT', 'ES')).toBeGreaterThan(0.3);
    expect(share('RU', 'UA')).toBeGreaterThan(0.2);
    expect(share('JP', 'ES')).toBeLessThan(0.02);
  });

  it('weights are positive for every other country and differ by seed', () => {
    const w1 = confusionWeights('s1', 'PT');
    const w2 = confusionWeights('s2', 'PT');
    expect(w1.every(([code, w]) => code !== 'PT' && w > 0)).toBe(true);
    expect(w1).not.toEqual(w2);
  });
});

describe('log-normal distance error (through the core Classic bot policy)', () => {
  it('has the configured median and a heavy tail', () => {
    const round: Round = {
      minigameId: 'classic',
      seed: 's',
      mediaKey: 'k'.repeat(32),
      clue: { kind: 'image', id: 'x', lat: 48.8, lon: 2.3, country: 'FR', image: 'x.jpg', licence: 'l', attribution: 'a' },
      answer: { kind: 'place', lat: 48.8, lon: 2.3, country: 'FR' },
      credit: { licence: 'l', attribution: 'a' },
    };
    const skill = { pCountry: 1, medianKm: 400, sigmaLog: 0.9, confuse };
    const rng = createRng(77);
    const d = Array.from({ length: 4000 }, () => {
      const g = classic.bot.guess(round, skill, rng);
      if (g.kind !== 'pin') throw new Error('expected a pin');
      return haversineKm(48.8, 2.3, g.lat, g.lon);
    }).sort((a, b) => a - b);
    const median = d[2000]!;
    expect(median).toBeGreaterThan(340);
    expect(median).toBeLessThan(470);
    expect(d[3960]!).toBeGreaterThan(4 * median);
    expect(d[40]!).toBeLessThan(median / 3);
  });
});

describe('behaviour', () => {
  it('thinking time is positive and log-normal, longer for the careful style', () => {
    const rng = createRng(3);
    const med = (style: Persona['style']) => {
      const t = Array.from({ length: 2001 }, () => thinkTimeMs(persona({ style }), rng)).sort((a, b) => a - b);
      expect(t[0]!).toBeGreaterThan(0);
      return t[1000]!;
    };
    expect(med('slow-careful')).toBeGreaterThan(med('fast-reckless') * 1.5);
  });
});
