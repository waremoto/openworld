// A small, dependency-free orbit propagator for the game: two-body motion with the secular J2 drift of the node, the
// argument of perigee and the mean anomaly, over a two-line element set. It is the game's own model: the track a player
// sees and the answer both come from it, so they always agree. Within a day or so of the epoch it stays within a few
// tens of kilometres of SGP4 for low orbits, which is far inside the scoring scale. No drag, no lunar or solar terms.

const MU = 398600.4418; // km^3 / s^2
const RE = 6378.137; // km, equatorial radius
const J2 = 1.08262668e-3;
const F = 1 / 298.257223563; // flattening
const E2 = F * (2 - F);
const DEG = Math.PI / 180;
const DAY_MS = 86_400_000;

/** The fields of a two-line element set the propagator needs. */
export interface Elements {
  /** Epoch, ms since 1970-01-01 UTC. */
  epochMs: number;
  inclination: number;
  raan: number;
  eccentricity: number;
  argPerigee: number;
  meanAnomaly: number;
  /** Revolutions per day. */
  meanMotion: number;
  /** Half the first derivative of the mean motion, revolutions per day squared (drag). */
  meanMotionRate: number;
}

/** A point on the ground under a satellite. */
export interface SubPoint {
  lat: number;
  lon: number;
  altKm: number;
}

/** Reads the epoch and the six mean elements from the two lines of an element set. */
export function parseElements(line1: string, line2: string): Elements {
  if (line1.length < 69 || line2.length < 69 || line1[0] !== '1' || line2[0] !== '2') throw new Error('not a two-line element set');
  const yy = Number(line1.slice(18, 20));
  const year = yy < 57 ? 2000 + yy : 1900 + yy;
  const day = Number(line1.slice(20, 32));
  const out: Elements = {
    epochMs: Date.UTC(year, 0, 1) + (day - 1) * DAY_MS,
    inclination: Number(line2.slice(8, 16)),
    raan: Number(line2.slice(17, 25)),
    eccentricity: Number(`0.${line2.slice(26, 33).trim()}`),
    argPerigee: Number(line2.slice(34, 42)),
    meanAnomaly: Number(line2.slice(43, 51)),
    meanMotion: Number(line2.slice(52, 63)),
    meanMotionRate: Number(line1.slice(33, 43)),
  };
  for (const v of Object.values(out)) if (!Number.isFinite(v)) throw new Error('unreadable element set');
  return out;
}

/** Greenwich mean sidereal time in radians at a UTC instant. */
function gmst(ms: number): number {
  const d = ms / DAY_MS + 2440587.5 - 2451545.0;
  const deg = 280.46061837 + 360.98564736629 * d;
  return (((deg % 360) + 360) % 360) * DEG;
}

/** The point on the ground under the satellite at a UTC instant, in degrees and kilometres. */
export function propagate(el: Elements, atMs: number): SubPoint {
  const dt = (atMs - el.epochMs) / 1000;
  const e = el.eccentricity;
  const i = el.inclination * DEG;
  // The set's mean motion is a Kozai mean; the secular rates below want the Brouwer mean (as SGP4 does).
  const n0 = (el.meanMotion * 2 * Math.PI) / 86_400; // rad/s
  const a1 = Math.cbrt(MU / (n0 * n0));
  const d1 = (0.75 * J2 * (RE / a1) ** 2 * (3 * Math.cos(i) ** 2 - 1)) / (1 - e * e) ** 1.5;
  const a0 = a1 * (1 - d1 / 3 - d1 * d1 - (134 / 81) * d1 ** 3);
  const d0 = (0.75 * J2 * (RE / a0) ** 2 * (3 * Math.cos(i) ** 2 - 1)) / (1 - e * e) ** 1.5;
  const n = n0 / (1 + d0);
  const a = Math.cbrt(MU / (n * n));
  const days = dt / 86_400;
  const p = a * (1 - e * e);
  const k = 1.5 * J2 * (RE / p) ** 2;
  const cosI = Math.cos(i);
  const raan = el.raan * DEG - k * n * cosI * dt;
  const argp = el.argPerigee * DEG + 0.5 * k * n * (5 * cosI * cosI - 1) * dt;
  const m = el.meanAnomaly * DEG + n * (1 + 0.5 * k * Math.sqrt(1 - e * e) * (3 * cosI * cosI - 1)) * dt + 2 * Math.PI * el.meanMotionRate * days * days;

  let big = m;
  for (let it = 0; it < 12; it++) big -= (big - e * Math.sin(big) - m) / (1 - e * Math.cos(big));
  const xv = a * (Math.cos(big) - e);
  const yv = a * Math.sqrt(1 - e * e) * Math.sin(big);
  const cw = Math.cos(argp);
  const sw = Math.sin(argp);
  const x1 = xv * cw - yv * sw;
  const y1 = xv * sw + yv * cw;
  const ci = cosI;
  const si = Math.sin(i);
  const x2 = x1;
  const y2 = y1 * ci;
  const z2 = y1 * si;
  const cr = Math.cos(raan);
  const sr = Math.sin(raan);
  const xe = x2 * cr - y2 * sr;
  const ye = x2 * sr + y2 * cr;
  const g = gmst(atMs);
  const x = xe * Math.cos(g) + ye * Math.sin(g);
  const y = -xe * Math.sin(g) + ye * Math.cos(g);
  const z = z2;

  const lon = Math.atan2(y, x);
  const rho = Math.hypot(x, y);
  let lat = Math.atan2(z, rho * (1 - E2));
  let h = 0;
  for (let it = 0; it < 6; it++) {
    const s = Math.sin(lat);
    const nn = RE / Math.sqrt(1 - E2 * s * s);
    h = rho / Math.cos(lat) - nn;
    lat = Math.atan2(z, rho * (1 - (E2 * nn) / (nn + h)));
  }
  return { lat: lat / DEG, lon: lon / DEG, altKm: h };
}

/** Ground points every `stepSec` from `fromMs` to `toMs` inclusive, as [lat, lon] pairs rounded to 0.01 degrees. */
export function groundTrack(el: Elements, fromMs: number, toMs: number, stepSec: number): [number, number][] {
  const out: [number, number][] = [];
  for (let t = fromMs; t <= toMs + 1; t += stepSec * 1000) {
    const s = propagate(el, t);
    out.push([Math.round(s.lat * 100) / 100, Math.round(s.lon * 100) / 100]);
  }
  return out;
}

/** Bearing of travel over the ground at an instant, in degrees from north. */
export function headingAt(el: Elements, atMs: number): number {
  const a = propagate(el, atMs - 5000);
  const b = propagate(el, atMs + 5000);
  const dLon = (b.lon - a.lon + 540) % 360 - 180;
  const y = Math.sin(dLon * DEG) * Math.cos(b.lat * DEG);
  const x = Math.cos(a.lat * DEG) * Math.sin(b.lat * DEG) - Math.sin(a.lat * DEG) * Math.cos(b.lat * DEG) * Math.cos(dLon * DEG);
  return (((Math.atan2(y, x) / DEG) % 360) + 360) % 360;
}
