import { describe, expect, it } from 'vitest';
import { withinTolerance } from '../src/config.ts';
import { ORBIT_BANDS, bandsFor, formatReport, reportPasses, runSimulation } from '../src/sim.ts';

describe('Orbit Drop bots', () => {
  it('has its own bands, in increasing order, with the 1500 band', () => {
    expect(bandsFor('orbit')).toBe(ORBIT_BANDS);
    expect(bandsFor('classic')).not.toBe(ORBIT_BANDS);
    const targets = ORBIT_BANDS.map((b) => b.targetMeanScore);
    expect(ORBIT_BANDS.map((b) => b.elo)).toContain(1500);
    expect(targets).toEqual([...targets].sort((a, b) => a - b));
    expect(new Set(targets).size).toBe(targets.length);
  });

  it('2,000 simulated Orbit Drop matches finish without error, and stronger bots score higher on average', async () => {
    const report = await runSimulation({ matches: 2000, concurrency: 50, seed: 'orbit-sim', minigame: 'orbit' });
    expect(report.minigame).toBe('orbit');
    expect(report.bands.reduce((n, b) => n + b.matches, 0)).toBe(2000);
    const scores = report.bands.map((b) => b.meanRoundScore);
    for (const s of scores) {
      expect(Number.isFinite(s)).toBe(true);
      expect(s).toBeGreaterThan(0);
      expect(s).toBeLessThanOrEqual(5000);
    }
    expect(scores, 'higher Elo scores higher').toEqual([...scores].sort((a, b) => a - b));
    expect(new Set(scores).size).toBe(scores.length);
    const mid = report.bands.find((b) => b.elo === 1500)!;
    expect(withinTolerance(mid.meanRoundScore, ORBIT_BANDS.find((b) => b.elo === 1500)!.targetMeanScore), `Elo 1500 mean ${mid.meanRoundScore}`).toBe(true);
    expect(reportPasses(report)).toBe(true);
    expect(formatReport(report)).toContain('orbit');
  }, 300_000);
});
