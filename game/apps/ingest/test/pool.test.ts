import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { countryAt, loadCountries } from '../src/countries-lookup.ts';
import { buildPool, loadPool } from '../src/pool.ts';
import type { Candidate } from '../src/panoramax.ts';

describe('country lookup (Natural Earth 110m, offline)', () => {
  const countries = loadCountries();

  it('finds the country of an inland point', () => {
    expect(countryAt(countries, 48.8566, 2.3522)).toBe('FR');
    expect(countryAt(countries, 35.68, 139.69)).toBe('JP');
    expect(countryAt(countries, -33.87, 151.2)).toBe('AU');
  });

  it('falls back to the nearest country for a point just offshore', () => {
    expect(countryAt(countries, 38.6, -9.3)).toBe('PT');
  });

  it('returns null in the middle of an ocean', () => {
    expect(countryAt(countries, 0, -140)).toBeNull();
  });
});

describe('buildPool', () => {
  const candidate = (n: number, lat: number, lon: number): Candidate => ({
    sourceId: `src-${n}`,
    lat,
    lon,
    imageUrl: `https://img.example/${n}.jpg`,
    licence: 'CC-BY-SA-4.0',
    attribution: `(c) tester ${n} / Panoramax contributors`,
    collectionId: `col-${n}`,
    sourceUrl: `https://api.panoramax.xyz/api/items/${n}`,
  });

  it('re-hosts each image without metadata and records licence, attribution and country', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'pool-'));
    const jpeg = await sharp({ create: { width: 1500, height: 500, channels: 3, background: '#aa2200' } })
      .withExif({ IFD0: { Copyright: 'leak-me' } })
      .jpeg()
      .toBuffer();
    const entries = await buildPool({
      candidates: [candidate(1, 48.86, 2.35), candidate(2, 35.68, 139.69)],
      fetchImage: async () => new Uint8Array(jpeg),
      outDir: dir,
      countries: loadCountries(),
    });
    expect(entries.map((e) => e.country)).toEqual(['FR', 'JP']);
    expect(entries[0]).toMatchObject({ id: 'c001', image: 'c001.jpg', licence: 'CC-BY-SA-4.0' });
    expect(entries[0]!.source.url).toContain('panoramax');
    const file = join(dir, 'images', 'c001.jpg');
    expect(existsSync(file)).toBe(true);
    expect(readFileSync(file).includes(Buffer.from('leak-me'))).toBe(false);
    expect((await sharp(file).metadata()).exif).toBeUndefined();
    const loaded = loadPool(dir);
    expect(loaded).toEqual(entries);
  });

  it('drops candidates that fall in no country', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'pool-'));
    const jpeg = await sharp({ create: { width: 10, height: 10, channels: 3, background: '#000' } }).jpeg().toBuffer();
    const entries = await buildPool({
      candidates: [candidate(1, 0, -140)],
      fetchImage: async () => new Uint8Array(jpeg),
      outDir: dir,
      countries: loadCountries(),
    });
    expect(entries).toEqual([]);
  });

  it('skips a candidate whose image cannot be fetched and numbers the rest without gaps', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'pool-'));
    const jpeg = await sharp({ create: { width: 10, height: 10, channels: 3, background: '#000' } }).jpeg().toBuffer();
    const entries = await buildPool({
      candidates: [candidate(1, 48.86, 2.35), candidate(2, 35.68, 139.69)],
      fetchImage: async (url) => {
        if (url.endsWith('/1.jpg')) throw new Error('HTTP 404');
        return new Uint8Array(jpeg);
      },
      outDir: dir,
      countries: loadCountries(),
    }).catch(() => []);
    expect(entries.map((e) => [e.id, e.country])).toEqual([['c001', 'JP']]);
  });
});

describe('committed fixture pool', () => {
  const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'fixtures', 'pool');

  it('has at least 50 clues from at least 15 countries', () => {
    expect(existsSync(join(dir, 'pool.json')), 'fixtures/pool/pool.json exists').toBe(true);
    const pool = loadPool(dir);
    expect(pool.length).toBeGreaterThanOrEqual(50);
    expect(new Set(pool.map((c) => c.country)).size).toBeGreaterThanOrEqual(15);
    expect(new Set(pool.map((c) => c.id)).size, 'ids are unique').toBe(pool.length);
  });

  it('every clue has a position, a valid country, a licence, an attribution and a metadata-free image', async () => {
    const pool = loadPool(dir);
    const countries = loadCountries();
    for (const c of pool) {
      expect(c.lat, c.id).toBeGreaterThanOrEqual(-90);
      expect(c.lat, c.id).toBeLessThanOrEqual(90);
      expect(c.lon, c.id).toBeGreaterThanOrEqual(-180);
      expect(c.lon, c.id).toBeLessThanOrEqual(180);
      expect(c.country, c.id).toMatch(/^[A-Z]{2}$/);
      expect(countryAt(countries, c.lat, c.lon), `${c.id} country matches its position`).toBe(c.country);
      expect(c.licence, c.id).toBeTruthy();
      expect(c.attribution, c.id).toContain('Panoramax');
      expect(c.source.name).toBe('panoramax');
      const file = join(dir, 'images', c.image);
      expect(existsSync(file), `${c.image} exists`).toBe(true);
      const meta = await sharp(file).metadata();
      expect(meta.format, c.image).toBe('jpeg');
      expect(meta.exif, `${c.image} has no EXIF`).toBeUndefined();
      expect(meta.icc, `${c.image} has no ICC`).toBeUndefined();
      expect(meta.xmp, `${c.image} has no XMP`).toBeUndefined();
    }
  });

  it('ships an attribution file naming every clue', () => {
    const text = readFileSync(join(dir, 'ATTRIBUTION.md'), 'utf8');
    for (const c of loadPool(dir)) expect(text, c.id).toContain(`| ${c.id} |`);
  });
});
