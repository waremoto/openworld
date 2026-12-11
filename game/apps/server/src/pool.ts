import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Clue } from '@openworld/core';

/** A clue as stored in a pool directory (`pool.json` plus `images/`). Extra provenance fields stay on the server. */
export interface PoolClue extends Clue {
  source?: { name: string; url: string; sourceId: string };
}

export interface LoadedPool {
  dir: string;
  clues: PoolClue[];
}

/** The committed fixture pool, used for tests and local play. */
export const FIXTURE_POOL_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'ingest', 'fixtures', 'pool');

export function loadPool(dir: string = FIXTURE_POOL_DIR): LoadedPool {
  const clues = JSON.parse(readFileSync(join(dir, 'pool.json'), 'utf8')) as PoolClue[];
  if (!Array.isArray(clues) || clues.length === 0) throw new Error(`empty clue pool in ${dir}`);
  return { dir, clues };
}
