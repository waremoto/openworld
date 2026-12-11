import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const gameRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = join(gameRoot, '..');

/** The commit this work branched from: GEV's own source outside game/ must be identical to it. */
const BASE = '21e07f203';

const git = (...args: string[]): string => execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
function hasBase(): boolean {
  try {
    git('cat-file', '-e', `${BASE}^{commit}`);
    return true;
  } catch {
    return false;
  }
}
const canDiff = hasBase();

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === '.cache' || name === 'dist' || name === 'test-results') continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

describe('GEV source outside game/ is unchanged', () => {
  it.skipIf(!canDiff)('every path changed since the base commit is under game/ or docs/', () => {
    const changed = git('diff', '--name-only', BASE, 'HEAD').split('\n').filter(Boolean);
    const outside = changed.filter((f) => !f.startsWith('game/') && !f.startsWith('docs/'));
    expect(outside, 'paths changed outside game/ and docs/').toEqual([]);
  });

  it.skipIf(!canDiff)('GOAL.md is byte-identical to the base commit', () => {
    expect(git('diff', '--name-only', BASE, 'HEAD', '--', 'GOAL.md').trim()).toBe('');
  });
});

describe('no non-commercial GEV dataset in game/', () => {
  const NC_SOURCES = [
    'src/data/local_data/telegeography_submarine_cables',
    'public/events/bhote-koshi-2026',
    'src/data/bhoteKoshiFloodPath.json',
  ];
  const files = walk(gameRoot);

  it('no file or folder is named after a non-commercial dataset', () => {
    const bad = files.map((f) => relative(gameRoot, f)).filter((f) => /telegeography|submarine[-_]?cable|bhote|koshi/i.test(f));
    expect(bad).toEqual([]);
  });

  it('no file in game/ is a byte copy of a file in the non-commercial GEV folders', () => {
    const hashes = new Map<string, string>();
    const collect = (p: string) => {
      if (!existsSync(p)) return;
      for (const f of statSync(p).isDirectory() ? walk(p) : [p]) {
        hashes.set(createHash('sha256').update(readFileSync(f)).digest('hex'), relative(repoRoot, f));
      }
    };
    NC_SOURCES.forEach((s) => collect(join(repoRoot, s)));
    const copies = files.filter((f) => hashes.has(createHash('sha256').update(readFileSync(f)).digest('hex'))).map((f) => relative(gameRoot, f));
    expect(copies).toEqual([]);
  });

  it('game/data holds only the public-domain Natural Earth countries file', () => {
    expect(readdirSync(join(gameRoot, 'data'))).toEqual(['ne_110m_admin_0_countries.geojson']);
  });
});
