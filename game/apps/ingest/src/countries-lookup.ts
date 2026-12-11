import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Offline country lookup over Natural Earth 110m admin-0 (public domain). */
type Ring = [number, number][];
interface Entry {
  code: string;
  polygons: Ring[][];
  bbox: [number, number, number, number];
}
export type CountryIndex = Entry[];

const DATA = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'data', 'ne_110m_admin_0_countries.geojson');
/** A point this close to a coast (km) still counts as that country. */
const COAST_TOLERANCE_KM = 60;

export function loadCountries(path = DATA): CountryIndex {
  const gj = JSON.parse(readFileSync(path, 'utf8')) as {
    features: { properties: { ISO_A2_EH: string }; geometry: { type: string; coordinates: unknown } }[];
  };
  const out: CountryIndex = [];
  for (const f of gj.features) {
    const code = f.properties.ISO_A2_EH;
    if (!code || code === '-99') continue;
    const polygons = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) as Ring[][];
    let w = 180;
    let s = 90;
    let e = -180;
    let n = -90;
    for (const poly of polygons) {
      for (const [x, y] of poly[0]!) {
        if (x < w) w = x;
        if (x > e) e = x;
        if (y < s) s = y;
        if (y > n) n = y;
      }
    }
    out.push({ code, polygons, bbox: [w, s, e, n] });
  }
  return out;
}

function inRing(ring: Ring, lon: number, lat: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]!;
    const [xj, yj] = ring[j]!;
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function kmBetween(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const r = Math.PI / 180;
  const a = Math.sin(((lat2 - lat1) * r) / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lon2 - lon1) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
}

/** The country containing the point, else the nearest one within the coast tolerance, else null. */
export function countryAt(index: CountryIndex, lat: number, lon: number): string | null {
  for (const c of index) {
    const [w, s, e, n] = c.bbox;
    if (lon < w || lon > e || lat < s || lat > n) continue;
    for (const poly of c.polygons) {
      if (inRing(poly[0]!, lon, lat) && !poly.slice(1).some((hole) => inRing(hole, lon, lat))) return c.code;
    }
  }
  let best: string | null = null;
  let bestKm = COAST_TOLERANCE_KM;
  for (const c of index) {
    for (const poly of c.polygons) {
      for (const [x, y] of poly[0]!) {
        if (Math.abs(y - lat) > 2) continue;
        const d = kmBetween(lat, lon, y, x);
        if (d < bestKm) {
          bestKm = d;
          best = c.code;
        }
      }
    }
  }
  return best;
}
