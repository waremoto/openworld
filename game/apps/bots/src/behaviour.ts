import type { Rng } from '@openworld/core';
import type { Persona } from './persona.ts';

const MEDIAN_THINK_MS = { 'fast-reckless': 5_000, 'slow-careful': 15_000 } as const;
const THINK_SIGMA = 0.5;

/** Log-normal thinking time: a fast, reckless bot decides in about 5 s, a slow, careful one in about 15 s. */
export function thinkTimeMs(persona: Persona, rng: Rng): number {
  return Math.round(MEDIAN_THINK_MS[persona.style] * Math.exp(THINK_SIGMA * rng.normal()));
}
