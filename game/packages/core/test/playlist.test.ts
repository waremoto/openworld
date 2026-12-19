import { describe, expect, it } from 'vitest';
import { classic, countryRush, createRng, generatePlaylist, getMinigame, orbitDrop } from '../src/index.ts';
import type { Clue, Guess, Round, TrackClue } from '../src/index.ts';
import { testPool } from './pool.ts';

const track = (id: string, line1: string, line2: string): TrackClue => ({
  kind: 'track', id, name: id, catalogNumber: Number(line1.slice(2, 7)), line1, line2, licence: 'public', attribution: 'CelesTrak',
});
const pool: Clue[] = [
  ...testPool(20),
  track('iss', '1 25544U 98067A   26347.83891784  .00004977  00000+0  95561-4 0  9996', '2 25544  51.6312 130.9590 0007120 126.1271 234.0378 15.49864811599600'),
  track('terra', '1 25994U 99068A   26347.50240463  .00000197  00000+0  52476-4 0  9998', '2 25994  98.0409  23.5601 0001286  87.8470 272.2884 14.57110528410203'),
];
const PLAYLIST = ['classic', 'country', 'orbit', 'classic', 'orbit', 'country'];

/** A guess that is right for the round's answer. */
function perfect(round: Round): Guess {
  const a = round.answer;
  if (a.kind === 'place') return { kind: 'pin', lat: a.lat, lon: a.lon };
  if (a.kind === 'country') return { kind: 'country', country: a.country };
  throw new Error('no such answer in this match');
}

describe('a match is a playlist', () => {
  it('every round names its own minigame and is drawn from the clues that minigame knows', () => {
    const rounds = generatePlaylist(PLAYLIST, 'mix', 0.5, pool);
    expect(rounds.map((r) => r.minigameId)).toEqual(PLAYLIST);
    expect(rounds.map((r) => r.clue.kind)).toEqual(['image', 'image', 'track', 'image', 'track', 'image']);
    expect(new Set(rounds.map((r) => r.clue.id)).size).toBe(PLAYLIST.length);
    expect(generatePlaylist(PLAYLIST, 'mix', 0.5, pool)).toEqual(rounds);
  });

  it('a mixed match finishes with the right score for every round and the right total', () => {
    const rounds = generatePlaylist(PLAYLIST, 'mix-score', 0.5, pool);
    const rng = createRng('mix-bot');
    let perfectTotal = 0;
    let worstTotal = 0;
    for (const round of rounds) {
      const game = getMinigame(round.minigameId)!;
      const best = game.score(round, perfect(round), 1000);
      expect(best, round.minigameId).toBe(5000);
      perfectTotal += best;
      const miss: Guess = game.inputKind === 'country' ? { kind: 'country', country: 'ZZ' } : { kind: 'pin', lat: 0, lon: 0 };
      if (game.inputKind === 'pin' && round.answer.kind === 'place') {
        const far = { kind: 'pin' as const, lat: -round.answer.lat, lon: round.answer.lon > 0 ? round.answer.lon - 180 : round.answer.lon + 180 };
        const s = game.score(round, far, 0);
        expect(s).toBeLessThan(5);
        worstTotal += s;
      } else {
        expect(game.score(round, miss, 0)).toBe(0);
      }
      // a bot of known skill scores within the range for this minigame
      const botGuess = game.bot.guess(round, { pCountry: 0.5, medianKm: 300, sigmaLog: 0.6, confuse: () => 'FR' }, rng);
      const s = game.score(round, botGuess, 0);
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThanOrEqual(5000);
    }
    expect(perfectTotal).toBe(5000 * PLAYLIST.length);
    expect(worstTotal).toBeLessThan(5 * PLAYLIST.length);
  });

  it('Classic and Country Rush keep their scoring: 1/e scale of 1492.7 km and all or nothing', () => {
    const [c] = generatePlaylist(['classic'], 'scale', 0.5, pool);
    const a = c!.answer;
    if (a.kind !== 'place') throw new Error('place');
    // 1492.7 km north is about 13.42 degrees of latitude
    const lat = Math.max(-90, a.lat - 13.4236);
    expect(classic.score(c!, { kind: 'pin', lat, lon: a.lon }, 0)).toBeGreaterThan(1800);
    expect(classic.score(c!, { kind: 'pin', lat, lon: a.lon }, 0)).toBeLessThan(1880);
    const [r] = generatePlaylist(['country'], 'scale', 0.5, pool);
    expect(countryRush.score(r!, perfect(r!), 0)).toBe(5000);
  });

  it('refuses an unknown minigame and a playlist the pool cannot fill', () => {
    expect(() => generatePlaylist(['nope'], 's', 0.5, pool)).toThrow(/unknown minigame/);
    expect(() => generatePlaylist(['orbit', 'orbit', 'orbit'], 's', 0.5, pool)).toThrow();
    expect(orbitDrop.clueKind).toBe('track');
  });
});
