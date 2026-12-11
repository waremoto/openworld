// Runs the Playwright end-to-end tests. It makes sure a headless Chromium is installed and, on a Linux box that lacks
// Chromium's shared libraries and where you are not root, fetches them from Debian into .cache/browser-libs (no sudo).
import { execFileSync, spawnSync } from 'node:child_process';
import { gunzipSync } from 'node:zlib';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const libs = join(root, '.cache', 'browser-libs');
const libDir = join(libs, 'root', 'usr', 'lib', 'x86_64-linux-gnu');
const fontsConf = join(libs, 'fonts.conf');
const run = (cmd, args, env = process.env) => spawnSync(cmd, args, { cwd: root, stdio: 'inherit', env }).status ?? 1;

if (run('npx', ['playwright', 'install', 'chromium']) !== 0) process.exit(1);

async function canLaunch(env) {
  const probe = `import { chromium } from '@playwright/test'; const b = await chromium.launch(); const p = await b.newPage(); await p.setContent('<h1>ok</h1>'); await p.textContent('h1'); await b.close();`;
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', probe], { cwd: root, env, encoding: 'utf8' });
  return { ok: r.status === 0, output: `${r.stdout}${r.stderr}` };
}

let env = process.env;
let probe = await canLaunch(env);
if (!probe.ok && process.platform === 'linux') {
  // A bare box (no root, no system libraries or fonts): borrow Debian's, unpacked under .cache.
  if (!existsSync(libDir)) {
    console.log('Chromium cannot start here; fetching its system libraries and a font from Debian into .cache/browser-libs (no root needed)...');
    await fetchLibs();
  }
  env = { ...process.env, LD_LIBRARY_PATH: [libDir, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') };
  if (!existsSync('/etc/fonts/fonts.conf')) env.FONTCONFIG_FILE = fontsConf;
  probe = await canLaunch(env);
}
if (!probe.ok) {
  console.error(`Cannot launch headless Chromium:\n${probe.output}\nOn Debian or Ubuntu as root: npx playwright install-deps chromium`);
  process.exit(1);
}
process.exit(run('npx', ['playwright', 'test', ...process.argv.slice(2)], env));

async function fetchLibs() {
  const base = 'https://deb.debian.org/debian/';
  const index = gunzipSync(Buffer.from(await (await fetch(`${base}dists/trixie/main/binary-amd64/Packages.gz`)).arrayBuffer())).toString('utf8');
  const packages = new Map();
  for (const block of index.split('\n\n')) {
    const f = Object.fromEntries([...block.matchAll(/^([A-Za-z-]+): (.*)$/gm)].map((m) => [m[1], m[2]]));
    if (f.Package) packages.set(f.Package, f);
    for (const p of (f.Provides ?? '').split(',').map((s) => s.trim().split(' ')[0]).filter(Boolean)) if (!packages.has(p)) packages.set(p, f);
  }
  const installed = (name) => {
    try {
      execFileSync('dpkg', ['-s', name], { stdio: 'ignore' });
      return true;
    } catch {
      return false;
    }
  };
  const wanted = ['libglib2.0-0t64', 'libnspr4', 'libnss3', 'libatk1.0-0t64', 'libatk-bridge2.0-0t64', 'libdbus-1-3', 'libx11-6', 'libxcomposite1', 'libxdamage1', 'libxext6', 'libxfixes3', 'libxrandr2', 'libgbm1', 'libxcb1', 'libxkbcommon0', 'libasound2t64', 'libatspi2.0-0t64', 'fonts-dejavu-core'];
  const seen = new Set();
  const need = new Map();
  const todo = [...wanted];
  while (todo.length) {
    const name = todo.pop();
    if (seen.has(name)) continue;
    seen.add(name);
    const f = packages.get(name);
    if (!f || installed(f.Package)) continue;
    need.set(f.Package, f);
    for (const dep of (f.Depends ?? '').split(',')) {
      const first = dep.trim().split('|')[0].trim().split(' ')[0].split(':')[0];
      if (first) todo.push(first);
    }
  }
  const out = join(root, '.cache', 'browser-libs');
  mkdirSync(join(out, 'debs'), { recursive: true });
  for (const f of need.values()) {
    const deb = join(out, 'debs', f.Filename.split('/').pop());
    writeFileSync(deb, Buffer.from(await (await fetch(base + f.Filename)).arrayBuffer()));
    execFileSync('dpkg-deb', ['-x', deb, join(out, 'root')]);
  }
  writeFileSync(
    fontsConf,
    `<?xml version="1.0"?>\n<!DOCTYPE fontconfig SYSTEM "fonts.dtd">\n<fontconfig>\n  <dir>${join(out, 'root', 'usr', 'share', 'fonts')}</dir>\n  <cachedir>${join(out, 'fc-cache')}</cachedir>\n</fontconfig>\n`,
  );
}
