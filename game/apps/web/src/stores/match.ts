import { defineStore } from 'pinia';
import type { PlayerPublic, ServerMessage } from '@openworld/proto';
import { connectWebSocket } from '../lib/connection.ts';
import type { Connection, Connector } from '../lib/connection.ts';

let connector: Connector = connectWebSocket;
/** Swap the transport (tests use a fake server end). */
export function setConnector(next: Connector): void {
  connector = next;
}

type RoundResult = Extract<ServerMessage, { t: 'round_result' }>;
type Standing = Extract<ServerMessage, { t: 'match_end' }>['standings'][number];

let connection: Connection | undefined;

export const useMatchStore = defineStore('match', {
  state: () => ({
    phase: 'home' as 'home' | 'connecting' | 'round' | 'waiting' | 'result' | 'final' | 'error',
    playerId: '',
    bots: 0,
    players: [] as PlayerPublic[],
    round: 0,
    totalRounds: 5,
    mediaKey: '',
    prompt: '',
    pin: null as { lat: number; lon: number } | null,
    result: null as RoundResult | null,
    standings: [] as Standing[],
    ended: false,
    error: '',
  }),
  getters: {
    imageUrl: (s): string => (s.mediaKey ? `/media/${s.mediaKey}.jpg` : ''),
    canGuess: (s): boolean => s.phase === 'round' && s.pin !== null,
    myRow: (s) => s.result?.results.find((r) => r.playerId === s.playerId) ?? null,
    myScore(): number {
      return this.myRow?.score ?? 0;
    },
    myTotal(): number {
      return s_total(this);
    },
    isLastRound: (s): boolean => s.round >= s.totalRounds,
  },
  actions: {
    async play(options: { bots: number; name?: string }) {
      this.reset();
      this.phase = 'connecting';
      this.bots = options.bots;
      try {
        connection = await connector(
          (m) => this.handle(m),
          () => {
            if (this.phase !== 'home' && this.phase !== 'final') this.fail('connection closed');
          },
        );
      } catch (error) {
        return this.fail((error as Error).message);
      }
      connection.send({ t: 'hello', name: options.name ?? 'Player', role: 'human' });
    },

    setPin(pin: { lat: number; lon: number }) {
      if (this.phase === 'round') this.pin = pin;
    },

    submitGuess() {
      if (!this.canGuess || !this.pin) return;
      connection?.send({ t: 'guess', round: this.round, guess: { kind: 'pin', lat: this.pin.lat, lon: this.pin.lon } });
      this.phase = 'waiting';
    },

    /** Leaves the result: asks for the next round, or shows the final total once the match has ended. */
    next() {
      if (this.phase !== 'result') return;
      if (this.ended) {
        this.phase = 'final';
        return;
      }
      connection?.send({ t: 'ready' });
    },

    reset() {
      connection?.close();
      connection = undefined;
      this.$reset();
    },

    fail(message: string) {
      this.error = message;
      this.phase = 'error';
    },

    handle(message: ServerMessage) {
      switch (message.t) {
        case 'welcome':
          connection?.send({ t: 'start_match', minigame: 'classic', rounds: 5, bots: this.bots });
          this.playerId = message.playerId;
          break;
        case 'match_started':
          this.players = message.players;
          this.totalRounds = message.rounds;
          break;
        case 'round_start':
          this.round = message.round;
          this.totalRounds = message.total;
          this.mediaKey = message.clue.mediaKey;
          this.prompt = message.clue.prompt;
          this.pin = null;
          this.result = null;
          this.phase = 'round';
          break;
        case 'round_result':
          this.result = message;
          this.players = message.players;
          this.phase = 'result';
          break;
        case 'match_end':
          this.standings = message.standings;
          this.ended = true;
          break;
        case 'error':
          this.error = `${message.code}: ${message.message}`;
          break;
        default:
          break;
      }
    },
  },
});

function s_total(store: { standings: Standing[]; playerId: string; myRow: { total: number } | null }): number {
  return store.standings.find((s) => s.id === store.playerId)?.total ?? store.myRow?.total ?? 0;
}
