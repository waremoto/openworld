import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ClientMessage, ServerMessage } from '@openworld/proto';
import type { Connection, Connector } from '../src/lib/connection.ts';
import { setConnector, setIntroMs, useMatchStore } from '../src/stores/match.ts';

const KEY = 'ab'.repeat(16);
const players = [{ id: 'me', name: 'Player', aiTag: false }];

/** A fake server end of the connection: records what the store sends, and lets the test push server messages. */
function fakeServer() {
  const sent: ClientMessage[] = [];
  let push: (m: ServerMessage) => void = () => {};
  const connector: Connector = async (onMessage) => {
    push = onMessage;
    const connection: Connection = { send: (m) => sent.push(m), close: () => {} };
    return connection;
  };
  return { sent, connector, push: (m: ServerMessage) => push(m) };
}

const roundStart = (round: number): ServerMessage => ({
  t: 'round_start',
  matchId: 'm',
  round,
  total: 5,
  clue: { kind: 'image', minigameId: 'classic', inputKind: 'pin', durationMs: 60000, mediaKey: KEY, prompt: 'Where?' },
});
const roundResult = (round: number, score: number, total: number): ServerMessage => ({
  t: 'round_result',
  matchId: 'm',
  round,
  answer: { kind: 'place', lat: 48.85, lon: 2.35, country: 'FR', countryName: 'France', licence: 'CC-BY-SA-4.0', attribution: 'Photo by x' },
  players,
  results: [{ playerId: 'me', guess: { kind: 'pin', lat: 40, lon: 0 }, score, total, distanceKm: 900 }],
});

describe('match store', () => {
  let server: ReturnType<typeof fakeServer>;
  beforeEach(() => {
    setActivePinia(createPinia());
    server = fakeServer();
    setConnector(server.connector);
    setIntroMs(0);
  });

  it('plays a 5-round match: pin, guess, result, next, final total', async () => {
    const store = useMatchStore();
    expect(store.phase).toBe('home');
    await store.play({ bots: 0 });
    expect(server.sent[0]).toMatchObject({ t: 'hello', role: 'human' });
    server.push({ t: 'welcome', playerId: 'me', aiTag: 'visible' });
    expect(server.sent[1]).toMatchObject({ t: 'start_match', playlist: ['classic', 'classic', 'classic', 'classic', 'classic'], bots: 0 });
    server.push({ t: 'match_started', matchId: 'm', playlist: ['classic', 'classic', 'classic', 'classic', 'classic'], rounds: 5, players });

    let running = 0;
    for (let round = 1; round <= 5; round++) {
      server.push(roundStart(round));
      expect(store.phase).toBe('round');
      expect(store.round).toBe(round);
      expect(store.imageUrl).toBe(`/media/${KEY}.jpg`);
      expect(store.canGuess).toBe(false);
      store.setPin({ lat: 40, lon: 0 });
      expect(store.canGuess).toBe(true);
      store.submitGuess();
      expect(server.sent.at(-1)).toEqual({ t: 'guess', round, guess: { kind: 'pin', lat: 40, lon: 0 } });
      expect(store.phase).toBe('waiting');
      store.submitGuess();
      expect(server.sent.filter((m) => m.t === 'guess')).toHaveLength(round);
      running += 1000 * round;
      server.push(roundResult(round, 1000 * round, running));
      expect(store.phase).toBe('result');
      expect(store.myScore).toBe(1000 * round);
      if (round < 5) {
        store.next();
        expect(server.sent.at(-1)).toEqual({ t: 'ready' });
      }
    }
    server.push({ t: 'match_end', matchId: 'm', standings: [{ id: 'me', name: 'Player', aiTag: false, total: running }] });
    expect(store.phase, 'the last result stays on screen until the player moves on').toBe('result');
    store.next();
    expect(store.phase).toBe('final');
    expect(store.myTotal).toBe(15000);
  });

  it('cannot guess without a pin and shows a server error', async () => {
    const store = useMatchStore();
    await store.play({ bots: 0 });
    server.push({ t: 'welcome', playerId: 'me', aiTag: 'visible' });
    server.push({ t: 'match_started', matchId: 'm', playlist: ['classic'], rounds: 5, players });
    server.push(roundStart(1));
    store.submitGuess();
    expect(server.sent.filter((m) => m.t === 'guess')).toHaveLength(0);
    server.push({ t: 'error', code: 'too_late', message: 'guess refused: too_late' });
    expect(store.error).toContain('too_late');
  });

  it('asks for a bot opponent when playing against a bot, and reset returns home', async () => {
    const store = useMatchStore();
    await store.play({ bots: 1 });
    server.push({ t: 'welcome', playerId: 'me', aiTag: 'visible' });
    expect(server.sent[1]).toMatchObject({ t: 'start_match', bots: 1 });
    store.reset();
    expect(store.phase).toBe('home');
  });
});

