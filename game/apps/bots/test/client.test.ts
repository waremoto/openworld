import { afterEach, describe, expect, it } from 'vitest';
import { generateMatch, classic } from '@openworld/core';
import type { AiTagMode, PlayerPublic } from '@openworld/proto';
import { startServer } from '../../server/src/index.ts';
import type { RunningServer } from '../../server/src/index.ts';
import { loadPool } from '../../server/src/index.ts';
import { TestClient } from '../../server/test/helpers.ts';
import { BotClient } from '../src/client.ts';
import { makePersona } from '../src/persona.ts';
import { createBotSpawner } from '../src/spawner.ts';

const BOT_KEY = 'test-bot-key';
let server: RunningServer | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

async function serverWith(aiTag: AiTagMode, extra = {}): Promise<RunningServer> {
  server = await startServer({
    aiTag,
    botKey: BOT_KEY,
    adminKey: 'admin-secret',
    allowSeed: true,
    spawnBots: createBotSpawner({ botKey: BOT_KEY, timeScale: 0, seed: 'spawn' }),
    ...extra,
  });
  return server;
}

/** A human who plays a full match against `bots` bot opponents; returns what the human saw. */
async function humanMatch(s: RunningServer, hello: Record<string, unknown> = {}) {
  const c = await TestClient.connect(s.wsUrl);
  c.send({ t: 'hello', name: 'Human', ...hello });
  await c.next('welcome');
  c.send({ t: 'start_match', minigame: 'classic', bots: 1, seed: 'bot-match' });
  const started = await c.next('match_started');
  for (let i = 1; i <= 5; i++) {
    await c.next('round_start');
    c.send({ t: 'guess', round: i, guess: { kind: 'pin', lat: 0, lon: 0 } });
    await c.next('round_result');
    if (i < 5) c.send({ t: 'ready' });
  }
  const end = await c.next('match_end');
  return { c, started, end };
}

const botOf = (players: PlayerPublic[]) => players.find((p) => p.name !== 'Human')!;

describe('a headless bot over the WebSocket protocol', () => {
  it('starts its own 5-round match, guesses every round and finishes with a total', async () => {
    const s = await serverWith('visible');
    const bot = await BotClient.connect({ wsUrl: s.wsUrl, botKey: BOT_KEY, persona: makePersona(1500, 'a'), seed: 'a', timeScale: 0 });
    const summary = await bot.playOwnMatch('classic', 5);
    expect(summary.scores).toHaveLength(5);
    expect(summary.total).toBe(summary.scores.reduce((a, b) => a + b, 0));
    expect(summary.total).toBeGreaterThan(0);
    bot.close();
  });

  it('a bot with the wrong key is refused, so nothing but a real bot ever gets a bot_hint', async () => {
    const s = await serverWith('visible');
    const c = await TestClient.connect(s.wsUrl);
    c.send({ t: 'hello', name: 'Sneaky', role: 'bot', botKey: 'wrong' });
    expect((await c.next('error')).code).toBe('bad_bot_key');
    c.close();
  });

  it('a human never receives bot_hint, even in a match with a bot', async () => {
    const s = await serverWith('visible');
    const { c } = await humanMatch(s);
    expect(c.raw.some((f) => f.includes('bot_hint'))).toBe(false);
    c.close();
  });
});

describe('the bots.aiTag flag', () => {
  it('visible (the default): a bot opponent carries the AI tag in the match start and the result', async () => {
    const s = await serverWith('visible');
    const { c, started, end } = await humanMatch(s);
    expect(started.players).toHaveLength(2);
    expect(botOf(started.players).aiTag).toBe(true);
    expect(started.players.find((p) => p.name === 'Human')!.aiTag).toBe(false);
    const result = c.messages.filter((m) => m.t === 'round_result')[0]!;
    expect(result.t === 'round_result' && botOf(result.players).aiTag).toBe(true);
    expect(botOf(end.standings).aiTag).toBe(true);
    c.close();
  });

  it('hidden: nobody sees the tag', async () => {
    const s = await serverWith('hidden');
    const { c, started, end } = await humanMatch(s, { adminKey: 'admin-secret' });
    expect(botOf(started.players).aiTag).toBe(false);
    expect(botOf(end.standings).aiTag).toBe(false);
    c.close();
  });

  it('admin: only an admin viewer sees the tag', async () => {
    const s = await serverWith('admin');
    const plain = await humanMatch(s);
    expect(botOf(plain.started.players).aiTag).toBe(false);
    plain.c.close();
    const admin = await humanMatch(s, { adminKey: 'admin-secret' });
    expect(botOf(admin.started.players).aiTag).toBe(true);
    admin.c.close();
  });

  it('the default is visible', async () => {
    server = await startServer({ botKey: BOT_KEY, spawnBots: createBotSpawner({ botKey: BOT_KEY, timeScale: 0, seed: 'd' }), allowSeed: true });
    const { c, started } = await humanMatch(server);
    expect(botOf(started.players).aiTag).toBe(true);
    c.close();
  });
});

describe('determinism', () => {
  it('the same seeds give the same bot scores', async () => {
    const s = await serverWith('visible');
    const play = async () => {
      const bot = await BotClient.connect({ wsUrl: s.wsUrl, botKey: BOT_KEY, persona: makePersona(1800, 'x'), seed: 'x', timeScale: 0 });
      const summary = await bot.playOwnMatch('classic', 5, 'same-match');
      bot.close();
      return summary.scores;
    };
    const first = await play();
    expect(await play()).toEqual(first);
    // And they are the scores of the rounds core generates for that seed.
    const rounds = generateMatch(classic, 'same-match', 0.5, loadPool().clues, 5);
    expect(rounds).toHaveLength(first.length);
  });
});
