import type { Minigame } from './types.ts';
import { makeRound } from './classic.ts';

export const countryRush: Minigame = {
  id: 'country',
  durationMs: 15_000,
  inputKind: 'country',
  generate(seed, difficulty, cluePool) {
    return makeRound('country', seed, difficulty, cluePool);
  },
  clientView(round) {
    return { minigameId: 'country', inputKind: 'country', durationMs: 15_000, mediaKey: round.mediaKey, prompt: 'Which country is this?' };
  },
  score(round, guess) {
    return guess.kind === 'country' && guess.country === round.clue.country ? 5000 : 0;
  },
  bot: {
    guess(round, skill, rng) {
      const truth = round.clue.country;
      return { kind: 'country', country: rng.next() < skill.pCountry ? truth : skill.confuse(truth, rng) };
    },
  },
};
