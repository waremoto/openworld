import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const reconPath = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'recon.md');

/** Every GEV data source (DATA_SOURCES.md name) that a minigame of the plan's section 3 catalog would use, plus the two outside ones. */
const REQUIRED_SOURCES = [
  'Mapillary',
  'Panoramax',
  'Google Street View',
  'KartaView',
  'Radio Browser',
  'OpenSky Network',
  'adsb.lol',
  'CelesTrak',
  'Esri World Imagery',
  'Element 84 Earth Search',
  'NASA GIBS',
  'AISStream',
  'NASA FIRMS',
  'NOAA GFS',
  'NOAA nowCOAST',
  'Launch Library 2',
  'OpenFreeMap',
  'Natural Earth',
  'WorldGuessr',
];

const NEVER_SHIP = ['TeleGeography', 'telegeography_submarine_cables', 'Bhote Koshi', 'bhoteKoshiFloodPath', 'CC BY-NC'];

function rows(text: string): string[][] {
  return text
    .split('\n')
    .filter((l) => l.trim().startsWith('|') && !/^\|[\s|:-]+\|?$/.test(l.trim()))
    .map((l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));
}

describe('game/docs/recon.md', () => {
  it('exists', () => {
    expect(existsSync(reconPath), 'game/docs/recon.md exists').toBe(true);
  });

  const text = existsSync(reconPath) ? readFileSync(reconPath, 'utf8') : '';
  const table = rows(text);

  it.each(REQUIRED_SOURCES)('covers %s with a verdict, a terms link and a reason', (source) => {
    const row = table.find((cells) => cells[0]!.toLowerCase().includes(source.toLowerCase()));
    expect(row, `a table row for ${source}`).toBeDefined();
    const [, , verdict, terms, reason] = row!;
    expect(verdict, `${source} verdict`).toMatch(/^(go|no-go|later)\b/i);
    expect(terms, `${source} terms link`).toMatch(/\]\(https?:\/\/[^)]+\)/);
    expect((reason ?? '').length, `${source} reason`).toBeGreaterThan(15);
  });

  it('names the Classic imagery verdicts the plan asks for', () => {
    const verdictOf = (name: string) => table.find((c) => c[0]!.includes(name))?.[2]?.toLowerCase() ?? '';
    expect(verdictOf('Google Street View')).toMatch(/^no-go/);
    expect(verdictOf('Panoramax')).toMatch(/^go/);
    expect(verdictOf('WorldGuessr')).toMatch(/study only/);
  });

  it('lists the bundled GEV datasets that must never ship', () => {
    const section = text.split(/^## /m).find((s) => /never ship/i.test(s.split('\n')[0]!)) ?? '';
    for (const needle of NEVER_SHIP) expect(section, `never-ship section mentions ${needle}`).toContain(needle);
  });
});
