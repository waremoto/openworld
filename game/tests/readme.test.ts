import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const readme = join(root, 'README.md');
const text = existsSync(readme) ? readFileSync(readme, 'utf8') : '';

describe('game/README.md', () => {
  it('exists and fits one page (60 lines, 450 words)', () => {
    expect(existsSync(readme), 'game/README.md exists').toBe(true);
    expect(text.trimEnd().split('\n').length).toBeLessThanOrEqual(60);
    expect(text.split(/\s+/).filter(Boolean).length).toBeLessThanOrEqual(450);
  });

  it('says how to run the server, the web app, the bots and the simulation', () => {
    for (const needle of ['npm ci', 'npm test', 'npm run dev -w apps/server', 'npm run dev -w apps/web', 'Play vs bot', 'npm run sim -w apps/bots -- --matches 2000']) {
      expect(text, `README mentions "${needle}"`).toContain(needle);
    }
  });

  it('every npm script it names exists in the workspace it names', () => {
    const named = [...text.matchAll(/npm run ([\w:-]+)(?: -w ([\w/.-]+))?/g)];
    expect(named.length).toBeGreaterThan(3);
    for (const [, script, workspace] of named) {
      const pkgPath = join(root, workspace ?? '', 'package.json');
      const pkg = JSON.parse(readFileSync(pkgPath, 'utf8')) as { scripts?: Record<string, string> };
      expect(pkg.scripts?.[script!], `${workspace ?? 'root'} has script ${script}`).toBeTruthy();
    }
  });
});
