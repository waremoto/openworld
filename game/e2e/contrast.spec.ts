import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { pinOn, waitForSurface } from './helpers.ts';

interface Offender {
  text: string;
  ratio: number;
  need: number;
  fg: string;
  bg: string;
}

/**
 * Every visible text on the page against its real background, by the WCAG formula: AA is 4.5 for normal text and 3 for
 * large text (24 px, or 18.66 px bold). The background is the nearest opaque one up the tree, composited over what is
 * under it; text over the canvas would have none and is reported.
 */
async function auditContrast(page: Page): Promise<{ checked: number; offenders: Offender[] }> {
  return page.evaluate(() => {
    const parse = (css: string): [number, number, number, number] => {
      const m = css.match(/rgba?\(([^)]+)\)/);
      if (!m) return [0, 0, 0, 0];
      const [r = 0, g = 0, b = 0, a = 1] = m[1]!.split(/[ ,/]+/).filter(Boolean).map(Number);
      return [r, g, b, a];
    };
    const lum = ([r, g, b]: number[]): number => {
      const c = (v: number): number => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
      return 0.2126 * c(r!) + 0.7152 * c(g!) + 0.0722 * c(b!);
    };
    const ratio = (a: number[], b: number[]): number => {
      const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
      return (hi! + 0.05) / (lo! + 0.05);
    };
    /** The colour behind an element, blending translucent layers over the next one down. */
    const backdrop = (el: Element): number[] | null => {
      const layers: [number, number, number, number][] = [];
      for (let e: Element | null = el; e; e = e.parentElement) {
        const c = parse(getComputedStyle(e).backgroundColor);
        if (c[3] > 0) layers.push(c);
        if (c[3] >= 1) break;
        if (!e.parentElement) return null;
      }
      if (!layers.length || layers.at(-1)![3] < 1) return null;
      let [r, g, b] = layers.pop()!;
      while (layers.length) {
        const [lr, lg, lb, la] = layers.pop()!;
        r = lr * la + r * (1 - la);
        g = lg * la + g * (1 - la);
        b = lb * la + b * (1 - la);
      }
      return [r, g, b];
    };
    const offenders: { text: string; ratio: number; need: number; fg: string; bg: string }[] = [];
    let checked = 0;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const seen = new Set<Element>();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const el = node.parentElement;
      const text = node.textContent?.trim();
      if (!el || !text || seen.has(el)) continue;
      if (['SCRIPT', 'STYLE', 'OPTION'].includes(el.tagName)) continue;
      const style = getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      if (style.visibility === 'hidden' || style.display === 'none' || rect.width === 0 || rect.height === 0 || Number(style.opacity) === 0) continue;
      if (el.closest('[disabled]') && el.closest('button')) continue;
      seen.add(el);
      checked++;
      const fg = parse(style.color);
      const bg = backdrop(el);
      const size = parseFloat(style.fontSize);
      const bold = Number(style.fontWeight) >= 700;
      const need = size >= 24 || (size >= 18.66 && bold) ? 3 : 4.5;
      if (!bg) {
        offenders.push({ text, ratio: 0, need, fg: style.color, bg: 'none (over the canvas)' });
        continue;
      }
      const onBg = fg[3] < 1 ? [fg[0] * fg[3] + bg[0]! * (1 - fg[3]), fg[1] * fg[3] + bg[1]! * (1 - fg[3]), fg[2] * fg[3] + bg[2]! * (1 - fg[3])] : fg.slice(0, 3);
      const r = ratio(onBg, bg);
      if (r < need) offenders.push({ text: text.slice(0, 40), ratio: Math.round(r * 100) / 100, need, fg: style.color, bg: `rgb(${bg.map(Math.round).join(',')})` });
    }
    return { checked, offenders };
  });
}

async function expectAA(page: Page, screen: string): Promise<void> {
  const { checked, offenders } = await auditContrast(page);
  expect(checked, `${screen}: texts looked at`).toBeGreaterThan(3);
  expect(offenders, `${screen}: text below AA`).toEqual([]);
}

test('text and buttons pass AA contrast on the home, intro, round and reveal screens', async ({ page }) => {
  await page.goto('/?surface=globe');
  await waitForSurface(page);
  await expect(page.getByTestId('play-classic')).toBeVisible();
  await expectAA(page, 'home');

  // the orange button has dark text
  const button = page.getByTestId('play-classic');
  expect(await button.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgb(255, 90, 31)');
  expect(await button.evaluate((el) => getComputedStyle(el).color)).toBe('rgb(5, 8, 15)');

  await page.getByTestId('play-classic').click();
  await expect(page.getByTestId('intro-card')).toBeVisible();
  await page.waitForTimeout(450); // past the card's fade-in, before it leaves
  await expectAA(page, 'intro');

  await expect(page.locator('[data-phase=round]')).toBeVisible();
  await waitForSurface(page);
  await expectAA(page, 'round, before a pin (the Guess button is disabled)');
  await pinOn(page, 1, 'right');
  await expect(page.getByTestId('guess-button')).toBeEnabled();
  await expectAA(page, 'round, pinned');

  await page.getByTestId('guess-button').click();
  await expect(page.getByTestId('descending')).toBeVisible();
  await expectAA(page, 'descent');
  await page.getByTestId('skip-descent').click();
  await expect(page.getByTestId('result-points')).toBeVisible();
  await expectAA(page, 'reveal');
});

test('the Orbit Drop round and the credits pass AA contrast too', async ({ page }) => {
  await page.goto('/?surface=light');
  await page.getByTestId('open-credits').click();
  await expectAA(page, 'credits');
  await page.getByTestId('credits-close').click();
  await page.getByTestId('play-orbit').click();
  await expect(page.locator('[data-phase=round]')).toBeVisible();
  await waitForSurface(page);
  await expectAA(page, 'Orbit Drop round');
});
