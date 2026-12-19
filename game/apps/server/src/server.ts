import { randomUUID } from 'node:crypto';
import { createServer as createHttpServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { WebSocketServer } from 'ws';
import type { WebSocket } from 'ws';
import { generatePlaylist, getMinigame } from '@openworld/core';
import type { Clue } from '@openworld/core';
import { DEFAULT_AI_TAG_MODE, OrbitsResponseSchema, ServerMessageSchema, parseClientMessage } from '@openworld/proto';
import type { AiTagMode, ServerMessage } from '@openworld/proto';
import { Match } from './match.ts';
import type { Seat } from './match.ts';
import { Media } from './media.ts';
import { loadOrbits } from './orbits.ts';
import type { LoadedOrbits } from './orbits.ts';
import { loadPool } from './pool.ts';
import type { LoadedPool } from './pool.ts';

export interface ServerOptions {
  port?: number;
  host?: string;
  pool?: LoadedPool;
  /** Element sets: the private Orbit Drop pool and the satellites of the home screen. */
  orbits?: LoadedOrbits;
  /** `bots.aiTag` feature flag (default `visible`). */
  aiTag?: AiTagMode;
  /** Shared secret that lets a hello with role `bot` through (and receive `bot_hint`). */
  botKey?: string;
  adminKey?: string;
  /** Dev and tests: honour the seed a client sends in start_match. */
  allowSeed?: boolean;
  /** Overrides each minigame's round time, in ms (tests and simulation). */
  roundMs?: number;
  /** Called when a match asks for bot opponents; the spawner connects bot clients that join_match. */
  spawnBots?: (request: { matchId: string; count: number; url: string; wsUrl: string }) => void;
}

export interface RunningServer {
  port: number;
  url: string;
  wsUrl: string;
  close(): Promise<void>;
}

interface Session {
  seat: Seat;
  matchId?: string;
}

export const DEFAULT_BOT_KEY = 'dev-bot-key';

export async function startServer(options: ServerOptions = {}): Promise<RunningServer> {
  const pool = options.pool ?? loadPool();
  const orbits = options.orbits ?? loadOrbits();
  const aiTag = options.aiTag ?? DEFAULT_AI_TAG_MODE;
  const botKey = options.botKey ?? DEFAULT_BOT_KEY;
  const media = new Media(pool.dir);
  const matches = new Map<string, Match>();
  const sessions = new Map<WebSocket, Session>();

  const http = createHttpServer((req, res) => {
    void (async () => {
      try {
        if (await media.handle(req, res)) return;
        if (req.url === '/api/orbits') {
          res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'public, max-age=3600' });
          res.end(JSON.stringify(OrbitsResponseSchema.parse({ satellites: orbits.home })));
          return;
        }
        if (req.url === '/health') {
          res.writeHead(200, { 'content-type': 'application/json' }).end('{"ok":true}');
          return;
        }
        res.writeHead(404, { 'content-type': 'text/plain' }).end('not found');
      } catch {
        if (!res.headersSent) res.writeHead(500);
        res.end();
      }
    })();
  });
  const wss = new WebSocketServer({ server: http, path: '/ws' });

  /** Every outgoing message is validated against the strict wire schema: a leaking field cannot be sent. */
  const sendTo = (ws: WebSocket, message: ServerMessage): void => {
    const parsed = ServerMessageSchema.parse(message);
    if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(parsed));
  };
  const fail = (ws: WebSocket, code: string, message: string): void => sendTo(ws, { t: 'error', code, message });

  wss.on('connection', (ws) => {
    ws.on('message', (data) => {
      const parsed = parseClientMessage(data.toString());
      if (!parsed.ok) return fail(ws, 'bad_message', parsed.error);
      const msg = parsed.message;
      let session = sessions.get(ws);

      if (msg.t === 'hello') {
        if (session) return fail(ws, 'already_hello', 'hello was already sent');
        const isBot = msg.role === 'bot';
        if (isBot && msg.botKey !== botKey) return fail(ws, 'bad_bot_key', 'bot key rejected');
        const seat: Seat = {
          id: randomUUID(),
          name: msg.name,
          isBot,
          isAdmin: options.adminKey !== undefined && msg.adminKey === options.adminKey,
          send: (m) => sendTo(ws, m as ServerMessage),
        };
        session = { seat };
        sessions.set(ws, session);
        return sendTo(ws, { t: 'welcome', playerId: seat.id, aiTag });
      }
      if (!session) return fail(ws, 'no_hello', 'send hello first');

      switch (msg.t) {
        case 'start_match': {
          const playlist = msg.playlist ?? Array.from({ length: msg.rounds }, () => msg.minigame);
          const unknown = playlist.find((m) => !getMinigame(m));
          if (unknown) return fail(ws, 'unknown_minigame', unknown);
          if (msg.bots > 0 && !options.spawnBots) return fail(ws, 'bots_unavailable', 'this server has no bot spawner');
          const seed = options.allowSeed && msg.seed ? msg.seed : randomUUID();
          const clues: Clue[] = [...pool.clues, ...orbits.drop];
          let rounds;
          try {
            rounds = generatePlaylist(playlist, seed, 0.5, clues);
          } catch (error) {
            return fail(ws, 'pool_too_small', (error as Error).message);
          }
          const id = randomUUID();
          const byKey = new Map(pool.clues.map((c) => [c.id, c] as const));
          const keys: string[] = [];
          for (const r of rounds) {
            if (r.clue.kind !== 'image') continue;
            media.register(r.mediaKey, byKey.get(r.clue.id)!.image);
            keys.push(r.mediaKey);
          }
          const match = new Match({
            id,
            rounds,
            expected: 1 + msg.bots,
            aiTagMode: aiTag,
            roundMs: options.roundMs,
            onEnd: () => {
              media.release(keys);
              matches.delete(id);
            },
          });
          matches.set(id, match);
          session.matchId = id;
          match.addSeat(session.seat);
          if (msg.bots > 0) {
            const address = http.address() as AddressInfo;
            const url = `http://127.0.0.1:${address.port}`;
            options.spawnBots!({ matchId: id, count: msg.bots, url, wsUrl: `ws://127.0.0.1:${address.port}/ws` });
          }
          return;
        }
        case 'join_match': {
          const match = matches.get(msg.matchId);
          if (!match || match.started) return fail(ws, 'no_such_match', 'no joinable match with that id');
          session.matchId = msg.matchId;
          match.addSeat(session.seat);
          return;
        }
        case 'guess': {
          const match = session.matchId ? matches.get(session.matchId) : undefined;
          if (!match) return fail(ws, 'no_match', 'not in a match');
          const error = match.guess(session.seat.id, msg.round, msg.guess);
          if (error) fail(ws, error, `guess refused: ${error}`);
          return;
        }
        case 'ready': {
          const match = session.matchId ? matches.get(session.matchId) : undefined;
          match?.ready(session.seat.id);
          return;
        }
      }
    });
    ws.on('close', () => {
      const session = sessions.get(ws);
      sessions.delete(ws);
      if (session?.matchId) matches.get(session.matchId)?.leave(session.seat.id);
    });
  });

  await new Promise<void>((resolve) => http.listen(options.port ?? 0, options.host ?? '127.0.0.1', resolve));
  const port = (http.address() as AddressInfo).port;
  return {
    port,
    url: `http://127.0.0.1:${port}`,
    wsUrl: `ws://127.0.0.1:${port}/ws`,
    close: () =>
      new Promise<void>((resolve) => {
        for (const ws of wss.clients) ws.terminate();
        wss.close(() => http.close(() => resolve()));
        http.closeAllConnections();
      }),
  };
}
