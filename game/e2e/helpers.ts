import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import sharp from 'sharp';

const here = dirname(fileURLToPath(import.meta.url));

export interface Answer {
  kind: string;
  lat?: number;
  lon?: number;
  label?: string;
  path?: [number, number][];
}

/** What the browser did: every address it asked for, and every frame the server sent. */
export interface Probe {
  requests: { url: string; at: number }[];
  frames: string[];
  answers: Answer[];
  /** Index into `requests` and `frames` at the moment each round was revealed. */
  revealedAt: { requests: number; frames: number }[];
  jsBodies: { url: string; text: string }[];
}

export function watch(page: Page): Probe {
  const probe: Probe = { requests: [], frames: [], answers: [], revealedAt: [], jsBodies: [] };
  page.on('request', (r) => probe.requests.push({ url: r.url(), at: Date.now() }));
  page.on('websocket', (ws) => {
    probe.requests.push({ url: ws.url(), at: Date.now() });
    ws.on('framereceived', (e) => {
      const text = typeof e.payload === 'string' ? e.payload : e.payload.toString('utf8');
      probe.frames.push(text);
      try {
        const m = JSON.parse(text) as { t: string; answer?: Answer };
        if (m.t === 'round_result' && m.answer) {
          probe.answers.push(m.answer);
          probe.revealedAt.push({ requests: probe.requests.length, frames: probe.frames.length - 1 });
        }
      } catch {
        // not JSON
      }
    });
  });
  page.on('response', async (res) => {
    if (!/\.js(\?|$)/.test(res.url())) return;
    try {
      probe.jsBodies.push({ url: res.url(), text: await res.text() });
    } catch {
      // a response that went away
    }
  });
  return probe;
}

export const EARTH_KM = 6371.0088;
export function km(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const r = (d: number): number => (d * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lon - a.lon) / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** No request went anywhere but the game's own server (the page's origin, its WebSocket, and inline data). */
export function expectOnlyOwnOrigin(probe: Probe, baseURL: string): void {
  const own = new URL(baseURL).host;
  const foreign = probe.requests.map((r) => r.url).filter((u) => !/^(data|blob|about):/.test(u) && new URL(u).host !== own);
  expect(foreign, 'requests to any address other than the game server').toEqual([]);
}

/** Pins somewhere on the right half of the screen, where the globe is and no panel is, a little differently each round. */
export async function pinOn(page: Page, round: number, where: 'right' | 'centre'): Promise<void> {
  const box = (await page.getByTestId('surface').boundingBox())!;
  const jitter = (round % 3) * 0.035;
  const [fx, fy] = where === 'right' ? [0.66 + jitter, 0.42 + jitter] : [0.5 + jitter, 0.5 - jitter];
  await page.mouse.click(box.x + box.width * fx, box.y + box.height * fy);
}

export async function waitForSurface(page: Page): Promise<void> {
  await expect(page.getByTestId('surface')).toHaveAttribute('data-state', 'ready', { timeout: 60_000 });
}

/** The share of the surface that is land and the share that is sea, read from pixels of a screenshot. */
export async function landAndSea(png: Buffer): Promise<{ land: number; sea: number }> {
  const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
  let land = 0;
  let sea = 0;
  let n = 0;
  for (let i = 0; i < data.length; i += info.channels) {
    const r = data[i]!;
    const g = data[i + 1]!;
    const b = data[i + 2]!;
    n++;
    if (b >= r + 14 && b >= g && b > 28 && b < 170 && r < 90) sea++;
    else if (Math.max(r, g, b) > 70 && (g >= b + 4 || r >= b + 12) && !(r > 225 && g > 225 && b > 225)) land++;
  }
  return { land: land / n, sea: sea / n };
}

/** The orbit data the server was started with: the satellite an answer's label names. */
export function satelliteNamed(name: string): { name: string; catalogNumber: number; line1: string; line2: string } {
  const file = join(here, '..', 'apps', 'server', 'data', 'orbits.json');
  const data = JSON.parse(readFileSync(file, 'utf8')) as { drop: { name: string; catalogNumber: number; line1: string; line2: string }[] };
  const found = data.drop.find((s) => s.name === name);
  if (!found) throw new Error(`no Orbit Drop satellite named ${name}`);
  return found;
}

/** What may not appear anywhere before the reveal, for one Orbit Drop round. Returns the violations found in `text`. */
export function orbitSecrets(text: string, sat: { name: string; catalogNumber: number; line1: string; line2: string }, answer: { lat: number; lon: number }): string[] {
  const out: string[] = [];
  const decoded = (() => {
    try {
      return decodeURIComponent(text);
    } catch {
      return text;
    }
  })().toLowerCase();
  for (const [what, needle] of [
    ['name', sat.name.toLowerCase()],
    ['element set', sat.line1.toLowerCase()],
    ['element set', sat.line2.toLowerCase()],
    ['designator', sat.line1.slice(9, 17).trim().toLowerCase()],
    ['data file', 'orbits.json'],
  ] as const) {
    if (needle.length > 2 && decoded.includes(needle)) out.push(`${what}: ${needle}`);
  }
  if (new RegExp(`(?<![\\d.])0*${sat.catalogNumber}(?!\\d)`).test(decoded.replace(/[0-9a-f]{32}/g, '').replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, ''))) out.push(`catalogue number ${sat.catalogNumber}`);
  if (/"(true)?time(stamp)?"|"epoch|"answer"|"path"|"heading|\d{4}-\d{2}-\d{2}t\d{2}:/.test(decoded)) out.push('a time, answer, path or heading field');
  const pair = `${answer.lat.toFixed(2)},${answer.lon.toFixed(2)}`;
  if (decoded.replace(/\s/g, '').includes(pair)) out.push(`the answer ${pair}`);
  return out;
}
