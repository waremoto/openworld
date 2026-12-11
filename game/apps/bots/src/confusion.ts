import { COUNTRIES, countryByCode, hashString } from '@openworld/core';
import type { Rng } from '@openworld/core';

export type Confuse = (truth: string, rng: Rng) => string;

/** Pairs people really mix up, seeded from intuition; replace with human guess logs once there are some (plan section 4). */
const LOOKALIKES: [string, string][] = [
  ['PT', 'ES'], ['ES', 'PT'], ['RU', 'UA'], ['UA', 'RU'], ['BY', 'RU'], ['AT', 'DE'], ['DE', 'AT'], ['CH', 'DE'], ['CH', 'AT'],
  ['BE', 'NL'], ['NL', 'BE'], ['DK', 'SE'], ['SE', 'NO'], ['NO', 'SE'], ['FI', 'SE'], ['SE', 'FI'], ['CZ', 'SK'], ['SK', 'CZ'],
  ['PL', 'CZ'], ['IE', 'GB'], ['GB', 'IE'], ['NZ', 'AU'], ['AU', 'NZ'], ['CA', 'US'], ['US', 'CA'], ['AR', 'CL'], ['CL', 'AR'],
  ['UY', 'AR'], ['CO', 'VE'], ['VE', 'CO'], ['ID', 'MY'], ['MY', 'ID'], ['TH', 'VN'], ['VN', 'TH'], ['KR', 'JP'], ['JP', 'KR'],
  ['IN', 'PK'], ['PK', 'IN'], ['FR', 'BE'], ['BE', 'FR'], ['IT', 'ES'], ['TR', 'GR'], ['GR', 'TR'], ['MX', 'US'],
];
const LOOKALIKE_WEIGHT = 30;
const SAME_SUBREGION_WEIGHT = 1.5;
const SAME_CONTINENT_WEIGHT = 0.25;
const ELSEWHERE_WEIGHT = 0.02;

/** Seeded jitter in [0.7, 1.3] so each seed gives a slightly different matrix. */
const jitter = (seed: string, truth: string, other: string): number => 0.7 + 0.6 * (hashString(`${seed}|${truth}|${other}`) / 4294967296);

/** One row of the matrix: the weight of every wrong country for a true country. */
export function confusionWeights(seed: string, truth: string): [string, number][] {
  const t = countryByCode(truth);
  return COUNTRIES.filter((c) => c.code !== truth).map((c) => {
    let w = ELSEWHERE_WEIGHT;
    if (LOOKALIKES.some(([a, b]) => a === truth && b === c.code)) w = LOOKALIKE_WEIGHT;
    else if (t && c.subregion === t.subregion) w = SAME_SUBREGION_WEIGHT;
    else if (t && c.continent === t.continent) w = SAME_CONTINENT_WEIGHT;
    return [c.code, w * jitter(seed, truth, c.code)];
  });
}

/** A seeded draw of a wrong country for the true one. */
export function createConfusion(seed: string): Confuse {
  const rows = new Map<string, { codes: string[]; cumulative: number[] }>();
  return (truth, rng) => {
    let row = rows.get(truth);
    if (!row) {
      const weights = confusionWeights(seed, truth);
      const cumulative: number[] = [];
      let sum = 0;
      for (const [, w] of weights) cumulative.push((sum += w));
      row = { codes: weights.map(([c]) => c), cumulative };
      rows.set(truth, row);
    }
    const x = rng.next() * row.cumulative[row.cumulative.length - 1]!;
    const i = row.cumulative.findIndex((c) => x < c);
    return row.codes[i < 0 ? row.codes.length - 1 : i]!;
  };
}
