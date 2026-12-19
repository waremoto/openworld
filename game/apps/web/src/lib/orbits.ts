import { parseElements, propagate } from '@openworld/core';
import type { Elements } from '@openworld/core';
import { OrbitsResponseSchema } from '@openworld/proto';
import type { OrbitsResponse } from '@openworld/proto';

export interface HomeSatellite {
  id: string;
  name: string;
  elements: Elements;
}

export interface Mark {
  id: string;
  lat: number;
  lon: number;
  altKm: number;
  highlight: boolean;
}

/** Reads the element sets the server sent for the home screen; one that does not parse is left out. */
export function readSatellites(response: OrbitsResponse): HomeSatellite[] {
  const out: HomeSatellite[] = [];
  for (const s of response.satellites) {
    try {
      out.push({ id: s.id, name: s.name, elements: parseElements(s.line1, s.line2) });
    } catch {
      // a bad element set is skipped
    }
  }
  return out;
}

/** Where every satellite is over the ground at a UTC instant. The space station is drawn larger. */
export function marksAt(sats: readonly HomeSatellite[], ms: number): Mark[] {
  return sats.map((s) => {
    const p = propagate(s.elements, ms);
    return { id: s.id, lat: p.lat, lon: p.lon, altKm: p.altKm, highlight: /ZARYA/i.test(s.name) };
  });
}

/** The ground track of one satellite over its next revolution, with altitude, for an orbit line. */
export function orbitLine(sat: HomeSatellite, ms: number): [number, number, number][] {
  const period = 86_400_000 / sat.elements.meanMotion;
  const out: [number, number, number][] = [];
  for (let t = 0; t <= period; t += period / 120) {
    const p = propagate(sat.elements, ms + t);
    out.push([p.lat, p.lon, p.altKm]);
  }
  return out;
}


/** The home screen's one fetch: element sets from the game's own server. */
export async function fetchSatellites(fetcher: typeof fetch = fetch): Promise<HomeSatellite[]> {
  const res = await fetcher('/api/orbits');
  if (!res.ok) return [];
  return readSatellites(OrbitsResponseSchema.parse(await res.json()));
}
