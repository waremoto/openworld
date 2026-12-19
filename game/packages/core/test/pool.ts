import type { ImageClue } from '../src/index.ts';
import { COUNTRIES } from '../src/countries.ts';

/** A deterministic synthetic pool: one clue per country, positioned at the country centroid. */
export function testPool(n: number): ImageClue[] {
  return COUNTRIES.slice(0, n).map((c, i) => ({
    kind: 'image' as const,
    id: `clue-${c.code}-${i}`,
    lat: c.lat,
    lon: c.lon,
    country: c.code,
    image: `img-${i}.jpg`,
    licence: 'CC-BY-SA-4.0',
    attribution: 'test fixture',
    difficulty: (i % 10) / 10,
  }));
}
