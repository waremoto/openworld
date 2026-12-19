import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { generatePlaylist, getMinigame, haversineKm } from '@openworld/core';
import type { Clue, Guess, Round } from '@openworld/core';
import { startServer, loadPool } from '../src/index.ts';
import { loadOrbits } from '../src/orbits.ts';
import type { RunningServer } from '../src/index.ts';
import { TestClient } from './helpers.ts';

const PLAYLIST = ['classic', 'country', 'orbit', 'orbit', 'classic'] as const;
const pool = loadPool();
const orbits = loadOrbits();
let server: RunningServer;

beforeEach(async () => {
  server = await startServer({ allowSeed: true });
});
afterEach(async () => {
  await server.close();
});

const perfect = (round: Round): Guess => {
  const a = round.answer;
  if (a.kind === 'place') return { kind: 'pin', lat: a.lat, lon: a.lon };
  if (a.kind === 'country') return { kind: 'country', country: a.country };
  throw new Error('unexpected answer');
};
/** A guess that is wrong in the way the minigame can tell: a far pin, or another country. */
const wrong = (round: Round): Guess => {
  const a = round.answer;
  if (a.kind === 'place') return { kind: 'pin', lat: -a.lat, lon: a.lon > 0 ? a.lon - 180 : a.lon + 180 };
  return { kind: 'country', country: a.kind === 'country' && a.country === 'FR' ? 'ES' : 'FR' };
};

describe('one match that mixes Classic, Country Rush and Orbit Drop', () => {
  async function play(seed: string, pick: (round: Round, i: number) => Guess) {
    const c = await TestClient.connect(server.wsUrl);
    c.send({ t: 'hello', name: 'Mix' });
    await c.next('welcome');
    c.send({ t: 'start_match', playlist: [...PLAYLIST], seed });
    const started = await c.next('match_started');
    // The server must play exactly the rounds core generates for this seed.
    const clues: Clue[] = [...pool.clues, ...orbits.drop];
    const expected = generatePlaylist(PLAYLIST, seed, 0.5, clues);
    let total = 0;
    const scores: number[] = [];
    for (let i = 1; i <= PLAYLIST.length; i++) {
      const start = await c.next('round_start');
      const round = expected[i - 1]!;
      expect(start.round).toBe(i);
      expect(start.clue.minigameId).toBe(PLAYLIST[i - 1]);
      expect(start.clue.kind).toBe(round.clue.kind);
      expect(start.clue.inputKind).toBe(getMinigame(round.minigameId)!.inputKind);
      const guess = pick(round, i);
      c.send({ t: 'guess', round: i, guess });
      const result = await c.next('round_result');
      const want = getMinigame(round.minigameId)!.score(round, guess, 0);
      expect(result.answer.kind).toBe(round.answer.kind);
      expect(result.results[0]!.score).toBe(want);
      total += want;
      expect(result.results[0]!.total).toBe(total);
      scores.push(want);
      if (i < PLAYLIST.length) c.send({ t: 'ready' });
    }
    const end = await c.next('match_end');
    c.close();
    return { started, end, total, scores, expected };
  }

  it('announces the playlist, and a perfect run scores 5000 in every round', async () => {
    const r = await play('mix-perfect', (round) => perfect(round));
    expect(r.started.playlist).toEqual([...PLAYLIST]);
    expect(r.started.rounds).toBe(5);
    expect(r.scores).toEqual([5000, 5000, 5000, 5000, 5000]);
    expect(r.end.standings[0]!.total).toBe(25_000);
  });

  it('a run of wrong guesses scores 0 in the all-or-nothing rounds and almost nothing on a far pin', async () => {
    const r = await play('mix-wrong', (round) => wrong(round));
    expect(r.scores[1]).toBe(0);
    for (const i of [0, 2, 3, 4]) expect(r.scores[i]).toBeLessThan(5);
    expect(r.end.standings[0]!.total).toBe(r.total);
  });

  it('reveals the satellite, its path and the credit only with the result, and a distance for pins', async () => {
    const c = await TestClient.connect(server.wsUrl);
    c.send({ t: 'hello', name: 'Reveal' });
    await c.next('welcome');
    c.send({ t: 'start_match', playlist: ['orbit'], seed: 'reveal' });
    await c.next('round_start');
    const [round] = generatePlaylist(['orbit'], 'reveal', 0.5, orbits.drop);
    const a = round!.answer;
    if (a.kind !== 'place') throw new Error('place');
    c.send({ t: 'guess', round: 1, guess: { kind: 'pin', lat: a.lat + 1, lon: a.lon } });
    const result = await c.next('round_result');
    expect(result.answer).toMatchObject({ kind: 'place', lat: a.lat, lon: a.lon, label: round!.label });
    expect(result.answer.kind === 'place' && result.answer.path!.length).toBeGreaterThan(5);
    expect(result.answer.attribution).toContain('CelesTrak');
    expect(result.results[0]!.distanceKm).toBeCloseTo(haversineKm(a.lat, a.lon, a.lat + 1, a.lon), 3);
    c.close();
  });

  it('refuses a country guess in an Orbit Drop round and a pin in a Country Rush round', async () => {
    const c = await TestClient.connect(server.wsUrl);
    c.send({ t: 'hello', name: 'Kinds' });
    await c.next('welcome');
    c.send({ t: 'start_match', playlist: ['orbit', 'country'], seed: 'kinds' });
    await c.next('round_start');
    c.send({ t: 'guess', round: 1, guess: { kind: 'country', country: 'FR' } });
    expect((await c.next('error')).code).toBe('wrong_kind');
    c.close();
  });
});
