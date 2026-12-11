import { COUNTRIES, countryByCode, createRng } from '@openworld/core';
import type { BotSkill } from '@openworld/core';
import type { Confuse } from './confusion.ts';

export type Style = 'fast-reckless' | 'slow-careful';

export interface Persona {
  name: string;
  elo: number;
  /** A Natural Earth subregion, e.g. "Western Europe". The bot is better inside it. */
  homeRegion: string;
  style: Style;
  /** 0..1: how much worse the bot plays after two bad rounds in a row. */
  tilt: number;
}

export interface RoundContext {
  clueDifficulty: number;
  clueCountry: string;
  recentScores: number[];
}

/** A round below this score counts as bad for tilt. */
const BAD_ROUND = 1500;

export function isTilted(recentScores: number[]): boolean {
  const last = recentScores.slice(-2);
  return last.length === 2 && last.every((s) => s < BAD_ROUND);
}

const sigmoid = (x: number): number => 1 / (1 + Math.exp(-x));

/**
 * The persona's skill on one round (plan section 4): the chance of the right country depends on Elo and the clue's
 * difficulty, is better near home and worse while tilted; a miss is a log-normal distance whose median shrinks with Elo.
 */
export function skillFor(persona: Persona, ctx: RoundContext, confuse: Confuse): BotSkill {
  const z = (persona.elo - 1500) / 400;
  const zDifficulty = (ctx.clueDifficulty - 0.5) * 2;
  const home = countryByCode(ctx.clueCountry)?.subregion === persona.homeRegion;
  const tilted = isTilted(ctx.recentScores);
  const logit = 0.55 + 1.1 * z - 1.0 * zDifficulty + (home ? 0.7 : 0) - (tilted ? 2 * persona.tilt : 0);
  const medianKm = 450 * Math.exp(-0.8 * z) * (home ? 0.6 : 1) * (tilted ? 1 + persona.tilt : 1);
  return { pCountry: sigmoid(logit), medianKm, sigmaLog: 0.9, confuse };
}

const FIRST = ['Kim', 'Alex', 'Sam', 'Noor', 'Mika', 'Ravi', 'Lena', 'Tomas', 'Aiko', 'Diego', 'Zara', 'Omar', 'Ines', 'Jonas', 'Priya', 'Luca'];
const LAST = ['Vega', 'Ito', 'Okafor', 'Novak', 'Silva', 'Berg', 'Haddad', 'Kowal', 'Rossi', 'Tanaka', 'Mora', 'Lund', 'Cruz', 'Weber', 'Nair', 'Duval'];
const REGIONS = [...new Set(COUNTRIES.map((c) => c.subregion))].sort();

/** A seeded persona at the requested Elo: name, home region, style and tilt come from the seed. */
export function makePersona(elo: number, seed: string): Persona {
  const rng = createRng(`persona|${elo}|${seed}`);
  return {
    name: `${FIRST[rng.int(FIRST.length)]} ${LAST[rng.int(LAST.length)]}`,
    elo,
    homeRegion: REGIONS[rng.int(REGIONS.length)]!,
    style: rng.next() < 0.5 ? 'fast-reckless' : 'slow-careful',
    tilt: Math.round((0.2 + rng.next() * 0.3) * 100) / 100,
  };
}
