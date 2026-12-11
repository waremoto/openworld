import { describe, expect, it } from 'vitest';
import {
  DEFAULT_AI_TAG_MODE,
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

describe('server messages', () => {
  const clue = { minigameId: 'classic', inputKind: 'pin', durationMs: 60000, mediaKey: 'a'.repeat(32), prompt: 'Where?' };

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
      minigame: 'classic',
      rounds: 5,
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
