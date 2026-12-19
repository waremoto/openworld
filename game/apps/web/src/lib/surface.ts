import type { LatLon } from '@openworld/core';

/** Where the browser finds Cesium's files and the self-hosted pictures of the planet. */
export const CESIUM_BASE = '/cesium/';
export const BASEMAP_BASE = '/basemap/';
/** The descent's length: the camera flies from the player's pin to the answer. */
export const DESCENT_SECONDS = 3.6;

export interface Point {
  lat: number;
  lon: number;
}

/** What a guess surface is shown at the reveal. */
export interface Reveal {
  guess: Point | null;
  answer: Point;
  /** Where a moving answer went. */
  path?: readonly LatLon[];
  reduced: boolean;
}

/** The two guess surfaces speak this: one pin message out, and the same few calls in. */
export interface SurfaceApi {
  clearPin(): void;
  setTrack(points: readonly LatLon[] | null): void;
  reveal(reveal: Reveal): Promise<void>;
  skip(): void;
  clearReveal(): void;
  centre(): Point | null;
}

const rad = (d: number): number => (d * Math.PI) / 180;
const deg = (r: number): number => (r * 180) / Math.PI;

/** Points on the great circle from a to b, for drawing an arc on a map. */
export function arcPoints(a: Point, b: Point, steps = 48): [number, number][] {
  const v = (p: Point): [number, number, number] => [Math.cos(rad(p.lat)) * Math.cos(rad(p.lon)), Math.cos(rad(p.lat)) * Math.sin(rad(p.lon)), Math.sin(rad(p.lat))];
  const [x1, y1, z1] = v(a);
  const [x2, y2, z2] = v(b);
  const omega = Math.acos(Math.min(1, Math.max(-1, x1 * x2 + y1 * y2 + z1 * z2)));
  const out: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const s = Math.sin(omega);
    const k1 = omega < 1e-6 ? 1 - f : Math.sin((1 - f) * omega) / s;
    const k2 = omega < 1e-6 ? f : Math.sin(f * omega) / s;
    const x = k1 * x1 + k2 * x2;
    const y = k1 * y1 + k2 * y2;
    const z = k1 * z1 + k2 * z2;
    out.push([deg(Math.atan2(y, x)), deg(Math.atan2(z, Math.hypot(x, y)))]);
  }
  return out;
}
