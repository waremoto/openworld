import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { classic, countryRush, generateMatch } from '@openworld/core';
import type { Minigame } from '@openworld/core';
import { loadPool, startServer } from '../src/index.ts';
import type { PoolClue } from '../src/index.ts';
import { TestClient } from './helpers.ts';

/** Every number found anywhere in a parsed JSON value. */
function numbers(value: unknown, out: number[] = []): number[] {
  if (typeof value === 'number') out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => numbers(v, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => numbers(v, out));
  return out;
}

/** What a frame sent before the reveal must never contain, for one clue. Returns the violations found. */
export function findLeaks(frame: string, clue: PoolClue): string[] {
  const leaks: string[] = [];
  const lower = frame.toLowerCase();
  // Random player ids (UUIDs) and media keys (32 hex digits) can contain a short clue id like "c039" by chance.
  const scrubbed = lower.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, '<uuid>').replace(/[0-9a-f]{32}/g, '<key>');
  for (const [what, needle] of [
    ['clue id', clue.id.toLowerCase()],
    ['image file stem', clue.image.replace(/\.jpg$/, '').toLowerCase()],
  ] as [string, string][]) {
    if (scrubbed.includes(needle)) leaks.push(`${what}: ${needle}`);
  }
  const forbidden: [string, string][] = [
    ['image file', clue.image.toLowerCase()],
    ['source id', (clue.source?.sourceId ?? '\u0000').toLowerCase()],
    ['source url', (clue.source?.url ?? '\u0000').toLowerCase()],
    ['source host', 'panoramax'],
    ['collection or API path', '/api/'],
    ['exif', 'exif'],
    ['gps', 'gps'],
    ['latitude field', '"lat":'],
    ['longitude field', '"lon":'],
    ['country field', '"country":'],
  ];
  for (const [what, needle] of forbidden) if (lower.includes(needle)) leaks.push(`${what}: ${needle}`);
  for (const n of numbers(JSON.parse(frame))) {
    if (Math.abs(n - clue.lat) < 0.01 || Math.abs(n - clue.lon) < 0.01) leaks.push(`coordinate-like number ${n}`);
  }
  if (frame.includes(clue.country) && frame.includes(`"${clue.country}"`)) leaks.push(`country code "${clue.country}"`);
  return leaks;
}

const pool = loadPool();
const sample = pool.clues[0]!;

describe('findLeaks catches planted leaks', () => {
  it('flags coordinates, ids, URLs, EXIF text and country codes, and passes a clean public clue', () => {
    const clean = JSON.stringify({ t: 'round_start', clue: { mediaKey: 'a'.repeat(32), prompt: 'Where?' } });
    expect(findLeaks(clean, sample)).toEqual([]);
    expect(findLeaks(JSON.stringify({ lat: sample.lat }), sample).length).toBeGreaterThan(0);
    expect(findLeaks(JSON.stringify({ x: sample.lon + 0.001 }), sample).length).toBeGreaterThan(0);
    expect(findLeaks(JSON.stringify({ x: sample.id }), sample).length).toBeGreaterThan(0);
    expect(findLeaks(JSON.stringify({ x: `/media/${sample.image}` }), sample).length).toBeGreaterThan(0);
    expect(findLeaks(JSON.stringify({ x: sample.source!.url }), sample).length).toBeGreaterThan(0);
    expect(findLeaks(JSON.stringify({ x: 'Exif.GPSInfo' }), sample).length).toBeGreaterThan(0);
    expect(findLeaks(JSON.stringify({ x: sample.country }), sample).length).toBeGreaterThan(0);
  });
});

async function metadataOf(bytes: Uint8Array) {
  const meta = await sharp(bytes).metadata();
  return { format: meta.format, exif: meta.exif, icc: meta.icc, xmp: meta.xmp, iptc: meta.iptc };
}

