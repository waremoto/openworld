/** Elo bands the simulation plays, each with the mean round score (0-5000) a bot of that Elo should reach. */
export interface Band {
  elo: number;
  targetMeanScore: number;
}

/**
 * Targets were set by a calibration run of 2000 matches against the 52-clue fixture pool (two seeds agree within
 * 1%); recalibrate them when the pool or the error model changes, and when real human guess logs exist.
 */
export const BANDS: readonly Band[] = [
  { elo: 1000, targetMeanScore: 1800 },
  { elo: 1500, targetMeanScore: 3050 },
  { elo: 2000, targetMeanScore: 4100 },
];

/** The Elo-1500 band must land within this fraction of its target (plan section 6, phase 1 exit check). */
export const TOLERANCE = 0.1;

export function withinTolerance(actual: number, target: number): boolean {
  return Math.abs(actual - target) <= TOLERANCE * target;
}
