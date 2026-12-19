import { countryByCode } from './countries.ts';
import { destinationPoint, haversineKm } from './geo.ts';
import { createRng, opaqueKey } from './rng.ts';
import type { BotSkill, Clue, Guess, ImageClue, Minigame, Round } from './types.ts';
import type { Rng } from './rng.ts';

/** Distance at which a pin still scores about 37% (1/e) of the maximum, on the whole-world scale. */
const SCALE_KM = 1492.7;
const MAX_SCORE = 5000;

/** Picks the clue of one kind nearest the requested difficulty (with seeded jitter), by the same draw for every kind. */
export function pickClue<K extends Clue['kind']>(minigameId: string, seed: number | string, difficulty: number, pool: readonly Clue[], kind: K): Extract<Clue, { kind: K }> {
  const candidates = pool.filter((c): c is Extract<Clue, { kind: K }> => c.kind === kind);
  if (candidates.length === 0) throw new Error(`no ${kind} clue in the pool`);
  const rng = createRng(`${minigameId}|${seed}`);
  let best: Extract<Clue, { kind: K }> | undefined;
  let bestKey = Infinity;
  for (const clue of candidates) {
    const key = Math.abs((clue.difficulty ?? 0.5) - difficulty) + rng.next() * 0.5;
    if (key < bestKey) {
      bestKey = key;
      best = clue;
    }
  }
  return best!;
}

/** An image round: the answer is where the photograph was taken, the key to fetch it is opaque. */
export function makeRound(minigameId: string, seed: number | string, difficulty: number, pool: readonly Clue[]): Round {
  const clue: ImageClue = pickClue(minigameId, seed, difficulty, pool, 'image');
  return {
    minigameId,
    seed: String(seed),
    clue,
    mediaKey: opaqueKey(minigameId, String(seed), clue.id),
    answer: { kind: 'place', lat: clue.lat, lon: clue.lon, country: clue.country },
    credit: { licence: clue.licence, attribution: clue.attribution },
  };
}

/** Log-normal distance in km with the given median, random bearing, around a point. */
export function scatter(lat: number, lon: number, medianKm: number, sigmaLog: number, rng: Rng): { lat: number; lon: number } {
  const km = medianKm * Math.exp(sigmaLog * rng.normal());
  return destinationPoint(lat, lon, rng.next() * 360, Math.min(km, 20_000));
}

function pinScore(round: Round, guess: Guess): number {
  return placeScore(round, guess, SCALE_KM);
}

/** Pin scoring: 5000 at the answer, falling off with great-circle distance on the given scale (km). */
export function placeScore(round: Round, guess: Guess, scaleKm: number): number {
  if (guess.kind !== 'pin' || round.answer.kind !== 'place') return 0;
  if (!Number.isFinite(guess.lat) || !Number.isFinite(guess.lon)) return 0;
  const km = haversineKm(round.answer.lat, round.answer.lon, guess.lat, guess.lon);
  const score = Math.round(MAX_SCORE * Math.exp(-km / scaleKm));
  return Math.max(0, Math.min(MAX_SCORE, score));
}

export const classic: Minigame = {
  id: 'classic',
  durationMs: 60_000,
  inputKind: 'pin',
  clueKind: 'image',
  generate(seed, difficulty, cluePool) {
    return makeRound('classic', seed, difficulty, cluePool);
  },
  clientView(round) {
    return {
      kind: 'image',
      minigameId: 'classic',
      inputKind: 'pin',
      durationMs: 60_000,
      mediaKey: round.mediaKey,
      prompt: 'Where in the world is this?',
    };
  },
  score(round, guess) {
    return pinScore(round, guess);
  },
  bot: {
    guess(round, skill: BotSkill, rng) {
      const truth = round.answer;
      if (truth.kind !== 'place') throw new Error('Classic needs a place answer');
      if (rng.next() < skill.pCountry) {
        return { kind: 'pin', ...scatter(truth.lat, truth.lon, skill.medianKm, skill.sigmaLog, rng) };
      }
      const wrong = countryByCode(skill.confuse(truth.country ?? '', rng));
      const base = wrong ?? truth;
      return { kind: 'pin', ...scatter(base.lat, base.lon, skill.medianKm, skill.sigmaLog, rng) };
    },
  },
};
