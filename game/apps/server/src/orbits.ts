import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseElements } from '@openworld/core';
import type { TrackClue } from '@openworld/core';
import type { OrbitsResponse } from '@openworld/proto';

/**
 * The element sets the server holds, frozen from CelesTrak. `drop` is the private pool Orbit Drop draws from and is
 * never sent anywhere; `home` is what the home screen draws, and is disjoint from `drop`.
 */
export interface LoadedOrbits {
  drop: TrackClue[];
  home: OrbitsResponse['satellites'];
  attribution: string;
}

export const FIXTURE_ORBITS_FILE = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'orbits.json');

interface Stored {
  attribution: string;
  drop: { id: string; name: string; catalogNumber: number; line1: string; line2: string }[];
  home: { id: string; name: string; catalogNumber: number; line1: string; line2: string }[];
}

export function loadOrbits(file: string = FIXTURE_ORBITS_FILE): LoadedOrbits {
  const stored = JSON.parse(readFileSync(file, 'utf8')) as Stored;
  const drop: TrackClue[] = stored.drop.map((s) => {
    parseElements(s.line1, s.line2);
    return { kind: 'track', id: s.id, name: s.name, catalogNumber: s.catalogNumber, line1: s.line1, line2: s.line2, licence: 'public data', attribution: stored.attribution };
  });
  const dropped = new Set(drop.map((s) => s.catalogNumber));
  const overlap = stored.home.filter((s) => dropped.has(s.catalogNumber));
  if (overlap.length > 0) throw new Error(`home satellites also in the Orbit Drop pool: ${overlap.map((s) => s.name).join(', ')}`);
  if (drop.length === 0) throw new Error(`no Orbit Drop satellites in ${file}`);
  return { drop, home: stored.home.map(({ id, name, line1, line2 }) => ({ id, name, line1, line2 })), attribution: stored.attribution };
}
