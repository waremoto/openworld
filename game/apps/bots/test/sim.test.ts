import { describe, expect, it } from 'vitest';
import { BANDS, TOLERANCE, withinTolerance } from '../src/config.ts';
import { formatReport, runSimulation } from '../src/sim.ts';

describe('bot configuration', () => {
  it('has Elo bands in increasing order with increasing targets, including 1500', () => {
    const elos = BANDS.map((b) => b.elo);
    expect(elos).toContain(1500);
    expect([...elos].sort((a, b) => a - b)).toEqual(elos);
    expect(BANDS.map((b) => b.targetMeanScore)).toEqual([...BANDS.map((b) => b.targetMeanScore)].sort((a, b) => a - b));
    expect(TOLERANCE).toBe(0.1);
  });

  it('withinTolerance is symmetric around the target', () => {
    expect(withinTolerance(3000, 3000)).toBe(true);
    expect(withinTolerance(3299, 3000)).toBe(true);
    expect(withinTolerance(3301, 3000)).toBe(false);
    expect(withinTolerance(2699, 3000)).toBe(false);
  });
});

describe('simulation over the real WebSocket protocol', () => {
  it('plays matches, scores higher Elo higher, lands the 1500 band inside the target, and is deterministic', async () => {
    const a = await runSimulation({ matches: 450, concurrency: 30, seed: 'unit' });
    expect(a.bands.map((b) => b.elo)).toEqual(BANDS.map((b) => b.elo));
    expect(a.bands.reduce((n, b) => n + b.matches, 0)).toBe(450);
    for (const b of a.bands) {
      expect(b.meanRoundScore).toBeGreaterThanOrEqual(0);
      expect(b.meanRoundScore).toBeLessThanOrEqual(5000);
    }
    const scores = a.bands.map((b) => b.meanRoundScore);
    expect(scores, 'higher Elo scores higher').toEqual([...scores].sort((x, y) => x - y));
    expect(new Set(scores).size).toBe(scores.length);
    const mid = a.bands.find((b) => b.elo === 1500)!;
    const target = BANDS.find((b) => b.elo === 1500)!.targetMeanScore;
    expect(withinTolerance(mid.meanRoundScore, target), `Elo 1500 mean ${mid.meanRoundScore} vs target ${target}`).toBe(true);
    expect(formatReport(a)).toContain('1500');

    const again = await runSimulation({ matches: 450, concurrency: 30, seed: 'unit' });
    expect(again.bands.map((b) => b.meanRoundScore)).toEqual(scores);
  }, 120_000);
});
