import { countryByCode, getMinigame, haversineKm } from '@openworld/core';
import type { Guess, Round } from '@openworld/core';
import { resolveAiTag } from '@openworld/proto';
import type { AiTagMode, PlayerPublic, ServerMessage } from '@openworld/proto';

export interface Seat {
  id: string;
  name: string;
  isBot: boolean;
  isAdmin: boolean;
  send(message: unknown): void;
}

export interface MatchConfig {
  id: string;
  /** The playlist: every round names its own minigame. */
  rounds: Round[];
  /** Seats needed before the match starts. */
  expected: number;
  aiTagMode: AiTagMode;
  /** Overrides each minigame's round time, in ms. */
  roundMs?: number;
  /** Longest wait for `ready` after a reveal before the next round starts anyway, in ms. */
  revealMs?: number;
  onEnd?: () => void;
}

interface SeatState {
  seat: Seat;
  total: number;
  connected: boolean;
  ready: boolean;
  guess?: { guess: Guess; elapsedMs: number };
}

/** The truth of a round for the reveal, with the credit of its source. Only ever built after every guess is in. */
function revealAnswer(round: Round): Extract<ServerMessage, { t: 'round_result' }>['answer'] {
  const { licence, attribution } = round.credit;
  const a = round.answer;
  switch (a.kind) {
    case 'place':
      return {
        kind: 'place',
        lat: a.lat,
        lon: a.lon,
        ...(a.country ? { country: a.country, countryName: countryByCode(a.country)?.name ?? a.country } : {}),
        ...(round.label ? { label: round.label } : {}),
        ...(a.path ? { path: a.path.map(([lat, lon]) => [lat, lon] as [number, number]) } : {}),
        licence,
        attribution,
      };
    case 'country':
      return { kind: 'country', country: a.country, countryName: countryByCode(a.country)?.name ?? a.country, licence, attribution };
    case 'choice':
      return { kind: 'choice', index: a.index, licence, attribution };
    case 'side':
      return { kind: 'side', side: a.side, licence, attribution };
  }
}

/** What an authenticated bot is told about a round, to sample its error model from. */
function botTruth(round: Round): Extract<ServerMessage, { t: 'bot_hint' }>['truth'] {
  const difficulty = round.clue.difficulty ?? 0.5;
  const a = round.answer;
  if (a.kind === 'place') {
    return { lat: a.lat, lon: a.lon, country: a.country ?? '', difficulty, ...(a.headingDeg !== undefined ? { headingDeg: a.headingDeg } : {}) };
  }
  const at = round.clue.kind === 'image' ? round.clue : { lat: 0, lon: 0 };
  return { lat: at.lat, lon: at.lon, country: a.kind === 'country' ? a.country : '', difficulty };
}

/** Grace for network delay on top of the round time. */
const LATE_GRACE_MS = 750;

/**
 * One authoritative match. The answer stays in `config.rounds`; clients get `clientView` until the reveal, and every
 * message is built here per viewer so the `bots.aiTag` flag is applied on the server.
 */
export class Match {
  private readonly states: SeatState[] = [];
  private index = -1;
  private phase: 'waiting' | 'guessing' | 'reveal' | 'ended' = 'waiting';
  private roundStartedAt = 0;
  private timer?: ReturnType<typeof setTimeout>;
  private revealTimer?: ReturnType<typeof setTimeout>;

  constructor(readonly config: MatchConfig) {}

  get started(): boolean {
    return this.phase !== 'waiting';
  }

  get seatCount(): number {
    return this.states.length;
  }

  private minigame(round: Round) {
    const minigame = getMinigame(round.minigameId);
    if (!minigame) throw new Error(`unknown minigame "${round.minigameId}"`);
    return minigame;
  }

  private get roundMs(): number {
    return this.config.roundMs ?? this.minigame(this.config.rounds[this.index]!).durationMs;
  }

  private players(viewer: Seat): PlayerPublic[] {
    return this.states.map(({ seat }) => ({
      id: seat.id,
      name: seat.name,
      aiTag: resolveAiTag(this.config.aiTagMode, seat.isBot, viewer.isAdmin),
    }));
  }

  private broadcast(build: (viewer: Seat) => ServerMessage): void {
    for (const s of this.states) if (s.connected) s.seat.send(build(s.seat));
  }

  addSeat(seat: Seat): void {
    if (this.phase !== 'waiting' || this.states.length >= this.config.expected) return;
    this.states.push({ seat, total: 0, connected: true, ready: seat.isBot });
    if (this.states.length === this.config.expected) this.begin();
  }

