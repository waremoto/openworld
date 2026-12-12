// Compares this fork with God's Eye View (GEV) and says what a merge would bring and which of it we have to read.
// It never merges and never edits GEV's source. Policy: docs/reference/upstream-sync.md.
//   npm run upstream                   fetch, then report on upstream's main
//   npm run upstream -- --to v0.5.0    report on a tag or commit instead
//   npm run upstream -- --all          also list every change that does not reach us
//   npm run upstream -- --no-fetch     use what is already fetched
//   npm run upstream -- --record       after `git merge`: write the merged commit to upstream.json
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const URL_UPSTREAM = 'https://github.com/bilawalsidhu/gods-eye-view.git';
const MAIN = 'upstream/main';
const CONFIG = 'game/upstream.json';
const SOURCE = /\.(ts|tsx|js|mjs|vue)$/;

function runGit(repo, args) {
  const r = spawnSync('git', ['-c', 'core.quotePath=false', ...args], { cwd: repo, encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.error) throw r.error;
  return r;
}
function git(repo, ...args) {
  const r = runGit(repo, args);
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${r.stderr.trim()}`);
  return r.stdout.trimEnd();
}
const lines = (text) => text.split('\n').filter(Boolean);
const readConfig = (repo) => JSON.parse(readFileSync(join(repo, CONFIG), 'utf8'));
const packageAt = (repo, ref) => JSON.parse(git(repo, 'show', `${ref}:package.json`));

/** Every file an export entry points at, whichever condition (node, default...) names it. */
function targets(entry) {
  if (typeof entry === 'string') return [posix.normalize(entry)];
  return Object.values(entry ?? {}).flatMap(targets);
}

/** The GEV exports that source files under game/ import, such as './render/contract'. */
function usedExports(repo) {
  const found = new Set();
  const visit = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!['node_modules', 'dist', '.cache', 'test-results'].includes(entry.name)) visit(path);
      } else if (SOURCE.test(entry.name) && !/^upstream\.(test\.ts|mjs)$/.test(entry.name)) {
        for (const m of readFileSync(path, 'utf8').matchAll(/(?:from|import|import\(|require\()\s*['"]gods-eye-view(\/[^'"?]+)?/g)) found.add(`.${m[1] ?? ''}`);
      }
    }
  };
  visit(join(repo, 'game'));
  return [...found].sort();
}

/** The files behind some exports, following relative imports, workers and JSON all the way down. */
function reach(repo, exportsMap, names) {
  const seen = new Set();
  const todo = names.flatMap((name) => targets(exportsMap[name]));
  while (todo.length) {
    const file = todo.pop();
    if (seen.has(file) || !existsSync(join(repo, file))) continue;
    seen.add(file);
    if (!SOURCE.test(file)) continue;
    const source = readFileSync(join(repo, file), 'utf8');
    for (const m of source.matchAll(/(?:from|import|import\(|new URL\()\s*['"](\.{1,2}\/[^'"?]+)/g)) todo.push(posix.join(posix.dirname(file), m[1]));
  }
  return seen;
}

/** Upstream's changes, one per merged pull request or direct commit, with the files each one touched. */
function changesBetween(repo, base, head) {
  const out = git(repo, 'log', '--first-parent', '--diff-merges=first-parent', '--name-only', '--no-renames', '--format=%x01%h%x02%s%x02%b%x02', `${base}..${head}`);
  return out.split('\x01').filter(Boolean).map((block) => {
    const [sha, subject, body, files] = block.split('\x02');
    const pr = subject.match(/^Merge pull request #(\d+)/)?.[1] ?? subject.match(/\(#(\d+)\)$/)?.[1];
    const merged = subject.startsWith('Merge pull request');
    return { sha, pr: pr ? Number(pr) : null, title: (merged && lines(body)[0]) || subject.replace(/ \(#\d+\)$/, ''), files: lines(files) };
  });
}

function dependencyChanges(before, after) {
  const changes = [];
  const a = before.dependencies ?? {};
  const b = after.dependencies ?? {};
  for (const name of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (!(name in a)) changes.push(`+ ${name} ${b[name]}`);
    else if (!(name in b)) changes.push(`- ${name} ${a[name]}`);
    else if (a[name] !== b[name]) changes.push(`~ ${name} ${a[name]} -> ${b[name]}`);
  }
  if (before.engines?.node !== after.engines?.node) changes.push(`~ node ${before.engines?.node} -> ${after.engines?.node}`);
  return changes;
}

/** Paths with uncommitted work, staged, unstaged or untracked. */
function dirtyPaths(repo) {
  const entries = git(repo, 'status', '--porcelain=v1', '-z', '--no-renames', '--untracked-files=all').split('\0').filter(Boolean);
  return new Set(entries.map((e) => e.slice(3)));
}

export function buildReport({ repo, to = MAIN, fetch = true }) {
  const config = readConfig(repo);
  if (fetch) {
    if (runGit(repo, ['remote', 'get-url', 'upstream']).status !== 0) throw new Error(`No "upstream" remote. Add it once:\n  git remote add upstream ${URL_UPSTREAM}`);
    git(repo, 'fetch', '--quiet', 'upstream', 'main', '--tags');
  }
  const head = git(repo, 'rev-parse', '--verify', `${to}^{commit}`);
  const base = git(repo, 'merge-base', 'HEAD', head);
  // Asked about an older commit than the one we already merged: our own state is still judged by the merged one.
  const merged = runGit(repo, ['merge-base', '--is-ancestor', base, config.base]).status === 0 && runGit(repo, ['merge-base', '--is-ancestor', config.base, 'HEAD']).status === 0 ? config.base : base;
  const behind = Number(git(repo, 'rev-list', '--count', `HEAD..${head}`));
  const report = {
    to, head, base, behind, baseDate: git(repo, 'log', '-1', '--format=%cs', base), headDate: git(repo, 'log', '-1', '--format=%cs', head),
    changes: 0, files: 0, blockers: [], notes: [], used: [], planned: [], licence: [], ignored: [], newExports: [], dependencies: [],
  };

  // Upstream's files that we changed or deleted. Files we added are not in this list.
  const edited = lines(git(repo, 'diff', '--name-only', '--no-renames', '--diff-filter=MDT', merged, 'HEAD')).filter((f) => !f.startsWith('game/') && !config.ourEdits.includes(f));
  if (edited.length) report.blockers.push(`We edited GEV's own files: ${edited.join(', ')}. Undo it, or record the reason and add the path to ourEdits in ${CONFIG}.`);
  if (config.base !== merged) report.notes.push(`${CONFIG} records ${config.base.slice(0, 9)} but the last merged commit is ${merged.slice(0, 9)}. Run: npm run upstream -- --record`);
  if (behind === 0) return { ...report, verdict: edited.length ? 'blocked' : 'up-to-date' };

  const merge = runGit(repo, ['merge-tree', '--write-tree', '--name-only', '--no-messages', 'HEAD', head]);
  if (merge.status === 1) report.blockers.push(`Merge conflict in: ${[...new Set(lines(merge.stdout).slice(1))].join(', ')}`);
  else if (merge.status !== 0) throw new Error(`git merge-tree failed: ${merge.stderr.trim()}`);

  const changedFiles = lines(git(repo, 'diff', '--name-only', '--no-renames', base, head));
  report.files = changedFiles.length;
  const dirty = dirtyPaths(repo);
  const overlap = changedFiles.filter((f) => dirty.has(f));
  if (overlap.length) report.blockers.push(`Uncommitted work overlaps the merge: ${overlap.join(', ')}`);

  const before = packageAt(repo, base);
  const after = packageAt(repo, head);
  const used = usedExports(repo);
  const moved = (name) => !(name in after.exports) ? 'is gone' : JSON.stringify(before.exports[name]) !== JSON.stringify(after.exports[name]) ? 'points at another file' : null;
  for (const name of used) {
    const change = moved(name);
    if (change === 'is gone') report.blockers.push(`The game imports gods-eye-view export ${name}, which upstream does not publish`);
    else if (change) report.notes.push(`Export ${name}, used by the game, ${change}`);
  }
  for (const name of config.planned) {
    const change = moved(name);
    if (change && !used.includes(name)) report.notes.push(`Planned export ${name} ${change}`);
  }
  report.newExports = Object.keys(after.exports).filter((name) => !(name in before.exports));
  report.dependencies = dependencyChanges(before, after);

  const usedFiles = reach(repo, before.exports, used);
  const plannedFiles = reach(repo, before.exports, config.planned);
  const isQuiet = (f) => (config.quiet ?? []).some((p) => f.startsWith(p));
  const isLicence = (f) => config.licence.some((p) => (p.endsWith('/') ? f.startsWith(p) : f === p));
  const changes = changesBetween(repo, base, head);
  report.changes = changes.length;
  for (const change of changes) {
    const groups = [['used', (f) => usedFiles.has(f) && !isQuiet(f)], ['planned', (f) => plannedFiles.has(f) && !isQuiet(f)], ['licence', isLicence]];
    let matters = false;
    for (const [group, test] of groups) {
      const hits = change.files.filter(test);
      if (!hits.length || (group === 'planned' && report.used.some((c) => c.sha === change.sha))) continue;
      report[group].push({ ...change, hits });
      matters = true;
    }
    if (!matters) report.ignored.push(change);
  }

  const toRead = report.notes.length + report.used.length + report.planned.length + report.licence.length + report.dependencies.length;
  return { ...report, verdict: report.blockers.length ? 'blocked' : toRead ? 'review' : 'clear' };
}

/** Writes the merged upstream commit to upstream.json. Works before the merge is committed. */
export function recordBase(repo, to = MAIN) {
  const merging = runGit(repo, ['rev-parse', '--verify', '--quiet', 'MERGE_HEAD']);
  const sha = merging.status === 0 ? lines(merging.stdout)[0] : git(repo, 'merge-base', 'HEAD', to);
  if (runGit(repo, ['merge-base', '--is-ancestor', sha, to]).status !== 0) throw new Error(`${sha} is not a commit of ${to}; the merge in progress is something else`);
  const path = join(repo, CONFIG);
  writeFileSync(path, `${JSON.stringify({ ...readConfig(repo), base: sha }, null, 2)}\n`);
  return sha;
}

const VERDICTS = {
  'up-to-date': 'UP TO DATE: nothing to merge.',
  clear: 'CLEAR: nothing in this merge reaches us.',
  review: 'REVIEW: it merges cleanly; read the changes listed above first.',
  blocked: 'BLOCKED: fix the blockers above before merging.',
};

export function formatReport(r, { all = false } = {}) {
  const out = [`God's Eye View: ${r.behind} commits behind ${r.to} (${r.changes} changes, ${r.files} files)`, `Last merged ${r.base.slice(0, 9)} of ${r.baseDate}; comparing with ${r.head.slice(0, 9)} of ${r.headDate}`];
  const section = (title, items) => items.length && out.push('', `${title} (${items.length})`, ...items.map((i) => `  ${i}`));
  const label = (c) => `${c.pr ? `PR ${c.pr}` : c.sha}  ${c.title}`;
  const withHits = (c) => `${label(c)}\n      ${c.hits.slice(0, 3).join(', ')}${c.hits.length > 3 ? ` and ${c.hits.length - 3} more` : ''}`;
  section('BLOCKERS', r.blockers);
  section('NOTES', r.notes);
  section('READ: changes code the game uses', r.used.map(withHits));
  section('READ: licences, data and media', r.licence.map(withHits));
  section('READ: dependencies', r.dependencies);
  section('SKIM: changes code we plan to use', r.planned.map(withHits));
  section('NEW: exports we could use', r.newExports);
  if (all) section('IGNORE: does not reach us', r.ignored.map(label));
  else if (r.ignored.length) out.push('', `IGNORE: ${r.ignored.length} changes do not reach us (--all lists them)`);
  out.push('', VERDICTS[r.verdict]);
  if (r.verdict === 'review' || r.verdict === 'clear') out.push('To merge, from the repository root:', `  git merge --no-ff --no-commit ${r.head}`, 'Then follow docs/reference/upstream-sync.md, step 3.');
  return out.join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
  try {
    const at = args.indexOf('--to');
    if (at >= 0 && !args[at + 1]) throw new Error('--to needs a tag or commit');
    const to = at >= 0 ? args[at + 1] : MAIN;
    const unknown = args.filter((a, i) => !['--to', '--all', '--no-fetch', '--record'].includes(a) && !(at >= 0 && i === at + 1));
    if (unknown.length) throw new Error(`Unknown option: ${unknown.join(' ')}`);
    if (args.includes('--record')) console.log(`Recorded ${recordBase(repo, to)} in ${CONFIG}`);
    else {
      const report = buildReport({ repo, to, fetch: !args.includes('--no-fetch') });
      console.log(formatReport(report, { all: args.includes('--all') }));
      if (report.verdict === 'blocked') process.exitCode = 1;
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
