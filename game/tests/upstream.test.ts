import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error plain JavaScript command-line script
import { buildReport, formatReport, recordBase } from '../scripts/upstream.mjs';

// Every case runs real git commands, and starting a process is slow on Windows.
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

let template: string;
let repo: string;
const git = (...args: string[]): string =>
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.test', '-c', 'core.autocrlf=false', '-c', 'commit.gpgsign=false', ...args], { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const put = (files: Record<string, string>): void => {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(repo, path)), { recursive: true });
    writeFileSync(join(repo, path), text);
  }
};
const commit = (message: string, files: Record<string, string>): string => {
  put(files);
  git('add', '-A');
  git('commit', '-q', '-m', message);
  return git('rev-parse', 'HEAD');
};
const pkg = (exports: Record<string, unknown>, extra = {}): string => JSON.stringify({ name: 'gods-eye-view', exports, ...extra }, null, 2);
const EXPORTS = { './used': './src/used.js', './planned': { node: './src/planned.js' }, './other': './src/other.js' };
/** Commits on the stand-in upstream branch, then returns to ours. */
const upstream = (message: string, files: Record<string, string>): void => {
  git('checkout', '-q', 'theirs');
  commit(message, files);
  git('checkout', '-q', 'main');
};
const report = () => buildReport({ repo, to: 'theirs', fetch: false });

beforeAll(() => {
  repo = template = mkdtempSync(join(tmpdir(), 'ow-upstream-'));
  git('init', '-q', '-b', 'main');
  const base = commit('base', {
    '.gitignore': 'a\n',
    'package.json': pkg(EXPORTS),
    'LICENSE': 'MIT\n',
    'src/used.js': "import { d } from './deep.js';\nimport './i18n/en.json';\nexport const u = d;\n",
    'src/deep.js': 'export const d = 1;\n',
    'src/i18n/en.json': '{}\n',
    'src/planned.js': 'export const p = 1;\n',
    'src/other.js': 'export const o = 1;\n',
  });
  git('branch', 'theirs');
  commit('game', {
    '.gitignore': 'a\nb\n',
    'game/upstream.json': JSON.stringify({ base, ourEdits: ['.gitignore'], planned: ['./planned'], licence: ['LICENSE', 'public/'], quiet: ['src/i18n/'] }),
    'game/packages/gev-kit/src/index.ts': "export { u } from 'gods-eye-view/used';\n",
  });
});
beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'ow-upstream-'));
  cpSync(template, repo, { recursive: true });
});
afterEach(() => rmSync(repo, { recursive: true, force: true, maxRetries: 3 }));
afterAll(() => rmSync(template, { recursive: true, force: true, maxRetries: 3 }));

