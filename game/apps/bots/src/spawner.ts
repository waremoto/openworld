import { createRng } from '@openworld/core';
import { BotClient } from './client.ts';
import { makePersona } from './persona.ts';

export interface SpawnerOptions {
  botKey: string;
  /** 1 = bots think for real (a few seconds to half a minute); 0 = instant. Default 1. */
  timeScale?: number;
  seed?: string;
  /** Mean and spread of the Elo of bot opponents (default 1500 +- 300). */
  elo?: { mean: number; spread: number };
}

/** The `spawnBots` hook for the server: connects headless bots that join the waiting match over the protocol. */
export function createBotSpawner(options: SpawnerOptions): (request: { matchId: string; count: number; wsUrl: string }) => void {
  const elo = options.elo ?? { mean: 1500, spread: 300 };
  return ({ matchId, count, wsUrl }) => {
    for (let i = 0; i < count; i++) {
      const seed = `${options.seed ?? 'spawn'}|${matchId}|${i}`;
      const rng = createRng(seed);
      const persona = makePersona(Math.round(elo.mean + (rng.next() * 2 - 1) * elo.spread), seed);
      void (async () => {
        try {
          const bot = await BotClient.connect({ wsUrl, botKey: options.botKey, persona, seed, timeScale: options.timeScale ?? 1, allowTimeout: true });
          await bot.joinAndPlay(matchId);
          bot.close();
        } catch (error) {
          console.warn(`bot ${persona.name} stopped: ${(error as Error).message}`);
        }
      })();
    }
  };
}
