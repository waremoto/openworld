import { createRng } from '@openworld/core';
import { countryAt, loadCountries } from './countries-lookup.ts';
import { buildPool } from './pool.ts';
import { searchPictures } from './panoramax.ts';
import type { Candidate } from './panoramax.ts';

/**
 * Live ingest: samples random spots inside each country, asks Panoramax for pictures there, keeps pictures from
 * distinct collections that resolve to that country, re-hosts them without metadata and writes pool.json.
 *
 *   npm run ingest -w apps/ingest -- --out fixtures/pool --per-country 3 --countries FR,ES,DE
 */
const DEFAULT_COUNTRIES = 'FR,ES,DE,IT,PL,GB,NL,SE,NO,PT,CZ,BE,AT,CH,DK,FI,JP,BR,US,MX,AR,AU,ZA,IN,ID,TR,CA,NZ,KR,TH';
const BASE_URL = 'https://api.panoramax.xyz';
const HALF_WINDOW_DEG = 0.06;
const MAX_WINDOWS = 80;

const args = new Map<string, string>();
for (let i = 2; i < process.argv.length; i += 2) args.set(process.argv[i]!.replace(/^--/, ''), process.argv[i + 1] ?? '');
const out = args.get('out');
if (!out) throw new Error('usage: --out <dir> [--per-country 3] [--countries FR,ES] [--seed 1]');
const perCountry = Number(args.get('per-country') ?? 3);
const wanted = (args.get('countries') ?? DEFAULT_COUNTRIES).split(',');
const rng = createRng(args.get('seed') ?? 'openworld-fixture');
const index = loadCountries();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const bboxOf = (code: string) => index.find((c) => c.code === code)!.bbox;

const candidates: Candidate[] = [];
for (const code of wanted) {
  const [w, s, e, n] = bboxOf(code);
  const got: Candidate[] = [];
  const collections = new Set<string>();
  for (let tries = 0; tries < MAX_WINDOWS && got.length < perCountry; tries++) {
    const lon = w + rng.next() * (e - w);
    const lat = s + rng.next() * (n - s);
    if (countryAt(index, lat, lon) !== code) continue;
    try {
      const found = await searchPictures({ baseUrl: BASE_URL, bbox: [lon - HALF_WINDOW_DEG, lat - HALF_WINDOW_DEG, lon + HALF_WINDOW_DEG, lat + HALF_WINDOW_DEG], limit: 40 });
      for (const c of found) {
        if (got.length < perCountry && !collections.has(c.collectionId) && countryAt(index, c.lat, c.lon) === code) {
          collections.add(c.collectionId);
          got.push(c);
        }
      }
    } catch (error) {
      console.warn(`search failed near ${lat.toFixed(2)},${lon.toFixed(2)}: ${(error as Error).message}`);
    }
    await sleep(150);
  }
  console.log(`${code}: ${got.length}/${perCountry}`);
  candidates.push(...got);
}

const entries = await buildPool({
  candidates,
  outDir: out,
  countries: index,
  fetchImage: async (url) => {
    const res = await fetch(url, { headers: { 'user-agent': 'openworld-ingest/0.1' } });
    if (!res.ok) throw new Error(`image ${url}: HTTP ${res.status}`);
    return new Uint8Array(await res.arrayBuffer());
  },
});
console.log(`wrote ${entries.length} clues from ${new Set(entries.map((e) => e.country)).size} countries to ${out}`);
