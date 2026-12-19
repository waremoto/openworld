import type { Minigame } from './types.ts';
import { makeRound } from './classic.ts';

export const countryRush: Minigame = {
  id: 'country',
  durationMs: 15_000,
  inputKind: 'country',
  clueKind: 'image',
  generate(seed, difficulty, cluePool) {
    const round = makeRound('country', seed, difficulty, cluePool);
    const country = round.answer.kind === 'place' ? (round.answer.country ?? '') : '';
    return { ...round, answer: { kind: 'country', country } };
  },
  clientView(round) {
    return { kind: 'image', minigameId: 'country', inputKind: 'country', durationMs: 15_000, mediaKey: round.mediaKey, prompt: 'Which country is this?' };
  },
  score(round, guess) {
    return guess.kind === 'country' && round.answer.kind === 'country' && guess.country === round.answer.country ? 5000 : 0;
  },
  bot: {
    guess(round, skill, rng) {
      const truth = round.answer.kind === 'country' ? round.answer.country : '';
      return { kind: 'country', country: rng.next() < skill.pCountry ? truth : skill.confuse(truth, rng) };
    },
  },
};
