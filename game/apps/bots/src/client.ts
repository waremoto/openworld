import WebSocket from 'ws';
import { createRng, getMinigame } from '@openworld/core';
import type { Answer, Guess, PublicClue, Rng, Round } from '@openworld/core';
import { parseServerMessage } from '@openworld/proto';
import type { ClientMessage, ServerMessage } from '@openworld/proto';
import { thinkTimeMs } from './behaviour.ts';
import { createConfusion } from './confusion.ts';
import type { Confuse } from './confusion.ts';
import { skillFor } from './persona.ts';
import type { Persona } from './persona.ts';

export interface MatchSummary {
  matchId: string;
  scores: number[];
  total: number;
}

export interface BotClientOptions {
  wsUrl: string;
  botKey: string;
  persona: Persona;
  /** Seeds the bot's own randomness (its error model and thinking time). */
  seed: string;
  /** Multiplies real waiting: 1 waits the full thinking time, 0 plays instantly (simulation, tests). */
  timeScale?: number;
  /** Let a slow thinker run out the clock and send no guess (only sensible with timeScale > 0). */
  allowTimeout?: boolean;
}

type Hint = Extract<ServerMessage, { t: 'bot_hint' }>;

/**
 * A headless bot: it speaks the same WebSocket protocol as the web app. It says hello as a bot (so it carries the AI
 * tag), and it is the only kind of client the server sends a `bot_hint` (the truth) to, which feeds its error model.
 */
export class BotClient {
  private readonly rng: Rng;
  private readonly confuse: Confuse;
  private readonly recent: number[] = [];
  private playerId = '';
  private clue?: PublicClue;
  private summary: MatchSummary = { matchId: '', scores: [], total: 0 };
  private finish?: (s: MatchSummary) => void;
  private failed?: (e: Error) => void;

  private constructor(
    private readonly ws: WebSocket,
    private readonly options: BotClientOptions,
  ) {
    this.rng = createRng(`bot|${options.seed}`);
    this.confuse = createConfusion(`matrix|${options.persona.name}`);
    ws.on('message', (data) => this.onMessage(data.toString()));
    ws.on('close', () => this.failed?.(new Error('connection closed before the match ended')));
  }

  static async connect(options: BotClientOptions): Promise<BotClient> {
    const ws = new WebSocket(options.wsUrl);
    await new Promise<void>((resolve, reject) => {
      ws.once('open', () => resolve());
      ws.once('error', reject);
    });
    const bot = new BotClient(ws, options);
    const welcomed = new Promise<void>((resolve, reject) => {
      bot.onWelcome = (id) => {
        bot.playerId = id;
        resolve();
      };
      bot.failed = reject;
    });
    bot.send({ t: 'hello', name: options.persona.name, role: 'bot', botKey: options.botKey });
    await welcomed;
    return bot;
  }

  private onWelcome?: (playerId: string) => void;

  private send(message: ClientMessage): void {
    this.ws.send(JSON.stringify(message));
  }

  private play(): Promise<MatchSummary> {
    return new Promise((resolve, reject) => {
      this.finish = resolve;
      this.failed = reject;
    });
  }

  async playOwnMatch(minigame: 'classic' | 'country' | 'orbit' | string = 'classic', rounds = 5, seed?: string): Promise<MatchSummary> {
    const done = this.play();
    this.send({ t: 'start_match', minigame: minigame as 'classic' | 'country' | 'orbit', rounds, bots: 0, ...(seed ? { seed } : {}) });
    return done;
  }

  async joinAndPlay(matchId: string): Promise<MatchSummary> {
    const done = this.play();
    this.send({ t: 'join_match', matchId });
    return done;
  }

  close(): void {
    this.ws.close();
  }

  private onMessage(text: string): void {
    const parsed = parseServerMessage(text);
    if (!parsed.ok) return this.failed?.(new Error(`invalid server message: ${parsed.error}`));
    const msg = parsed.message;
    switch (msg.t) {
      case 'welcome':
        this.onWelcome?.(msg.playerId);
        break;
      case 'match_started':
        this.summary = { matchId: msg.matchId, scores: [], total: 0 };
        break;
      case 'round_start':
        this.clue = msg.clue;
        break;
      case 'bot_hint':
        void this.guess(msg);
        break;
      case 'round_result': {
        const mine = msg.results.find((r) => r.playerId === this.playerId);
        const score = mine?.score ?? 0;
        this.summary.scores.push(score);
        this.summary.total = mine?.total ?? this.summary.total + score;
        this.recent.push(score);
        this.send({ t: 'ready' });
        break;
      }
      case 'match_end':
        this.finish?.(this.summary);
        break;
      case 'error':
        this.failed?.(new Error(`${msg.code}: ${msg.message}`));
        break;
      default:
        break;
    }
  }

  private async guess(hint: Hint): Promise<void> {
    const clue = this.clue;
    const minigame = clue && getMinigame(clue.minigameId);
    if (!clue || !minigame) return;
    const answer: Answer =
      minigame.inputKind === 'country'
        ? { kind: 'country', country: hint.truth.country }
        : { kind: 'place', lat: hint.truth.lat, lon: hint.truth.lon, country: hint.truth.country, headingDeg: hint.truth.headingDeg };
    const round: Round = {
      minigameId: clue.minigameId,
      seed: 'hint',
      mediaKey: clue.kind === 'image' ? clue.mediaKey : '',
      clue: {
        kind: 'image',
        id: 'hint',
        lat: hint.truth.lat,
        lon: hint.truth.lon,
        country: hint.truth.country,
        image: '',
        licence: '',
        attribution: '',
        difficulty: hint.truth.difficulty,
      },
      answer,
      credit: { licence: '', attribution: '' },
    };
    const skill = skillFor(
      this.options.persona,
      { clueDifficulty: hint.truth.difficulty, clueCountry: hint.truth.country, recentScores: this.recent },
      this.confuse,
    );
    const guess: Guess = minigame.bot.guess(round, skill, this.rng);
    const think = thinkTimeMs(this.options.persona, this.rng);
    const scale = this.options.timeScale ?? 1;
    if (this.options.allowTimeout && scale > 0 && think * scale >= minigame.durationMs) return; // ran out the clock
    if (scale > 0) await new Promise((r) => setTimeout(r, Math.min(think * scale, minigame.durationMs - 500)));
    this.send({ t: 'guess', round: hint.round, guess });
  }
}
