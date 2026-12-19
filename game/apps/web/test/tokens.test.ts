import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const src = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
const read = (f: string): string => readFileSync(join(src, f), 'utf8');
const readme = readFileSync(join(src, '../../../../docs/reference/design/README.md'), 'utf8');

/** Every hex colour of a stylesheet or component, lower-cased. */
const hexes = (text: string): string[] => [...text.matchAll(/#[0-9a-fA-F]{6}\b/g)].map((m) => m[0].toLowerCase());
const channel = (v: number): number => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}
const token = (css: string, name: string): string => new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`).exec(css)![1]!.toLowerCase();

describe('design tokens', () => {
  const tokens = read('tokens.css');
  const palette = [...readme.matchAll(/\| `(#[0-9A-Fa-f]{6})` \|/g)].map((m) => m[1]!.toLowerCase());

  it('carry every colour of the palette in docs/reference/design/README.md', () => {
    expect(palette).toHaveLength(9);
    for (const hex of palette) expect(hexes(tokens), hex).toContain(hex);
  });

  it('are the only place a colour of the palette is spelled: the style sheet and components use the variables', () => {
    const rest = ['style.css', 'components/HomeView.vue', 'components/RoundView.vue', 'components/ResultView.vue', 'components/IntroCard.vue', 'components/CreditsView.vue'];
    for (const f of rest) expect(hexes(read(f)).filter((h) => palette.includes(h)), f).toEqual([]);
  });

  it('puts dark text on the orange button, at AA contrast', () => {
    const action = token(tokens, '--ow-action');
    const bg = token(tokens, '--ow-bg');
    expect(tokens).toMatch(/--ow-on-action:\s*var\(--ow-bg\)/);
    expect(read('style.css')).toMatch(/button\.btn\s*\{[^}]*color:\s*var\(--ow-on-action\)[^}]*background:\s*var\(--ow-action\)/s);
    expect(contrast(bg, action)).toBeGreaterThanOrEqual(4.5);
    // white text on the same orange would fail, which is why it is dark
    expect(contrast(token(tokens, '--ow-text'), action)).toBeLessThan(4.5);
  });

  it('every text and surface pair the screens use passes AA (4.5:1)', () => {
    const t = (n: string): string => token(tokens, n);
    const pairs: [string, string][] = [
      ['--ow-text', '--ow-bg'],
      ['--ow-text', '--ow-panel'],
      ['--ow-text', '--ow-panel-raised'],
      ['--ow-text-soft', '--ow-panel'],
      ['--ow-text-soft', '--ow-panel-raised'],
      ['--ow-tech', '--ow-bg'],
      ['--ow-tech', '--ow-panel'],
      ['--ow-accent', '--ow-panel'],
      ['--ow-accent', '--ow-bg'],
      ['--ow-bg', '--ow-tech'],
      ['--ow-bg', '--ow-action'],
    ];
    for (const [fg, bg] of pairs) expect(contrast(t(fg), t(bg)), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
  });
});
