import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const gameRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = join(gameRoot, '..');
const KIT = join('packages', 'gev-kit') + sep;
const SOURCE = /\.(ts|tsx|js|mjs|cjs|vue)$/;
const SKIP = new Set(['node_modules', 'dist', '.cache', 'test-results', 'playwright-report']);

/** Every module specifier a source file imports, requires or loads dynamically. */
export function specifiers(source: string): string[] {
  const out: string[] = [];
  const pattern = /(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*|\bimport\s+)(['"`])([^'"`\n]+)\1/g;
  for (const m of source.matchAll(pattern)) out.push(m[2]!);
  return out;
}
const isGev = (spec: string): boolean => spec === 'gods-eye-view' || spec.startsWith('gods-eye-view/');
const isCesium = (spec: string): boolean => spec === 'cesium' || spec.startsWith('cesium/') || spec.startsWith('@cesium/');
/** Files that name the package without importing it: this test, and the upstream tooling. */
const EXEMPT = new Set(['tests/gev-boundary.test.ts', 'tests/upstream.test.ts', 'scripts/upstream.mjs']);

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (SOURCE.test(name)) out.push(p);
  }
  return out;
}

/** The subpath of a GEV import as the export map spells it: "gods-eye-view/render/stub" is "./render/stub". */
export function exportKey(spec: string): string {
  return `.${spec.slice('gods-eye-view'.length)}`;
}

/** What is wrong with the GEV imports of one file inside gev-kit, given the package's published export keys. */
export function kitViolations(source: string, published: ReadonlySet<string>): string[] {
  const out: string[] = [];
  for (const spec of specifiers(source)) {
    if (isGev(spec)) {
      const key = exportKey(spec);
      if (!published.has(key)) out.push(`"${spec}" is not a published GEV export`);
    } else if (spec.startsWith('.') && /(^|\/)(src|server|build)\//.test(spec) && /gods-eye-view|\.\.\/\.\.\/\.\.\/\.\.\//.test(spec)) {
      out.push(`"${spec}" reaches into GEV's files`);
    }
  }
  return out;
}

const rootPackage = JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8')) as { name: string; exports: Record<string, unknown> };
const published = new Set(Object.keys(rootPackage.exports));
const files = walk(gameRoot).map((f) => ({ path: f, rel: relative(gameRoot, f).split(sep).join('/'), text: readFileSync(f, 'utf8') }));

describe('only gev-kit imports GEV', () => {
  it('sees a planted import, in every spelling', () => {
    expect(specifiers(`import a from 'gods-eye-view/render/stub';`).filter(isGev)).toHaveLength(1);
    expect(specifiers(`export { a } from "gods-eye-view/render/stub";`).filter(isGev)).toHaveLength(1);
    expect(specifiers(`const m = await import('gods-eye-view/application/viewer');`).filter(isGev)).toHaveLength(1);
    expect(specifiers(`const m = require('gods-eye-view');`).filter(isGev)).toHaveLength(1);
    expect(specifiers(`import 'gods-eye-view/render/stub';`).filter(isGev)).toHaveLength(1);
    expect(specifiers(`import { ref } from 'vue';`).filter(isGev)).toHaveLength(0);
  });

  it('finds no import of gods-eye-view or Cesium outside packages/gev-kit', () => {
    const bad = files
      .filter((f) => !f.rel.startsWith('packages/gev-kit/') && !EXEMPT.has(f.rel))
      .flatMap((f) => specifiers(f.text).filter((s) => isGev(s) || isCesium(s)).map((s) => `${f.rel} imports ${s}`));
    expect(bad).toEqual([]);
  });

  it('gev-kit exists, declares the link to the repository root and imports GEV', () => {
    const pkg = JSON.parse(readFileSync(join(gameRoot, 'packages/gev-kit/package.json'), 'utf8')) as { dependencies: Record<string, string> };
    expect(pkg.dependencies['gods-eye-view']).toMatch(/^file:/);
    expect(join(gameRoot, 'packages/gev-kit', pkg.dependencies['gods-eye-view']!.slice(5))).toBe(repoRoot);
    const used = files.filter((f) => f.rel.startsWith('packages/gev-kit/src/')).flatMap((f) => specifiers(f.text).filter(isGev));
    expect(used.length).toBeGreaterThan(0);
  });
});

