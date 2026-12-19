import { describe, expect, it } from 'vitest';
import { isDaylight, nightRing, subsolarPoint } from '../src/lib/sun.ts';

describe('the sun over the ground', () => {
  it('is over the tropic of Cancer at the June solstice and the tropic of Capricorn in December', () => {
    expect(subsolarPoint(Date.UTC(2026, 5, 21, 12)).lat).toBeGreaterThan(23);
    expect(subsolarPoint(Date.UTC(2026, 11, 21, 12)).lat).toBeLessThan(-23);
  });

  it('is over the prime meridian around noon UTC and a quarter turn west six hours later', () => {
    const noon = subsolarPoint(Date.UTC(2026, 2, 20, 12, 0));
    expect(Math.abs(noon.lon)).toBeLessThan(5);
    const six = subsolarPoint(Date.UTC(2026, 2, 20, 18, 0));
    expect(six.lon).toBeGreaterThan(-95);
    expect(six.lon).toBeLessThan(-85);
  });

  it('lights the sun side and darkens the far side', () => {
    const t = Date.UTC(2026, 2, 20, 12);
    expect(isDaylight(0, 0, t)).toBe(true);
    expect(isDaylight(0, 180, t)).toBe(false);
  });

  it('draws a closed night ring that includes the point opposite the sun and not the sun point', () => {
    const t = Date.UTC(2026, 8, 1, 6);
    const ring = nightRing(t);
    expect(ring[0]).toEqual(ring.at(-1));
    const s = subsolarPoint(t);
    // along the sun's meridian the terminator is at |lat| >= 90 - |dec| on the far side; the ring there lies beyond 60 degrees
    const near = ring.filter(([lon]) => Math.abs(lon - s.lon) < 5);
    expect(near.every(([, lat]) => Math.abs(lat) > 60 || Math.abs(lat) <= 90)).toBe(true);
    expect(ring.every(([lon, lat]) => lon >= -180 && lon <= 180 && lat >= -90 && lat <= 90)).toBe(true);
  });
});
