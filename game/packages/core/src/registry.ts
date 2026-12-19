import { classic } from './classic.ts';
import { countryRush } from './country.ts';
import { orbitDrop } from './orbit-drop.ts';
import type { Clue, Minigame, Round } from './types.ts';

const MINIGAMES = new Map<string, Minigame>([
  [classic.id, classic],
  [countryRush.id, countryRush],
  [orbitDrop.id, orbitDrop],
]);

export function getMinigame(id: string): Minigame | undefined {
  return MINIGAMES.get(id);
}

export function listMinigames(): Minigame[] {
  return [...MINIGAMES.values()];
}

/**
 * A match is a playlist: round i names its own minigame and draws from the pool with seed `${seed}:${i}`; a clue never
 * repeats within the match. Classic is a playlist of five equal rounds.
 */
export function generatePlaylist(
  playlist: readonly (string | Minigame)[],
  seed: string,
  difficulty: number,
  pool: readonly Clue[],
): Round[] {
  const used = new Set<string>();
  const out: Round[] = [];
  playlist.forEach((entry, i) => {
    const minigame = typeof entry === 'string' ? getMinigame(entry) : entry;
    if (!minigame) throw new Error(`unknown minigame "${String(entry)}"`);
    const remaining = pool.filter((c) => !used.has(c.id));
    const round = minigame.generate(`${seed}:${i}`, difficulty, remaining);
    used.add(round.clue.id);
    out.push(round);
  });
  return out;
}

/** Seeded match generation of `rounds` rounds of one minigame: a playlist of equal rounds. */
export function generateMatch(
  minigame: Minigame,
  seed: string,
  difficulty: number,
  pool: readonly Clue[],
  rounds: number,
): Round[] {
  const usable = pool.filter((c) => c.kind === minigame.clueKind);
  if (usable.length < rounds) throw new Error(`clue pool of ${usable.length} cannot fill ${rounds} rounds`);
  return generatePlaylist(Array.from({ length: rounds }, () => minigame), seed, difficulty, pool);
}