describe('a playlist, an intro card and the Orbit Drop clue', () => {
  const trackStart = (round: number): ServerMessage => ({
    t: 'round_start',
    matchId: 'm',
    round,
    total: 3,
    clue: { kind: 'track', minigameId: 'orbit', inputKind: 'pin', durationMs: 45000, points: [[1, 2], [3, 4]], aheadMin: 10, prompt: 'Where will it be in 10 minutes?' },
  });
  let server: ReturnType<typeof fakeServer>;
  beforeEach(() => {
    setActivePinia(createPinia());
    server = fakeServer();
    setConnector(server.connector);
  });

  it('asks for the playlist it was given and sends the same pin message for an Orbit Drop guess', async () => {
    setIntroMs(0);
    const store = useMatchStore();
    await store.play({ bots: 0, playlist: ['orbit', 'classic', 'orbit'] });
    server.push({ t: 'welcome', playerId: 'me', aiTag: 'visible' });
    expect(server.sent[1]).toMatchObject({ t: 'start_match', playlist: ['orbit', 'classic', 'orbit'] });
    server.push(trackStart(1));
    expect(store.clueKind).toBe('track');
    expect(store.track).toEqual([[1, 2], [3, 4]]);
    expect(store.aheadMin).toBe(10);
    expect(store.imageUrl).toBe('');
    store.setPin({ lat: 5, lon: 6 });
    store.submitGuess();
    expect(server.sent.at(-1)).toEqual({ t: 'guess', round: 1, guess: { kind: 'pin', lat: 5, lon: 6 } });
  });

  it('shows the intro card for one second before a game, and not again for the next round of the same game', async () => {
    setIntroMs(30);
    const store = useMatchStore();
    await store.play({ bots: 0 });
    server.push({ t: 'welcome', playerId: 'me', aiTag: 'visible' });
    server.push(roundStart(1));
    expect(store.phase).toBe('intro');
    store.setPin({ lat: 1, lon: 1 });
    expect(store.pin, 'no pin during the intro').toBeNull();
    await new Promise((r) => setTimeout(r, 60));
    expect(store.phase).toBe('round');
    server.push(roundResult(1, 100, 100));
    server.push(roundStart(2));
    expect(store.phase, 'same game: no card').toBe('round');
    server.push(roundResult(2, 100, 200));
    server.push(trackStart(3));
    expect(store.phase, 'a different game: card again').toBe('intro');
  });

  it('the intro card lasts one second by default', async () => {
    const { readFileSync } = await import('node:fs');
    expect(readFileSync(new URL('../src/stores/match.ts', import.meta.url), 'utf8')).toMatch(/let introMs = 1000;/);
  });

  it('a Country Rush guess is a country, not a pin', async () => {
    setIntroMs(0);
    const store = useMatchStore();
    await store.play({ bots: 0, playlist: ['country'] });
    server.push({ t: 'welcome', playerId: 'me', aiTag: 'visible' });
    server.push({ t: 'round_start', matchId: 'm', round: 1, total: 1, clue: { kind: 'image', minigameId: 'country', inputKind: 'country', durationMs: 15000, mediaKey: KEY, prompt: 'Which country?' } });
    expect(store.canGuess).toBe(false);
    store.setCountry('FR');
    expect(store.canGuess).toBe(true);
    store.submitGuess();
    expect(server.sent.at(-1)).toEqual({ t: 'guess', round: 1, guess: { kind: 'country', country: 'FR' } });
  });
});