describe('upstream check', () => {
  it('says so when there is nothing to merge', () => {
    expect(report()).toMatchObject({ verdict: 'up-to-date', behind: 0 });
  });

  it('is up to date, not blocked, when asked about an older commit than the merged one', () => {
    git('branch', 'old', 'theirs');
    upstream('other work', { 'src/other.js': 'export const o = 2;\n' });
    git('merge', '-q', '--no-ff', '--no-commit', 'theirs');
    recordBase(repo, 'theirs');
    git('commit', '-q', '-am', 'merge');
    expect(buildReport({ repo, to: 'old', fetch: false })).toMatchObject({ verdict: 'up-to-date', blockers: [], notes: [] });
  });

  it('is clear when upstream only touched parts we do not use', () => {
    upstream('other work', { 'src/other.js': 'export const o = 2;\n' });
    const r = report();
    expect(r).toMatchObject({ verdict: 'clear', behind: 1, blockers: [] });
    expect(r.ignored.map((c: { title: string }) => c.title)).toEqual(['other work']);
  });

  it('follows imports, so a change deep under a used export is ours to read', () => {
    upstream('deep change', { 'src/deep.js': 'export const d = 2;\n' });
    const r = report();
    expect(r.verdict).toBe('review');
    expect(r.used).toMatchObject([{ title: 'deep change', hits: ['src/deep.js'] }]);
  });

  it('ignores translation files, which almost every upstream change touches', () => {
    upstream('new words', { 'src/i18n/en.json': '{"a":1}\n' });
    expect(report()).toMatchObject({ verdict: 'clear', used: [] });
  });

  it('separates planned parts and licence changes', () => {
    upstream('planned change', { 'src/planned.js': 'export const p = 2;\n' });
    upstream('new picture', { 'public/x.txt': 'x' });
    const r = report();
    expect(r.planned.map((c: { title: string }) => c.title)).toEqual(['planned change']);
    expect(r.licence.map((c: { title: string }) => c.title)).toEqual(['new picture']);
    expect(r.ignored).toEqual([]);
  });

  it('reads the pull request title from a merge commit', () => {
    git('checkout', '-q', '-b', 'pr', 'theirs');
    commit('wip', { 'src/other.js': 'export const o = 3;\n' });
    git('checkout', '-q', 'theirs');
    git('merge', '-q', '--no-ff', '-m', 'Merge pull request #7 from x/y', '-m', 'A readable title', 'pr');
    git('checkout', '-q', 'main');
    expect(report().ignored).toMatchObject([{ title: 'A readable title', pr: 7, files: ['src/other.js'] }]);
  });

  it('blocks when an export the game imports is gone, warns when a planned one is', () => {
    upstream('drop exports', { 'package.json': pkg({ './other': './src/other.js', './fresh': './src/other.js' }) });
    const r = report();
    expect(r.verdict).toBe('blocked');
    expect(r.blockers.join('\n')).toContain('./used');
    expect(r.notes.join('\n')).toContain('./planned');
    expect(r.newExports).toEqual(['./fresh']);
  });

  it('reports added dependencies', () => {
    upstream('dep', { 'package.json': pkg(EXPORTS, { dependencies: { clipper: '1.0.0' } }) });
    const r = report();
    expect(r.verdict).toBe('review');
    expect(r.dependencies).toEqual(['+ clipper 1.0.0']);
  });

  it('blocks on a merge conflict', () => {
    upstream('ignore file', { '.gitignore': 'a\nc\n' });
    expect(report().blockers.join('\n')).toMatch(/conflict.*\.gitignore/i);
  });

  it('blocks when we edited a GEV file', () => {
    commit('bad edit', { 'src/other.js': 'export const o = 9;\n' });
    upstream('deep change', { 'src/deep.js': 'export const d = 2;\n' });
    expect(report().blockers.join('\n')).toContain('src/other.js');
  });

  it('blocks when uncommitted work overlaps the merge, and ignores other dirty files', () => {
    upstream('new file', { 'src/new.js': '1\n' });
    put({ 'notes.txt': 'mine' });
    expect(report().verdict).toBe('clear');
    put({ 'src/new.js': 'mine' });
    expect(report().blockers.join('\n')).toContain('src/new.js');
  });

  it('records the merged commit while the merge is still uncommitted', () => {
    upstream('other work', { 'src/other.js': 'export const o = 2;\n' });
    git('merge', '-q', '--no-ff', '--no-commit', 'theirs');
    const sha = recordBase(repo, 'theirs');
    expect(sha).toBe(git('rev-parse', 'theirs'));
    expect(JSON.parse(readFileSync(join(repo, 'game/upstream.json'), 'utf8'))).toMatchObject({ base: sha, planned: ['./planned'] });
  });

  it('prints the verdict and the exact commit to merge', () => {
    upstream('deep change', { 'src/deep.js': 'export const d = 2;\n' });
    const text = formatReport(report());
    expect(text).toContain('REVIEW');
    expect(text).toContain('deep change');
    expect(text).toContain(`git merge --no-ff --no-commit ${git('rev-parse', 'theirs')}`);
  });
});
