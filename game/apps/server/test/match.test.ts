import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { classic, countryRush, generateMatch, haversineKm } from '@openworld/core';
import { loadPool, startServer } from '../src/index.ts';
import type { RunningServer } from '../src/index.ts';
import { TestClient } from './helpers.ts';

let server: RunningServer;
const pool = loadPool();

beforeEach(async () => {
  server = await startServer({ allowSeed: true });
});
afterEach(async () => {
  await server.close();
});

async function join(name = 'Ana'): Promise<TestClient> {
  const c = await TestClient.connect(server.wsUrl);
  c.send({ t: 'hello', name });
  await c.next('welcome');
  return c;
}

describe('a 5-round Classic match', () => {
  it('sends each public clue, scores each guess and reveals the answer, then a total', async () => {
    const c = await join();
    c.send({ t: 'start_match', minigame: 'classic', seed: 'fixed-seed' });
    const started = await c.next('match_started');
    expect(started.rounds).toBe(5);
    expect(started.players).toHaveLength(1);

    // The server must play exactly the rounds core generates for this seed.
    const expected = generateMatch(classic, 'fixed-seed', 0.5, pool.clues, 5);
    let total = 0;
    for (let i = 1; i <= 5; i++) {
      const start = await c.next('round_start');
      expect(start.round).toBe(i);
      expect(start.total).toBe(5);
      expect(start.clue.mediaKey).toBe(expected[i - 1]!.mediaKey);
      expect(start.clue.inputKind).toBe('pin');
      const guess = { kind: 'pin' as const, lat: 10 + i, lon: 20 + i };
      c.send({ t: 'guess', round: i, guess });
      const result = await c.next('round_result');
      const truth = expected[i - 1]!.clue;
      const wantScore = classic.score(expected[i - 1]!, guess, 0);
      expect(result.round).toBe(i);
      expect(result.answer).toMatchObject({ lat: truth.lat, lon: truth.lon, country: truth.country, licence: truth.licence });
      expect(result.results[0]).toMatchObject({ score: wantScore });
      expect(result.results[0]!.distanceKm).toBeCloseTo(haversineKm(truth.lat, truth.lon, guess.lat, guess.lon), 3);
      total += wantScore;
      expect(result.results[0]!.total).toBe(total);
      if (i < 5) c.send({ t: 'ready' });
    }
    const end = await c.next('match_end');
    expect(end.standings[0]!.total).toBe(total);
    c.close();
  });

  it('a perfect guess earns 5000', async () => {
    const c = await join();
    c.send({ t: 'start_match', seed: 'perfect' });
    await c.next('match_started');
    await c.next('round_start');
    const truth = generateMatch(classic, 'perfect', 0.5, pool.clues, 5)[0]!.clue;
    c.send({ t: 'guess', round: 1, guess: { kind: 'pin', lat: truth.lat, lon: truth.lon } });
    expect((await c.next('round_result')).results[0]!.score).toBe(5000);
    c.close();
  });

  it('refuses a guess for another round and a guess of the wrong kind', async () => {
    const c = await join();
    c.send({ t: 'start_match' });
    await c.next('round_start');
    c.send({ t: 'guess', round: 3, guess: { kind: 'pin', lat: 0, lon: 0 } });
    expect((await c.next('error')).code).toBe('wrong_round');
    c.send({ t: 'guess', round: 1, guess: { kind: 'country', country: 'FR' } });
    expect((await c.next('error')).code).toBe('wrong_kind');
    c.close();
  });

  it('rejects a message before hello and malformed messages', async () => {
    const c = await TestClient.connect(server.wsUrl);
    c.send({ t: 'start_match' });
    expect((await c.next('error')).code).toBe('no_hello');
    c.send({ t: 'garbage' });
    expect((await c.next('error')).code).toBe('bad_message');
    c.close();
  });
});

describe('a Country Rush match', () => {
  it('scores the right country 5000 and a wrong one 0', async () => {
    const c = await join();
    c.send({ t: 'start_match', minigame: 'country', seed: 'cr' });
    await c.next('match_started');
    const rounds = generateMatch(countryRush, 'cr', 0.5, pool.clues, 5);
    const first = await c.next('round_start');
    expect(first.clue.inputKind).toBe('country');
    c.send({ t: 'guess', round: 1, guess: { kind: 'country', country: rounds[0]!.clue.country } });
    expect((await c.next('round_result')).results[0]!.score).toBe(5000);
    c.send({ t: 'ready' });
    await c.next('round_start');
    const wrong = rounds[1]!.clue.country === 'FR' ? 'ES' : 'FR';
    c.send({ t: 'guess', round: 2, guess: { kind: 'country', country: wrong } });
    expect((await c.next('round_result')).results[0]!.score).toBe(0);
    c.close();
  });
});
