import { describe, expect, it } from 'vitest';
import { countryRush, createRng, generateMatch, getMinigame, listMinigames } from '../src/index.ts';
import type { BotSkill } from '../src/index.ts';
import { testPool } from './pool.ts';
import type { Round } from '../src/index.ts';

const countryOf = (round: Round): string => {
  if (round.answer.kind !== 'country') throw new Error('not a country answer');
  return round.answer.country;
};

describe('Country Rush', () => {
  const pool = testPool(30);
  const skill = (pCountry: number): BotSkill => ({
    pCountry,
    medianKm: 100,
    sigmaLog: 0.5,
    confuse: (truth) => (truth === 'FR' ? 'ES' : 'FR'),
  });

  it('the same seed yields the same 5 rounds', () => {
    const a = generateMatch(countryRush, 'cr-seed', 0.4, pool, 5);
    expect(a).toHaveLength(5);
    expect(generateMatch(countryRush, 'cr-seed', 0.4, pool, 5)).toEqual(a);
  });

  it('the right country scores 5000 and a wrong one scores 0', () => {
    const [round] = generateMatch(countryRush, 'cr-score', 0.5, pool, 1);
    const right = countryOf(round!);
    const wrong = right === 'FR' ? 'ES' : 'FR';
    expect(countryRush.score(round!, { kind: 'country', country: right }, 2000)).toBe(5000);
    expect(countryRush.score(round!, { kind: 'country', country: wrong }, 2000)).toBe(0);
    expect(countryRush.score(round!, { kind: 'country', country: 'ZZ' }, 2000)).toBe(0);
    expect(countryRush.score(round!, { kind: 'pin', lat: 0, lon: 0 }, 2000)).toBe(0);
  });

  it('the public clue has the country input kind and no answer', () => {
    const [round] = generateMatch(countryRush, 'cr-view', 0.5, pool, 1);
    const view = countryRush.clientView(round!);
    expect(view.kind).toBe('image');
    expect(view.inputKind).toBe('country');
    expect(JSON.stringify(view)).not.toContain(countryOf(round!));
    expect(JSON.stringify(view)).not.toContain(round!.clue.id);
  });

  it('is registered beside Classic', () => {
    expect(getMinigame('country')).toBe(countryRush);
    expect(listMinigames().map((m) => m.id)).toEqual(expect.arrayContaining(['classic', 'country']));
  });

  it('a bot with certain skill names the right country and one with none names a confusable one', () => {
    const [round] = generateMatch(countryRush, 'cr-bot', 0.5, pool, 1);
    const right = countryRush.bot.guess(round!, skill(1), createRng(1));
    expect(right).toEqual({ kind: 'country', country: countryOf(round!) });
    const wrong = countryRush.bot.guess(round!, skill(0), createRng(1));
    expect(wrong.kind).toBe('country');
    expect((wrong as { country: string }).country).not.toBe(countryOf(round!));
  });
});
