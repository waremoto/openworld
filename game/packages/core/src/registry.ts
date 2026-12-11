import { classic } from './classic.ts';
import { countryRush } from './country.ts';
import type { Clue, Minigame, Round } from './types.ts';

const MINIGAMES = new Map<string, Minigame>([
  [classic.id, classic],
  [countryRush.id, countryRush],
]);

export function getMinigame(id: string): Minigame | undefined {
  return MINIGAMES.get(id);
}

export function listMinigames(): Minigame[] {
  return [...MINIGAMES.values()];
}

/** Seeded match generation: round i uses seed `${seed}:${i}` and never repeats a clue within the match. */
export function generateMatch(
  minigame: Minigame,
  seed: string,
  difficulty: number,
  pool: readonly Clue[],
  rounds: number,
): Round[] {
  if (pool.length < rounds) throw new Error(`clue pool of ${pool.length} cannot fill ${rounds} rounds`);
  const used = new Set<string>();
  const out: Round[] = [];
  for (let i = 0; i < rounds; i++) {
    const remaining = pool.filter((c) => !used.has(c.id));
    const round = minigame.generate(`${seed}:${i}`, difficulty, remaining);
    used.add(round.clue.id);
    out.push(round);
  }
  return out;
}
