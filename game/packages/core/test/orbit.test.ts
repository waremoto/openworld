import { describe, expect, it } from 'vitest';
import { groundTrack, haversineKm, headingAt, parseElements, propagate } from '../src/index.ts';

const ISS1 = '1 25544U 98067A   26347.83891784  .00004977  00000+0  95561-4 0  9996';
const ISS2 = '2 25544  51.6312 130.9590 0007120 126.1271 234.0378 15.49864811599600';
const el = parseElements(ISS1, ISS2);
const MIN = 60_000;

describe('orbit propagator', () => {
  it('reads the epoch and the elements of a two-line set, and refuses garbage', () => {
    expect(new Date(el.epochMs).toISOString()).toBe('2026-12-13T20:08:02.501Z');
    expect(el).toMatchObject({ inclination: 51.6312, raan: 130.959, eccentricity: 0.000712, meanMotion: 15.49864811 });
    expect(() => parseElements('nope', 'nope')).toThrow();
    expect(() => parseElements(ISS1.replace('26347.83891784', 'xxxxx.xxxxxxxx'), ISS2)).toThrow();
  });

  // Reference points come from SGP4 (satellite.js 6) on the same element set.
  it.each([
    [0, 0.0, 106.43],
    [95, 6.56, 87.48],
    [1200, -21.17, 143.72],
  ])('stays within 40 km of SGP4 %i minutes after the epoch', (minutes, lat, lon) => {
    const p = propagate(el, el.epochMs + minutes * MIN);
    expect(haversineKm(p.lat, p.lon, lat, lon)).toBeLessThan(40);
    expect(p.altKm).toBeGreaterThan(380);
    expect(p.altKm).toBeLessThan(450);
  });

  it('never goes beyond its inclination and is periodic in about 93 minutes', () => {
    let maxLat = 0;
    for (let m = 0; m < 200; m += 2) maxLat = Math.max(maxLat, Math.abs(propagate(el, el.epochMs + m * MIN).lat));
    expect(maxLat).toBeGreaterThan(51);
    expect(maxLat).toBeLessThanOrEqual(51.9);
    const a = propagate(el, el.epochMs);
    const b = propagate(el, el.epochMs + 92.9 * MIN);
    expect(Math.abs(a.lat - b.lat)).toBeLessThan(1);
  });

  it('builds a ground track at a fixed step, and the heading follows the track', () => {
    const track = groundTrack(el, el.epochMs, el.epochMs + 10 * MIN, 30);
    expect(track).toHaveLength(21);
    expect(haversineKm(track[0]![0], track[0]![1], track[1]![0], track[1]![1])).toBeGreaterThan(150);
    expect(haversineKm(track[0]![0], track[0]![1], track[1]![0], track[1]![1])).toBeLessThan(260);
    // the ISS leaves the ascending node heading north-east
    const h = headingAt(el, el.epochMs);
    expect(h).toBeGreaterThan(20);
    expect(h).toBeLessThan(80);
  });

  it('is deterministic', () => {
    expect(propagate(el, el.epochMs + 5 * MIN)).toEqual(propagate(el, el.epochMs + 5 * MIN));
  });
});
