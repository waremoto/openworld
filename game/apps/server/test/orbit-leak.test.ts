import { describe, expect, it } from 'vitest';
import { generatePlaylist, haversineKm, orbitDrop, parseElements } from '@openworld/core';
import type { TrackClue } from '@openworld/core';
import { startServer, loadPool } from '../src/index.ts';
import { loadOrbits } from '../src/orbits.ts';
import { TestClient } from './helpers.ts';

const orbits = loadOrbits();
const pool = loadPool();

/** Every number found anywhere in a parsed JSON value. */
function numbers(value: unknown, out: number[] = []): number[] {
  if (typeof value === 'number') out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => numbers(v, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => numbers(v, out));
  return out;
}

/**
 * What a string sent, fetched or named before the reveal must never contain for one Orbit Drop round: the satellite's
 * name, catalogue number or element set, the true time, or the answer. Returns the violations found.
 */
export function findOrbitLeaks(text: string, clue: TrackClue, answer: { lat: number; lon: number }, publicPoints: readonly (readonly [number, number])[] = []): string[] {
  const leaks: string[] = [];
  const lower = text.toLowerCase();
  const scrubbed = lower.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, '<uuid>').replace(/[0-9a-f]{32}/g, '<key>');
  const el = parseElements(clue.line1, clue.line2);
  const designator = clue.line1.slice(9, 17).trim().toLowerCase();
  const needles: [string, string][] = [
    ['name', clue.name.toLowerCase()],
    ['pool id', clue.id.toLowerCase()],
    ['element set line 1', clue.line1.toLowerCase()],
    ['element set line 2', clue.line2.toLowerCase()],
    ['element epoch field', clue.line1.slice(18, 32).trim().toLowerCase()],
    ['international designator', designator],
    ['mean motion', clue.line2.slice(52, 63).trim()],
    ['data file', 'orbits.json'],
  ];
  for (const [what, needle] of needles) if (needle.length > 2 && scrubbed.includes(needle)) leaks.push(`${what}: ${needle}`);
  if (new RegExp(`(?<![\\d.])0*${clue.catalogNumber}(?![\\d])`).test(scrubbed)) leaks.push(`catalogue number ${clue.catalogNumber}`);
  for (const [what, field] of [['field named time', /"(true)?time(stamp)?"/], ['field named epoch', /"epoch/], ['field named tle', /"(tle|line1|line2|catalog)/], ['field named heading', /"heading/], ['ISO date', /\d{4}-\d{2}-\d{2}t\d{2}:/]] as [string, RegExp][]) {
    if (field.test(scrubbed)) leaks.push(what);
  }
  for (const n of numbers(JSON.parse(text.startsWith('{') || text.startsWith('[') ? text : 'null'))) {
    // a time in milliseconds or seconds near the element epoch
    if (Math.abs(n - el.epochMs) < 3 * 86_400_000 || Math.abs(n - el.epochMs / 1000) < 3 * 86_400) leaks.push(`time-like number ${n}`);
  }
  // the answer: not as a coordinate pair, and the track must not already pass through it
  if (text.includes('"answer"')) leaks.push('answer field');
  if (/"path"/.test(text)) leaks.push('path field');
  for (const [lat, lon] of publicPoints) if (haversineKm(lat, lon, answer.lat, answer.lon) < 400) leaks.push(`public point ${lat},${lon} is at the answer`);
  const flat = numbers(JSON.parse(text.startsWith('{') || text.startsWith('[') ? text : 'null'));
  for (let i = 0; i + 1 < flat.length; i++) {
    if (Math.abs(flat[i]! - answer.lat) < 0.005 && Math.abs(flat[i + 1]! - answer.lon) < 0.005) leaks.push('the answer as a coordinate pair');
  }
  return leaks;
}

const sample = orbits.drop[0]!;
const sampleAnswer = (() => {
  const a = generatePlaylist(['orbit'], 'x', 0.5, [sample])[0]!.answer;
  if (a.kind !== 'place') throw new Error('place');
  return a;
})();

describe('findOrbitLeaks catches planted leaks', () => {
  const clean = JSON.stringify({ t: 'round_start', clue: { kind: 'track', points: [[1, 2], [3, 4]], aheadMin: 10, prompt: 'Where will it be in 10 minutes?' } });
  it('passes a clean public clue', () => {
    expect(findOrbitLeaks(clean, sample, sampleAnswer)).toEqual([]);
  });
  it('flags the name, the catalogue number, the element set, the time and the answer', () => {
    const el = parseElements(sample.line1, sample.line2);
    for (const planted of [
      { x: sample.name },
      { x: sample.name.toUpperCase() },
      { n: sample.catalogNumber },
      { x: `NORAD ${sample.catalogNumber}` },
      { x: sample.line1 },
      { x: sample.line2 },
      { t: el.epochMs + 3600_000 },
      { t: Math.round(el.epochMs / 1000) },
      { x: new Date(el.epochMs).toISOString() },
      { epoch: 1 },
      { answer: { lat: 1 } },
      { pair: [sampleAnswer.lat, sampleAnswer.lon] },
      { x: 'orbits.json' },
    ]) {
      expect(findOrbitLeaks(JSON.stringify(planted), sample, sampleAnswer).length, JSON.stringify(planted)).toBeGreaterThan(0);
    }
    expect(findOrbitLeaks(clean, sample, sampleAnswer, [[sampleAnswer.lat, sampleAnswer.lon]]).length).toBeGreaterThan(0);
  });
});

describe('leak test over the whole Orbit Drop pool', () => {
  it('the public clue of every satellite is clean, and its track never reaches the answer', () => {
    expect(orbits.drop.length).toBeGreaterThanOrEqual(30);
    for (const clue of orbits.drop) {
      for (const seed of ['a', 'b', 'c']) {
        const round = generatePlaylist(['orbit'], seed, 0.5, [clue])[0]!;
        const view = orbitDrop.clientView(round);
        const a = round.answer;
        if (a.kind !== 'place' || view.kind !== 'track') throw new Error('shape');
        expect(findOrbitLeaks(JSON.stringify(view), clue, a, view.points), `${clue.name} ${seed}`).toEqual([]);
      }
    }
  });

  it('every frame the server sends before the reveal is clean, no bot hint reaches a human, and no file or route names the data', async () => {
    for (const clue of orbits.drop) {
      const server = await startServer({ pool, orbits: { ...orbits, drop: [clue] }, allowSeed: true });
      try {
        const c = await TestClient.connect(server.wsUrl);
        c.send({ t: 'hello', name: 'Leak Tester' });
        await c.next('welcome');
        c.send({ t: 'start_match', playlist: ['orbit'], seed: 'leak' });
        const start = await c.next('round_start');
        const round = generatePlaylist(['orbit'], 'leak', 0.5, [clue])[0]!;
        const a = round.answer;
        if (a.kind !== 'place' || start.clue.kind !== 'track') throw new Error('shape');
        // everything received so far is "before the reveal"
        for (const frame of c.raw) expect(findOrbitLeaks(frame, clue, a, start.clue.points), `${clue.name}: ${frame}`).toEqual([]);
        expect(c.messages.some((m) => m.t === 'bot_hint')).toBe(false);
        expect(Object.keys(start.clue).sort()).toEqual(['aheadMin', 'durationMs', 'inputKind', 'kind', 'minigameId', 'points', 'prompt']);
        expect(start.clue.points).toEqual(round.track!.points);
        // the home route holds other satellites only, and the data file is not served
        const home = await (await fetch(`${server.url}/api/orbits`)).text();
        expect(findOrbitLeaks(home, clue, a).filter((l) => !l.startsWith('field named'))).toEqual([]);
        expect((await fetch(`${server.url}/data/orbits.json`)).status).toBe(404);
        c.close();
      } finally {
        await server.close();
      }
    }
  }, 120_000);

  it('after the reveal the name and the path are allowed to appear', async () => {
    const server = await startServer({ orbits: { ...orbits, drop: [sample] }, allowSeed: true });
    try {
      const c = await TestClient.connect(server.wsUrl);
      c.send({ t: 'hello', name: 'T' });
      await c.next('welcome');
      c.send({ t: 'start_match', playlist: ['orbit'], seed: 'after' });
      await c.next('round_start');
      c.send({ t: 'guess', round: 1, guess: { kind: 'pin', lat: 0, lon: 0 } });
      const result = await c.next('round_result');
      expect(result.answer.kind === 'place' && result.answer.label).toBe(sample.name);
      expect(c.raw.find((f) => f.includes('round_result'))).toContain(sample.name);
    } finally {
      await server.close();
    }
  });
});