describe('gev-kit stays inside GEV\'s published exports', () => {
  it('flags an unpublished export and a path into GEV\'s files in planted code', () => {
    expect(kitViolations(`import x from 'gods-eye-view/render/cesium/appRenderer';`, published)).toHaveLength(1);
    expect(kitViolations(`import x from 'gods-eye-view/src/render/stub/index.js';`, published)).toHaveLength(1);
    expect(kitViolations(`import x from '../../../../src/render/stub/index.js';`, published)).toHaveLength(1);
    expect(kitViolations(`import x from 'gods-eye-view/render/stub';`, published)).toEqual([]);
  });

  it('every GEV import in packages/gev-kit is a key of the root package exports', () => {
    const bad = files.filter((f) => f.rel.startsWith('packages/gev-kit/')).flatMap((f) => kitViolations(f.text, published).map((v) => `${f.rel}: ${v}`));
    expect(bad).toEqual([]);
  });

  it('the exports it uses exist in the installed package and point at real files', () => {
    const used = new Set(files.filter((f) => f.rel.startsWith('packages/gev-kit/')).flatMap((f) => specifiers(f.text).filter(isGev).map(exportKey)));
    for (const key of used) {
      const entry = rootPackage.exports[key] as string | { node?: string; default?: string };
      const target = typeof entry === 'string' ? entry : (entry.default ?? entry.node)!;
      expect(existsSync(join(repoRoot, target)), `${key} -> ${target}`).toBe(true);
    }
  });
});

describe('GEV\'s own files outside game/ match the recorded upstream commit', () => {
  const upstream = JSON.parse(readFileSync(join(gameRoot, 'upstream.json'), 'utf8')) as { base: string; ourEdits: string[] };
  const git = (...args: string[]): string => execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 });

  it('the recorded upstream commit is in this clone', () => {
    expect(() => git('cat-file', '-e', `${upstream.base}^{commit}`)).not.toThrow();
  });

  it('no file that commit holds is changed, retyped or deleted, apart from the listed edits', () => {
    const changed = git('diff', '--name-only', '--no-renames', '--diff-filter=MDT', upstream.base, 'HEAD').split('\n').filter(Boolean);
    expect(changed.filter((f) => !upstream.ourEdits.includes(f))).toEqual([]);
  });

  it('nothing under game/ is a second copy of a GEV source file', () => {
    const gev = new Set(git('ls-tree', '-r', '--name-only', upstream.base, '--', 'src', 'server').split('\n').filter((f) => /\.(js|mjs)$/.test(f)));
    const copies = files.filter((f) => f.rel.startsWith('packages/gev-kit/') && /\.(js|mjs)$/.test(f.rel) && gev.has(f.rel.replace(/^packages\/gev-kit\//, '')));
    expect(copies).toEqual([]);
  });
});

describe('npm run setup', () => {
  const pkg = JSON.parse(readFileSync(join(gameRoot, 'package.json'), 'utf8')) as { scripts: Record<string, string>; workspaces: string[] };

  it('installs the repository root without dev packages first, then game/', () => {
    const setup = pkg.scripts.setup ?? '';
    expect(setup).toMatch(/ci --omit=dev/);
    expect(setup.indexOf('--omit=dev')).toBeLessThan(setup.lastIndexOf('npm ci'));
  });

  it('gev-kit is a workspace that links gods-eye-view from the repository root', () => {
    expect(pkg.workspaces).toContain('packages/gev-kit');
    const kit = JSON.parse(readFileSync(join(gameRoot, 'packages/gev-kit/package.json'), 'utf8')) as { name: string; dependencies: Record<string, string> };
    expect(kit.name).toBe('@openworld/gev-kit');
    expect(kit.dependencies['gods-eye-view']).toBe('file:../../..');
  });
});