describe.each([
  ['classic', classic],
  ['country', countryRush],
] as [string, Minigame][])('leak test over the whole fixture pool: %s', (minigameId, minigame) => {
  it('the public clue of every fixture clue carries no coordinates, ids, source URLs or metadata', () => {
    expect(pool.clues.length).toBeGreaterThanOrEqual(50);
    for (const clue of pool.clues) {
      const round = generateMatch(minigame, 'leak', 0.5, [clue], 1)[0]!;
      const frame = JSON.stringify(minigame.clientView(round));
      expect(findLeaks(frame, clue), `${minigameId} public clue for ${clue.id}`).toEqual([]);
    }
  });

  it('every frame the server sends before the reveal is clean, and the served image has no metadata', async () => {
    for (const clue of pool.clues) {
      const server = await startServer({ pool: { dir: pool.dir, clues: [clue] }, allowSeed: true });
      try {
        const c = await TestClient.connect(server.wsUrl);
        c.send({ t: 'hello', name: 'Leak Tester' });
        await c.next('welcome');
        c.send({ t: 'start_match', minigame: minigameId, rounds: 1, seed: 'leak' });
        const start = await c.next('round_start');
        // Everything received so far is "before the reveal".
        for (const frame of c.raw) expect(findLeaks(frame, clue), `${minigameId} ${clue.id}: ${frame}`).toEqual([]);

        const res = await fetch(`${server.url}/media/${start.clue.mediaKey}.jpg`);
        expect(res.status).toBe(200);
        expect(res.headers.get('content-type')).toBe('image/jpeg');
        expect(res.headers.get('content-disposition')).toBeNull();
        const bytes = new Uint8Array(await res.arrayBuffer());
        const meta = await metadataOf(bytes);
        expect(meta, `${clue.id} served image metadata`).toEqual({ format: 'jpeg', exif: undefined, icc: undefined, xmp: undefined, iptc: undefined });
        expect(Buffer.from(bytes).includes(Buffer.from('Exif'))).toBe(false);

        // After the reveal the answer is allowed to appear; before it, an unknown key serves nothing.
        expect((await fetch(`${server.url}/media/${'0'.repeat(32)}.jpg`)).status).toBe(404);
        expect((await fetch(`${server.url}/media/${clue.image}`)).status).toBe(404);
        c.close();
      } finally {
        await server.close();
      }
    }
  }, 120_000);
});

describe('served images are re-encoded even when the file on disk carries metadata', () => {
  it('strips EXIF and GPS from an image that has them', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'dirty-pool-'));
    mkdirSync(join(dir, 'images'));
    const dirty = await sharp({ create: { width: 1600, height: 800, channels: 3, background: '#335577' } })
      .withExif({
        IFD0: { Copyright: 'leaky-copyright' },
        IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '48/1 51/1 24/1', GPSLongitudeRef: 'E', GPSLongitude: '2/1 21/1 7/1' },
      })
      .jpeg()
      .toBuffer();
    expect((await sharp(dirty).metadata()).exif).toBeDefined();
    writeFileSync(join(dir, 'images', 'd.jpg'), dirty);
    const clue: PoolClue = { ...sample, id: 'dirty', image: 'd.jpg' };
    const server = await startServer({ pool: { dir, clues: [clue] }, allowSeed: true });
    try {
      const c = await TestClient.connect(server.wsUrl);
      c.send({ t: 'hello', name: 'T' });
      await c.next('welcome');
      c.send({ t: 'start_match', rounds: 1 });
      const start = await c.next('round_start');
      const bytes = new Uint8Array(await (await fetch(`${server.url}/media/${start.clue.mediaKey}.jpg`)).arrayBuffer());
      expect((await sharp(bytes).metadata()).exif).toBeUndefined();
      expect(Buffer.from(bytes).includes(Buffer.from('leaky-copyright'))).toBe(false);
      c.close();
    } finally {
      await server.close();
    }
  });
});
