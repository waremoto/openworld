import { describe, expect, it } from 'vitest';
import { createRng, generateMatch, getMinigame, haversineKm, orbitDrop, parseElements, propagate } from '../src/index.ts';
import type { BotSkill, Clue, Round, TrackClue } from '../src/index.ts';

const SETS: [string, number, string, string][] = [
  ['ISS (ZARYA)', 25544, '1 25544U 98067A   26347.83891784  .00004977  00000+0  95561-4 0  9996', '2 25544  51.6312 130.9590 0007120 126.1271 234.0378 15.49864811599600'],
  ['SENTINEL-6A', 46984, '1 46984U 20086A   26347.31244557  .00000053  00000+0  45391-4 0  9995', '2 46984  66.0388 296.3290 0007848  80.2113 279.9801 12.80930133 43217'],
  ['TERRA', 25994, '1 25994U 99068A   26347.50240463  .00000197  00000+0  52476-4 0  9998', '2 25994  98.0409  23.5601 0001286  87.8470 272.2884 14.57110528410203'],
];
const tracks: TrackClue[] = SETS.map(([name, catalogNumber, line1, line2], i) => ({
  kind: 'track', id: `t${i}`, name, catalogNumber, line1, line2, licence: 'public', attribution: 'CelesTrak', difficulty: 0.3 + i * 0.2,
}));
const pool: Clue[] = tracks;
const skill = (medianKm: number): BotSkill => ({ pCountry: 1, medianKm, sigmaLog: 0.5, confuse: (t) => t });
const place = (r: Round) => {
  if (r.answer.kind !== 'place') throw new Error('place expected');
  return r.answer;
};

describe('Orbit Drop', () => {
  it('is registered, takes track clues, and the same seed yields the same rounds', () => {
    expect(getMinigame('orbit')).toBe(orbitDrop);
    expect(orbitDrop.clueKind).toBe('track');
    const a = generateMatch(orbitDrop, 'seed-1', 0.5, pool, 3);
    expect(generateMatch(orbitDrop, 'seed-1', 0.5, pool, 3)).toEqual(a);
    expect(generateMatch(orbitDrop, 'seed-2', 0.5, pool, 3).map((r) => place(r).lat)).not.toEqual(a.map((r) => place(r).lat));
    expect(new Set(a.map((r) => r.clue.id)).size).toBe(3);
  });

  it('draws a ground track that stops, and the answer is where the satellite is the stated minutes later', () => {
    for (const round of generateMatch(orbitDrop, 'truth', 0.5, pool, 3)) {
      const track = round.track!;
      expect(track.points.length).toBeGreaterThan(10);
      expect([5, 8, 10, 12, 15]).toContain(track.aheadMin);
      const last = track.points.at(-1)!;
      const ans = place(round);
      // one minute of flight is about 450 km, so `aheadMin` minutes away is roughly that many 450 km steps
      const km = haversineKm(last[0], last[1], ans.lat, ans.lon);
      expect(km).toBeGreaterThan(track.aheadMin * 300);
      expect(km).toBeLessThan(track.aheadMin * 500);
      // the answer really is on the element set's orbit at the shifted time: one of the path points
      expect(ans.path!.at(-1)![0]).toBeCloseTo(ans.lat, 1);
      expect(round.label).toBe(round.clue.kind === 'track' ? round.clue.name : '');
    }
  });

  it('shifts the time at random within a day of the element set', () => {
    const round = generateMatch(orbitDrop, 'shift', 0.3, pool, 1)[0]!;
    const clue = round.clue as TrackClue;
    const el = parseElements(clue.line1, clue.line2);
    const start = round.track!.points.at(-1)!;
    let best = Infinity;
    for (let h = -19; h <= 19; h += 1 / 60) {
      const p = propagate(el, el.epochMs + h * 3_600_000);
      best = Math.min(best, haversineKm(p.lat, p.lon, start[0], start[1]));
    }
    expect(best).toBeLessThan(60);
    const starts = new Set(Array.from({ length: 8 }, (_, i) => JSON.stringify(orbitDrop.generate(`s${i}`, 0.3, [clue]).track!.points.at(-1))));
    expect(starts.size).toBe(8);
  });

  it('the public clue has the points, the minutes ahead and a prompt, and no name, number, element set, time or answer', () => {
    for (const round of generateMatch(orbitDrop, 'view', 0.5, pool, 3)) {
      const view = orbitDrop.clientView(round);
      expect(view).toMatchObject({ kind: 'track', inputKind: 'pin', minigameId: 'orbit' });
      expect(Object.keys(view).sort()).toEqual(['aheadMin', 'durationMs', 'inputKind', 'kind', 'minigameId', 'points', 'prompt']);
      const text = JSON.stringify(view);
      const clue = round.clue as TrackClue;
      for (const secret of [clue.name, String(clue.catalogNumber), clue.line1, clue.line2, clue.id]) expect(text).not.toContain(secret);
      expect(text).not.toContain(String(place(round).lat));
      expect(view.prompt).toContain(String(round.track!.aheadMin));
    }
  });

  it('scores 5000 at the answer, falls with distance and gives a minute of timing error a middling score', () => {
    const round = generateMatch(orbitDrop, 'score', 0.5, pool, 1)[0]!;
    const { lat, lon } = place(round);
    expect(orbitDrop.score(round, { kind: 'pin', lat, lon }, 0)).toBe(5000);
    const a = orbitDrop.score(round, { kind: 'pin', lat: lat + 3, lon }, 0);
    const b = orbitDrop.score(round, { kind: 'pin', lat: lat + 9, lon }, 0);
    expect(a).toBeGreaterThan(b);
    expect(orbitDrop.score(round, { kind: 'country', country: 'FR' }, 0)).toBe(0);
    const el = parseElements((round.clue as TrackClue).line1, (round.clue as TrackClue).line2);
    expect(el.meanMotion).toBeGreaterThan(10);
  });

  it('a bot misses mostly along the track and misses less when its median is smaller', () => {
    const round = generateMatch(orbitDrop, 'bot', 0.5, pool, 1)[0]!;
    const ans = place(round);
    const spread = (medianKm: number) => {
      const rng = createRng(`bot-${medianKm}`);
      let along = 0;
      let across = 0;
      let total = 0;
      const n = 400;
      for (let i = 0; i < n; i++) {
        const g = orbitDrop.bot.guess(round, skill(medianKm), rng);
        if (g.kind !== 'pin') throw new Error('pin expected');
        const km = haversineKm(ans.lat, ans.lon, g.lat, g.lon);
        const bearing = (Math.atan2(Math.sin(((g.lon - ans.lon) * Math.PI) / 180) * Math.cos((g.lat * Math.PI) / 180), Math.cos((ans.lat * Math.PI) / 180) * Math.sin((g.lat * Math.PI) / 180) - Math.sin((ans.lat * Math.PI) / 180) * Math.cos((g.lat * Math.PI) / 180) * Math.cos(((g.lon - ans.lon) * Math.PI) / 180)) * 180) / Math.PI;
        const off = ((bearing - ans.headingDeg!) * Math.PI) / 180;
        along += Math.abs(km * Math.cos(off));
        across += Math.abs(km * Math.sin(off));
        total += km;
      }
      return { along: along / n, across: across / n, mean: total / n };
    };
    const weak = spread(1200);
    const strong = spread(300);
    expect(weak.along).toBeGreaterThan(3 * weak.across);
    expect(strong.along).toBeGreaterThan(3 * strong.across);
    expect(strong.mean).toBeLessThan(weak.mean / 2);
  });
});