  private begin(): void {
    this.broadcast((viewer) => ({
      t: 'match_started',
      matchId: this.config.id,
      playlist: this.config.rounds.map((r) => r.minigameId as 'classic' | 'country' | 'orbit'),
      rounds: this.config.rounds.length,
      players: this.players(viewer),
    }));
    this.startRound(0);
  }

  private startRound(index: number): void {
    this.index = index;
    this.phase = 'guessing';
    this.roundStartedAt = Date.now();
    const round = this.config.rounds[index]!;
    const clue = this.minigame(round).clientView(round);
    for (const s of this.states) {
      s.guess = undefined;
      s.ready = s.seat.isBot;
    }
    this.broadcast(() => ({
      t: 'round_start',
      matchId: this.config.id,
      round: index + 1,
      total: this.config.rounds.length,
      clue: clue as ServerMessage extends { clue: infer C } ? C : never,
    }));
    // Only authenticated bot sessions get the truth, to sample their error model from.
    for (const s of this.states) {
      if (s.connected && s.seat.isBot) {
        s.seat.send({ t: 'bot_hint', round: index + 1, truth: botTruth(round) });
      }
    }
    this.timer = setTimeout(() => this.finishRound(), this.roundMs);
  }

  /** Returns an error code, or null when the guess was taken. */
  guess(seatId: string, round: number, guess: Guess): string | null {
    const state = this.states.find((s) => s.seat.id === seatId);
    if (!state) return 'not_in_match';
    if (this.phase !== 'guessing') return 'not_guessing';
    if (round !== this.index + 1) return 'wrong_round';
    if (this.minigame(this.config.rounds[this.index]!).inputKind !== guess.kind) return 'wrong_kind';
    if (state.guess) return 'already_guessed';
    const elapsedMs = Date.now() - this.roundStartedAt;
    if (elapsedMs > this.roundMs + LATE_GRACE_MS) return 'too_late';
    state.guess = { guess, elapsedMs };
    this.broadcast(() => ({ t: 'guess_locked', round, playerId: seatId }));
    if (this.states.every((s) => !s.connected || s.guess)) this.finishRound();
    return null;
  }

  private finishRound(): void {
    if (this.phase !== 'guessing') return;
    clearTimeout(this.timer);
    this.phase = 'reveal';
    const round = this.config.rounds[this.index]!;
    const minigame = this.minigame(round);
    const results = this.states.map((s) => {
      const score = s.guess ? minigame.score(round, s.guess.guess, s.guess.elapsedMs) : 0;
      s.total += score;
      const g = s.guess?.guess ?? null;
      return {
        playerId: s.seat.id,
        guess: g,
        score,
        total: s.total,
        distanceKm: g?.kind === 'pin' && round.answer.kind === 'place' ? haversineKm(round.answer.lat, round.answer.lon, g.lat, g.lon) : null,
      };
    });
    this.broadcast((viewer) => ({
      t: 'round_result',
      matchId: this.config.id,
      round: this.index + 1,
      answer: revealAnswer(round),
      players: this.players(viewer),
      results,
    }));
    if (this.index + 1 >= this.config.rounds.length) return this.end();
    this.revealTimer = setTimeout(() => this.advance(), this.config.revealMs ?? 20_000);
    this.advanceIfReady();
  }

  ready(seatId: string): void {
    const state = this.states.find((s) => s.seat.id === seatId);
    if (!state || this.phase !== 'reveal') return;
    state.ready = true;
    this.advanceIfReady();
  }

  private advanceIfReady(): void {
    if (this.phase === 'reveal' && this.states.every((s) => !s.connected || s.ready)) this.advance();
  }

  private advance(): void {
    if (this.phase !== 'reveal') return;
    clearTimeout(this.revealTimer);
    this.startRound(this.index + 1);
  }

  private end(): void {
    this.phase = 'ended';
    clearTimeout(this.timer);
    clearTimeout(this.revealTimer);
    const ranked = [...this.states].sort((a, b) => b.total - a.total);
    this.broadcast((viewer) => ({
      t: 'match_end',
      matchId: this.config.id,
      standings: ranked.map((s) => ({
        id: s.seat.id,
        name: s.seat.name,
        aiTag: resolveAiTag(this.config.aiTagMode, s.seat.isBot, viewer.isAdmin),
        total: s.total,
      })),
    }));
    this.config.onEnd?.();
  }

  leave(seatId: string): void {
    const state = this.states.find((s) => s.seat.id === seatId);
    if (!state) return;
    state.connected = false;
    if (this.states.every((s) => !s.connected)) {
      this.phase = 'ended';
      clearTimeout(this.timer);
      clearTimeout(this.revealTimer);
      this.config.onEnd?.();
      return;
    }
    if (this.phase === 'guessing' && this.states.every((s) => !s.connected || s.guess)) this.finishRound();
    else this.advanceIfReady();
  }
}
