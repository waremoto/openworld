import { describe, expect, it } from 'vitest';
import {
  DEFAULT_AI_TAG_MODE,
  OrbitsResponseSchema,
  parseClientMessage,
  parseServerMessage,
  resolveAiTag,
} from '../src/index.ts';

describe('client messages', () => {
  it('parses hello with defaults and a bot role', () => {
    const human = parseClientMessage('{"t":"hello","name":"Ana"}');
    expect(human.ok && human.message).toMatchObject({ t: 'hello', role: 'human' });
    const bot = parseClientMessage({ t: 'hello', name: 'Bot Kim', role: 'bot', botKey: 'k' });
    expect(bot.ok && bot.message).toMatchObject({ role: 'bot' });
  });

  it('start_match defaults to a 5-round Classic match', () => {
    const r = parseClientMessage({ t: 'start_match' });
    expect(r.ok && r.message).toMatchObject({ t: 'start_match', minigame: 'classic', rounds: 5, bots: 0 });
  });

  it('accepts pin and country guesses and rejects out-of-range or unknown ones', () => {
    expect(parseClientMessage({ t: 'guess', round: 1, guess: { kind: 'pin', lat: 48.8, lon: 2.3 } }).ok).toBe(true);
    expect(parseClientMessage({ t: 'guess', round: 1, guess: { kind: 'country', country: 'FR' } }).ok).toBe(true);
    expect(parseClientMessage({ t: 'guess', round: 1, guess: { kind: 'pin', lat: 91, lon: 0 } }).ok).toBe(false);
    expect(parseClientMessage({ t: 'guess', round: 1, guess: { kind: 'country', country: 'fra' } }).ok).toBe(false);
    expect(parseClientMessage({ t: 'nope' }).ok).toBe(false);
    expect(parseClientMessage('{not json').ok).toBe(false);
  });
});

describe('the wider contract', () => {
  it('start_match takes a playlist in which every round names its own minigame', () => {
    const r = parseClientMessage({ t: 'start_match', playlist: ['classic', 'country', 'orbit'] });
    expect(r.ok && r.message).toMatchObject({ t: 'start_match', playlist: ['classic', 'country', 'orbit'] });
    expect(parseClientMessage({ t: 'start_match', playlist: ['nope'] }).ok).toBe(false);
    expect(parseClientMessage({ t: 'start_match', playlist: [] }).ok).toBe(false);
  });

  it('guesses are a tagged union of pin, country, choice and side', () => {
    for (const guess of [{ kind: 'choice', index: 2 }, { kind: 'side', side: 'a' }]) {
      expect(parseClientMessage({ t: 'guess', round: 1, guess }).ok, JSON.stringify(guess)).toBe(true);
    }
    expect(parseClientMessage({ t: 'guess', round: 1, guess: { kind: 'choice', index: -1 } }).ok).toBe(false);
    expect(parseClientMessage({ t: 'guess', round: 1, guess: { kind: 'side', side: 'c' } }).ok).toBe(false);
  });

  const base = { minigameId: 'orbit', inputKind: 'pin', durationMs: 45000, prompt: 'Where in 10 minutes?' };
  const track = { kind: 'track', ...base, points: [[10, 20], [11, 22]], aheadMin: 10 };
  const start = (clue: unknown) => parseServerMessage({ t: 'round_start', matchId: 'm', round: 1, total: 3, clue });

  it('a track clue carries points and the minutes ahead, and nothing that names the satellite', () => {
    expect(start(track).ok).toBe(true);
    for (const extra of [{ name: 'ISS' }, { catalogNumber: 25544 }, { line1: '1 25544U' }, { epochMs: 1 }, { mediaKey: 'a'.repeat(32) }]) {
      expect(start({ ...track, ...extra }).ok, JSON.stringify(extra)).toBe(false);
    }
    expect(start({ ...track, points: [[91, 0]] }).ok).toBe(false);
  });

  it('answers are a tagged union of place, country, choice and side', () => {
    const result = (answer: unknown) =>
      parseServerMessage({ t: 'round_result', matchId: 'm', round: 1, answer, players: [], results: [] });
    const credit = { licence: 'CC0', attribution: 'x' };
    expect(result({ kind: 'place', lat: 1, lon: 2, country: 'FR', countryName: 'France', ...credit }).ok).toBe(true);
    expect(result({ kind: 'place', lat: 1, lon: 2, label: 'ISS', path: [[1, 2], [3, 4]], ...credit }).ok).toBe(true);
    expect(result({ kind: 'country', country: 'FR', countryName: 'France', ...credit }).ok).toBe(true);
    expect(result({ kind: 'choice', index: 1, ...credit }).ok).toBe(true);
    expect(result({ kind: 'side', side: 'b', ...credit }).ok).toBe(true);
    expect(result({ kind: 'place', lat: 1, ...credit }).ok).toBe(false);
  });

  it('serves element sets for the home screen in their own schema', () => {
    const line1 = '1 25544U 98067A   26347.83891784  .00004977  00000+0  95561-4 0  9996';
    const line2 = '2 25544  51.6312 130.9590 0007120 126.1271 234.0378 15.49864811599600';
    expect(OrbitsResponseSchema.safeParse({ satellites: [{ id: 'h1', name: 'ISS', line1, line2 }] }).success).toBe(true);
    expect(OrbitsResponseSchema.safeParse({ satellites: [{ id: 'h1', line1: 'x', line2 }] }).success).toBe(false);
  });
});

describe('server messages', () => {
  const clue = { kind: 'image', minigameId: 'classic', inputKind: 'pin', durationMs: 60000, mediaKey: 'a'.repeat(32), prompt: 'Where?' };

  it('a public clue carries exactly the allowed fields', () => {
    expect(parseServerMessage({ t: 'round_start', matchId: 'm1', round: 1, total: 5, clue }).ok).toBe(true);
  });

  it('a public clue with coordinates, ids or URLs is rejected (strict schema)', () => {
    for (const extra of [{ lat: 1 }, { lon: 2 }, { clueId: 'x' }, { source: 'https://x' }, { country: 'FR' }]) {
      const r = parseServerMessage({ t: 'round_start', matchId: 'm1', round: 1, total: 5, clue: { ...clue, ...extra } });
      expect(r.ok, JSON.stringify(extra)).toBe(false);
    }
  });

  it('players carry a resolved aiTag flag', () => {
    const r = parseServerMessage({
      t: 'match_started',
      matchId: 'm1',
      playlist: ['classic', 'country', 'orbit'],
      rounds: 3,
      players: [{ id: 'p1', name: 'Ana', aiTag: false }, { id: 'b1', name: 'Kim', aiTag: true }],
    });
    expect(r.ok).toBe(true);
  });
});

describe('bots.aiTag flag', () => {
  it('defaults to visible', () => {
    expect(DEFAULT_AI_TAG_MODE).toBe('visible');
  });

  it('visible shows the tag on bots to everyone, hidden to no one, admin to admins only', () => {
    expect(resolveAiTag('visible', true, false)).toBe(true);
    expect(resolveAiTag('hidden', true, true)).toBe(false);
    expect(resolveAiTag('admin', true, false)).toBe(false);
    expect(resolveAiTag('admin', true, true)).toBe(true);
  });

  it('humans never carry the tag', () => {
    for (const mode of ['visible', 'hidden', 'admin'] as const) {
      expect(resolveAiTag(mode, false, true)).toBe(false);
    }
  });
});
