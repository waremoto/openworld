import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Clue } from '@openworld/core';
import { countryAt } from './countries-lookup.ts';
import type { CountryIndex } from './countries-lookup.ts';
import { reencode } from './image.ts';
import type { Candidate } from './panoramax.ts';

/** A pool record: the core `Clue` plus provenance that never leaves the server. */
export interface PoolEntry extends Clue {
  source: { name: 'panoramax'; url: string; sourceId: string };
}

export interface BuildOptions {
  candidates: Candidate[];
  fetchImage: (url: string) => Promise<Uint8Array>;
  outDir: string;
  countries: CountryIndex;
  /** Number the first clue from here (default 1). */
  startIndex?: number;
}

/** Deterministic spread in [0.2, 0.8] until offline vision-LLM difficulty labels exist (plan section 4, point 5). */
function placeholderDifficulty(id: string): number {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return Math.round((0.2 + (h % 7) * 0.1) * 100) / 100;
}

export async function buildPool(options: BuildOptions): Promise<PoolEntry[]> {
  const imagesDir = join(options.outDir, 'images');
  mkdirSync(imagesDir, { recursive: true });
  const entries: PoolEntry[] = [];
  let n = options.startIndex ?? 1;
  for (const c of options.candidates) {
    const country = countryAt(options.countries, c.lat, c.lon);
    if (!country) continue;
    const id = `c${String(n).padStart(3, '0')}`;
    let jpeg: Uint8Array;
    try {
      jpeg = await reencode(await options.fetchImage(c.imageUrl));
    } catch (error) {
      console.warn(`skipping ${c.sourceId}: ${(error as Error).message}`);
      continue;
    }
    writeFileSync(join(imagesDir, `${id}.jpg`), jpeg);
    entries.push({
      id,
      lat: c.lat,
      lon: c.lon,
      country,
      image: `${id}.jpg`,
      licence: c.licence,
      attribution: c.attribution,
      difficulty: placeholderDifficulty(id),
      source: { name: 'panoramax', url: c.sourceUrl, sourceId: c.sourceId },
    });
    n++;
  }
  writeFileSync(join(options.outDir, 'pool.json'), JSON.stringify(entries, null, 2) + '\n');
  return entries;
}

export function loadPool(dir: string): PoolEntry[] {
  return JSON.parse(readFileSync(join(dir, 'pool.json'), 'utf8')) as PoolEntry[];
}
