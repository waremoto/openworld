import { countryByCode } from './countries.ts';
import { destinationPoint, haversineKm } from './geo.ts';
import { createRng, opaqueKey } from './rng.ts';
import type { BotSkill, Clue, Guess, Minigame, Round } from './types.ts';
import type { Rng } from './rng.ts';

/** Distance at which a pin still scores about 37% (1/e) of the maximum, on the whole-world scale. */
const SCALE_KM = 1492.7;
const MAX_SCORE = 5000;

/** Picks a clue near the requested difficulty (with seeded jitter) and gives the round an opaque media key. */
export function makeRound(minigameId: string, seed: number | string, difficulty: number, pool: readonly Clue[]): Round {
  if (pool.length === 0) throw new Error('empty clue pool');
  const rng = createRng(`${minigameId}|${seed}`);
  let best: Clue | undefined;
  let bestKey = Infinity;
  for (const clue of pool) {
    const key = Math.abs((clue.difficulty ?? 0.5) - difficulty) + rng.next() * 0.5;
    if (key < bestKey) {
      bestKey = key;
      best = clue;
    }
  }
  const clue = best!;
  return { minigameId, seed: String(seed), clue, mediaKey: opaqueKey(minigameId, String(seed), clue.id) };
}

/** Log-normal distance in km with the given median, random bearing, around a point. */
export function scatter(lat: number, lon: number, medianKm: number, sigmaLog: number, rng: Rng): { lat: number; lon: number } {
  const km = medianKm * Math.exp(sigmaLog * rng.normal());
  return destinationPoint(lat, lon, rng.next() * 360, Math.min(km, 20_000));
}

function pinScore(round: Round, guess: Guess): number {
  if (guess.kind !== 'pin') return 0;
  if (!Number.isFinite(guess.lat) || !Number.isFinite(guess.lon)) return 0;
  const km = haversineKm(round.clue.lat, round.clue.lon, guess.lat, guess.lon);
  const score = Math.round(MAX_SCORE * Math.exp(-km / SCALE_KM));
  return Math.max(0, Math.min(MAX_SCORE, score));
}

export const classic: Minigame = {
  id: 'classic',
  durationMs: 60_000,
  inputKind: 'pin',
  generate(seed, difficulty, cluePool) {
    return makeRound('classic', seed, difficulty, cluePool);
  },
  clientView(round) {
    return {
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
      const { clue } = round;
      if (rng.next() < skill.pCountry) {
        return { kind: 'pin', ...scatter(clue.lat, clue.lon, skill.medianKm, skill.sigmaLog, rng) };
      }
      const wrong = countryByCode(skill.confuse(clue.country, rng));
      const base = wrong ?? { lat: clue.lat, lon: clue.lon };
      return { kind: 'pin', ...scatter(base.lat, base.lon, skill.medianKm, skill.sigmaLog, rng) };
    },
  },
};
