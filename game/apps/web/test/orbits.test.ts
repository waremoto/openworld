import { describe, expect, it } from 'vitest';
import { fetchSatellites, marksAt, orbitLine, readSatellites } from '../src/lib/orbits.ts';

const iss = { id: 'h1', name: 'ISS (ZARYA)', line1: '1 25544U 98067A   26347.83891784  .00004977  00000+0  95561-4 0  9996', line2: '2 25544  51.6312 130.9590 0007120 126.1271 234.0378 15.49864811599600' };
const bad = { id: 'h2', name: 'BROKEN', line1: '1 xxxxxU 98067A   2634x.83891784  .00004977  00000+0  95561-4 0  9996', line2: iss.line2 };

describe('satellites on the home screen', () => {
  it('reads element sets from the server and leaves out one that does not parse', () => {
    const sats = readSatellites({ satellites: [iss, bad] });
    expect(sats.map((s) => s.id)).toEqual(['h1']);
  });

  it('puts each satellite over the ground, moving, and the station highlighted', () => {
    const [sat] = readSatellites({ satellites: [iss] });
    const t = sat!.elements.epochMs;
    const a = marksAt([sat!], t)[0]!;
    const b = marksAt([sat!], t + 60_000)[0]!;
    expect(a.highlight).toBe(true);
    expect(Math.abs(a.lat)).toBeLessThanOrEqual(52);
    expect(a.altKm).toBeGreaterThan(380);
    expect(a.lon === b.lon && a.lat === b.lat).toBe(false);
  });

  it('draws one revolution of orbit line', () => {
    const [sat] = readSatellites({ satellites: [iss] });
    const line = orbitLine(sat!, sat!.elements.epochMs);
    expect(line.length).toBeGreaterThan(100);
    expect(Math.max(...line.map((p) => Math.abs(p[0])))).toBeGreaterThan(45);
  });

  it('fetches /api/orbits and gives none when the server says no', async () => {
    const ok = (async () => ({ ok: true, json: async () => ({ satellites: [iss] }) })) as unknown as typeof fetch;
    expect((await fetchSatellites(ok)).map((s) => s.name)).toEqual(['ISS (ZARYA)']);
    const no = (async () => ({ ok: false })) as unknown as typeof fetch;
    expect(await fetchSatellites(no)).toEqual([]);
  });
});
