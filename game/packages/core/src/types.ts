import type { Rng } from './rng.ts';

export type InputKind = 'pin' | 'choice' | 'country' | 'tap' | 'higherLower';

/** One entry of the clue pool. Server-side only: never sent to a client as is. */
export interface Clue {
  id: string;
  lat: number;
  lon: number;
  /** ISO 3166-1 alpha-2 */
  country: string;
  /** File name of the re-hosted image inside the pool. */
  image: string;
  licence: string;
  attribution: string;
  /** 0 (easy) .. 1 (hard); optional, defaults to 0.5. */
  difficulty?: number;
}

export type Guess =
  | { kind: 'pin'; lat: number; lon: number }
  | { kind: 'country'; country: string }
  | { kind: 'choice'; index: number }
  | { kind: 'tap'; lat: number; lon: number }
  | { kind: 'higherLower'; higher: boolean };

/** A generated round. The answer lives here; it stays on the server. */
export interface Round {
  minigameId: string;
  seed: string;
  clue: Clue;
  /** Opaque key the client uses to request the image; reveals nothing about the clue. */
  mediaKey: string;
}

/** What a player sees before the reveal. No coordinates, no ids, no source URLs. */
export interface PublicClue {
  minigameId: string;
  inputKind: InputKind;
  durationMs: number;
  mediaKey: string;
  prompt: string;
}

/** How a bot's skill turns into behaviour; the persona-to-skill mapping lives in apps/bots. */
export interface BotSkill {
  /** Probability of naming the right country. */
  pCountry: number;
  /** Median error distance in km when the country is right. */
  medianKm: number;
  /** Log-normal sigma of the distance error (heavier tail when larger). */
  sigmaLog: number;
  /** Draws a wrong country for the truth, from the confusion matrix. */
  confuse(truth: string, rng: Rng): string;
}

export interface BotPolicy {
  /** The bot's guess for a round, given its skill. Uses the answer: only ever runs for authenticated bots. */
  guess(round: Round, skill: BotSkill, rng: Rng): Guess;
}

export interface Minigame {
  id: string;
  durationMs: number;
  inputKind: InputKind;
  generate(seed: number | string, difficulty: number, cluePool: readonly Clue[]): Round;
  clientView(round: Round): PublicClue;
  /** 0-5000, deterministic. */
  score(round: Round, guess: Guess, elapsedMs: number): number;
  bot: BotPolicy;
}
