import { expect, test } from '@playwright/test';
import { expectOnlyOwnOrigin, km, pinOn, waitForSurface, watch } from './helpers.ts';

/** The light mode: the MapLibre map in its globe projection. Cesium's code must not be downloaded at all. */
function noCesium(probe: ReturnType<typeof watch>): void {
  const urls = probe.requests.map((r) => r.url);
  expect(urls.filter((u) => /\/cesium\/|\/basemap\/|\/assets\/globe-/.test(u)), 'requests for Cesium or its files').toEqual([]);
  expect(probe.jsBodies.length, 'some scripts were read').toBeGreaterThan(1);
  // `czm_` is the prefix of Cesium's own shader library: it is in no other script
  expect(probe.jsBodies.filter((b) => b.text.includes('czm_')).map((b) => b.url), 'a script with Cesium in it').toEqual([]);
}

test('plays the same 5-round Classic match in light mode, and Cesium is never downloaded', async ({ page, baseURL }) => {
  const probe = watch(page);
  await page.goto('/?surface=light');
  await waitForSurface(page);
  await expect(page.getByTestId('surface')).toHaveAttribute('data-surface', 'map');
  await page.getByTestId('play-classic').click();

  let sum = 0;
  for (let round = 1; round <= 5; round++) {
    await expect(page.getByTestId('round-counter')).toContainText(`${round} / 5`);
    await expect(page.locator('[data-phase=round]')).toBeVisible();
    await waitForSurface(page);
    await expect(page.getByTestId('surface')).toHaveAttribute('data-surface', 'map');
    const img = page.getByTestId('clue-image');
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
    await pinOn(page, round, 'right');
    await expect(page.getByTestId('guess-button')).toBeEnabled();
    await page.getByTestId('guess-button').click();

    await expect(page.getByTestId('result-view')).toBeVisible();
    await expect(page.getByTestId('surface')).toHaveAttribute('data-descent', 'done');
    const answer = probe.answers[round - 1]!;
    const [lat, lon] = (await page.getByTestId('surface').getAttribute('data-centre'))!.split(',').map(Number);
    expect(km({ lat: lat!, lon: lon! }, { lat: answer.lat!, lon: answer.lon! }), `round ${round}: map centre to answer`).toBeLessThan(50);
    const points = Number((await page.getByTestId('result-points').innerText()).match(/\d+/)![0]);
    expect(points).toBeLessThanOrEqual(5000);
    sum += points;
    await page.getByTestId('next-round').click();
  }
  expect(Number((await page.getByTestId('final-total').innerText()).trim())).toBe(sum);
  expectOnlyOwnOrigin(probe, baseURL!);
  noCesium(probe);
});

test('the setting switches the surface, and a weak device gets the light map by itself', async ({ page }) => {
  const probe = watch(page);
  await page.addInitScript(() => Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 2 }));
  await page.goto('/');
  await waitForSurface(page);
  await expect(page.getByTestId('surface')).toHaveAttribute('data-surface', 'map');
  await expect(page.getByTestId('surface-setting')).toHaveValue('auto');
  noCesium(probe);
  await page.getByTestId('surface-setting').selectOption('globe');
  await expect(page.getByTestId('surface')).toHaveAttribute('data-surface', 'globe');
  await waitForSurface(page);
  expect(probe.requests.some((r) => /\/assets\/globe-/.test(r.url)), 'choosing the globe loads it').toBe(true);
  await page.getByTestId('surface-setting').selectOption('light');
  await expect(page.getByTestId('surface')).toHaveAttribute('data-surface', 'map');
});

test('the sources are credited in the game', async ({ page }) => {
  await page.goto('/?surface=light');
  await page.getByTestId('open-credits').click();
  const text = await page.getByTestId('credits-view').innerText();
  for (const source of ['NASA Blue Marble', 'NASA Black Marble', 'CelesTrak', 'Panoramax', 'Natural Earth', "God's Eye View", 'CesiumJS', 'MapLibre']) expect(text).toContain(source);
  await page.getByTestId('credits-close').click();
  await expect(page.getByTestId('credits-view')).toHaveCount(0);
});
