/** Where the sun stands over the ground, and the night side of the planet, for the home screen and the light map. */
const rad = (d: number): number => (d * Math.PI) / 180;
const deg = (r: number): number => (r * 180) / Math.PI;
const wrap = (lon: number): number => ((((lon + 180) % 360) + 360) % 360) - 180;

/** The point on Earth with the sun straight overhead at a UTC instant (an astronomical almanac approximation). */
export function subsolarPoint(ms: number): { lat: number; lon: number } {
  const d = ms / 86_400_000 + 2440587.5 - 2451545.0;
  const meanLon = (280.46 + 0.9856474 * d) % 360;
  const g = rad((357.528 + 0.9856003 * d) % 360);
  const lambda = rad(meanLon + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g));
  const eps = rad(23.439 - 0.0000004 * d);
  const dec = Math.asin(Math.sin(eps) * Math.sin(lambda));
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda));
  const gmst = (280.46061837 + 360.98564736629 * d) % 360;
  return { lat: deg(dec), lon: wrap(deg(ra) - gmst) };
}

/** A closed ring, [lon, lat] pairs, covering the half of the planet that is in darkness. */
export function nightRing(ms: number, steps = 90): [number, number][] {
  const sun = subsolarPoint(ms);
  const dec = rad(Math.abs(sun.lat) < 0.01 ? 0.01 : sun.lat);
  const ring: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const lon = -180 + (360 * i) / steps;
    ring.push([lon, deg(Math.atan(-Math.cos(rad(lon - sun.lon)) / Math.tan(dec)))]);
  }
  const pole = sun.lat > 0 ? -90 : 90;
  ring.push([180, pole], [-180, pole], ring[0]!);
  return ring;
}

/** Whether a place is in daylight at a UTC instant. */
export function isDaylight(lat: number, lon: number, ms: number): boolean {
  const s = subsolarPoint(ms);
  const cos = Math.sin(rad(lat)) * Math.sin(rad(s.lat)) + Math.cos(rad(lat)) * Math.cos(rad(s.lat)) * Math.cos(rad(lon - s.lon));
  return cos > 0;
}
