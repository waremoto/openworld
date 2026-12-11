import { createBotSpawner } from '@openworld/bots';
import { AiTagMode } from '@openworld/proto';
import { DEFAULT_BOT_KEY, startServer } from './server.ts';

/**
 * Local dev entry: `npm run dev -w apps/server`.
 *   PORT         listen port (default 8787)
 *   AI_TAG       the bots.aiTag flag: visible (default) | hidden | admin
 *   BOT_KEY      shared secret for bot clients (default: a dev key)
 *   ADMIN_KEY    a hello carrying this key is an admin viewer (for AI_TAG=admin)
 *   BOT_SPEED    1 = bots think for real, 0 = instantly (default 1)
 */
const env = process.env;
const aiTag = AiTagMode.parse(env.AI_TAG ?? 'visible');
const botKey = env.BOT_KEY ?? DEFAULT_BOT_KEY;
const server = await startServer({
  port: Number(env.PORT ?? 8787),
  aiTag,
  botKey,
  adminKey: env.ADMIN_KEY,
  allowSeed: true,
  spawnBots: createBotSpawner({ botKey, timeScale: Number(env.BOT_SPEED ?? 1) }),
});
console.log(`OPENWORLD stand-in server on ${server.url} (ws ${server.wsUrl}), bots.aiTag=${aiTag}`);
