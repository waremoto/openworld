import type { Rng } from './rng.ts';

export type InputKind = 'pin' | 'choice' | 'country' | 'side';

export type LatLon = readonly [lat: number, lon: number];

/** One image of the clue pool: a photograph taken at a known place. Server-side only. */
export interface ImageClue {
  kind: 'image';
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

/** One satellite of the orbit pool: a frozen element set (two-line format). Server-side only. */
export interface TrackClue {
  kind: 'track';
  id: string;
  name: string;
  catalogNumber: number;
  line1: string;
  line2: string;
  licence: string;
  attribution: string;
  difficulty?: number;
}

/** What a minigame draws its rounds from. Tagged on `kind`; a minigame takes the kinds it knows. */
export type Clue = ImageClue | TrackClue;

/** What the truth of a round is. Not every answer has coordinates. */
export type Answer =
  | {
      kind: 'place';
      lat: number;
      lon: number;
      country?: string;
      /** Bearing of travel at the answer, for answers on a moving path. */
      headingDeg?: number;
      /** Where the thing went, after the reveal. */
      path?: LatLon[];
    }
  | { kind: 'country'; country: string }
  | { kind: 'choice'; index: number }
  | { kind: 'side'; side: 'a' | 'b' };

export type Guess =
  | { kind: 'pin'; lat: number; lon: number }
  | { kind: 'country'; country: string }
  | { kind: 'choice'; index: number }
  | { kind: 'side'; side: 'a' | 'b' };

/** The recent ground track of a satellite and how far ahead to guess. The true time is not part of it. */
export interface TrackView {
  points: LatLon[];
  aheadMin: number;
}

/** A generated round. The answer lives here; it stays on the server. */
export interface Round {
  minigameId: string;
  seed: string;
  clue: Clue;
  /** Opaque key the client uses to request the image; reveals nothing about the clue. */
  mediaKey: string;
  answer: Answer;
  /** Where the clue came from, shown after the reveal. */
  credit: { licence: string; attribution: string };
  /** Shown after the reveal only: what the answer is called (the satellite's name). */
  label?: string;
  /** Only for track games: the drawn past, public before the reveal. */
  track?: TrackView;
}

interface PublicBase {
  minigameId: string;
  inputKind: InputKind;
  durationMs: number;
  prompt: string;
}

/** What a player sees before the reveal. No coordinates of the answer, no ids, no source URLs. */
export type PublicClue =
  | (PublicBase & { kind: 'image'; mediaKey: string })
  | (PublicBase & { kind: 'track'; points: LatLon[]; aheadMin: number });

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
  /** The kind of clue this minigame draws its rounds from. */
  clueKind: Clue['kind'];
  /** Draws a round from the pool; takes the clues of the kinds it knows and ignores the rest. */
  generate(seed: number | string, difficulty: number, cluePool: readonly Clue[]): Round;
  clientView(round: Round): PublicClue;
  /** 0-5000, deterministic. */
  score(round: Round, guess: Guess, elapsedMs: number): number;
  bot: BotPolicy;
}
