import { expect, test } from '@playwright/test';
import { expectOnlyOwnOrigin, km, landAndSea, pinOn, waitForSurface, watch } from './helpers.ts';

/** Classic on the Cesium globe, from Play to the final total. `?surface=globe` asks for it whatever the machine. */
test('plays a full 5-round Classic match on the Cesium globe, with a descent that ends at the answer', async ({ page, baseURL }) => {
  const probe = watch(page);
  await page.goto('/?surface=globe');
  await expect(page.getByTestId('home-view')).toBeVisible();
  await waitForSurface(page);
  await expect(page.getByTestId('surface')).toHaveAttribute('data-surface', 'globe');
  await page.getByTestId('play-classic').click();
  await expect(page.getByTestId('intro-card')).toBeVisible();

  let sum = 0;
  for (let round = 1; round <= 5; round++) {
    await expect(page.getByTestId('round-counter')).toContainText(`${round} / 5`);
    await expect(page.locator('[data-phase=round]')).toBeVisible();
    await waitForSurface(page);
    await expect(page.getByTestId('surface')).toHaveAttribute('data-surface', 'globe');
    const img = page.getByTestId('clue-image');
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);

    if (round === 1) {
      // the picture of the planet shows land and sea
      await page.waitForTimeout(1500);
      const { land, sea } = await landAndSea(await page.screenshot());
      expect(land, 'share of land pixels').toBeGreaterThan(0.03);
      expect(sea, 'share of sea pixels').toBeGreaterThan(0.03);
    }

    await expect(page.getByTestId('guess-button')).toBeDisabled();
    await pinOn(page, round, 'right');
    await expect(page.getByTestId('guess-button')).toBeEnabled();
    await page.getByTestId('guess-button').click();

    await expect(page.getByTestId('result-view')).toBeVisible();
    if (round === 2) {
      // it can be skipped
      await expect(page.getByTestId('descending')).toBeVisible();
      await page.getByTestId('skip-descent').click();
    } else if (round === 1) {
      await expect(page.getByTestId('surface')).toHaveAttribute('data-descent', 'flying');
    }
    await expect(page.getByTestId('surface')).toHaveAttribute('data-descent', 'done');
    await expect(page.getByTestId('result-points')).toBeVisible();

    // the camera ended over the answer, within 50 km
    const answer = probe.answers[round - 1]!;
    const [lat, lon] = (await page.getByTestId('surface').getAttribute('data-centre'))!.split(',').map(Number);
    expect(km({ lat: lat!, lon: lon! }, { lat: answer.lat!, lon: answer.lon! }), `round ${round}: camera to answer`).toBeLessThan(50);

    const points = Number((await page.getByTestId('result-points').innerText()).match(/\d+/)![0]);
    expect(points).toBeGreaterThanOrEqual(0);
    expect(points).toBeLessThanOrEqual(5000);
    sum += points;
    await expect(page.getByTestId('result-distance')).toContainText('km away');
    await expect(page.getByTestId('answer-country')).not.toBeEmpty();
    await expect(page.getByTestId('result-credit')).toContainText('Panoramax');
    await expect(page.getByTestId('result-row')).toHaveCount(1);
    await expect(page.getByTestId('ai-tag')).toHaveCount(0);
    await page.getByTestId('next-round').click();
  }

  const total = Number((await page.getByTestId('final-total').innerText()).trim());
  expect(total).toBe(sum);
  expect(total).toBeLessThanOrEqual(25_000);
  expectOnlyOwnOrigin(probe, baseURL!);
  expect(probe.requests.some((r) => /\/cesium\/Workers\//.test(r.url)), 'the globe loaded Cesium').toBe(true);
  expect(probe.requests.some((r) => /ion\.cesium|cesium\.com|googleapis|google\.com/.test(r.url)), 'no Cesium ion, no Google').toBe(false);
});

test('with reduced motion the camera cuts straight to the answer', async ({ page }) => {
  const probe = watch(page);
  await page.goto('/?surface=globe&motion=reduced');
  await page.getByTestId('play-classic').click();
  await waitForSurface(page);
  await expect(page.locator('[data-phase=round]')).toBeVisible();
  await pinOn(page, 1, 'right');
  await page.getByTestId('guess-button').click();
  await expect(page.getByTestId('result-points')).toBeVisible();
  await expect(page.getByTestId('surface')).toHaveAttribute('data-descent', 'done');
  await expect(page.getByTestId('descending')).toHaveCount(0);
  const answer = probe.answers[0]!;
  const [lat, lon] = (await page.getByTestId('surface').getAttribute('data-centre'))!.split(',').map(Number);
  expect(km({ lat: lat!, lon: lon! }, { lat: answer.lat!, lon: answer.lon! })).toBeLessThan(50);
});

test('shows the "AI" tag on a bot opponent\'s result row, and not on the human', async ({ page }) => {
  await page.goto('/?surface=light');
  await page.getByTestId('play-bot').click();
  await waitForSurface(page);
  await expect(page.locator('[data-phase=round]')).toBeVisible();
  await pinOn(page, 1, 'right');
  await page.getByTestId('guess-button').click();

  await expect(page.getByTestId('result-points')).toBeVisible({ timeout: 40_000 });
  const rows = page.getByTestId('result-row');
  await expect(rows).toHaveCount(2);
  await expect(page.getByTestId('ai-tag')).toHaveCount(1);
  const botRow = rows.filter({ hasNot: page.getByText('(you)') });
  await expect(botRow).toHaveCount(1);
  await expect(botRow.getByTestId('ai-tag')).toHaveText('AI');
  await expect(rows.filter({ hasText: '(you)' }).getByTestId('ai-tag')).toHaveCount(0);
});

test('a device with no WebGL sees a plain message, not a blank screen', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind: string, ...rest: unknown[]) {
      if (/webgl|experimental-webgl/.test(kind)) return null;
      return (original as (...a: unknown[]) => unknown).call(this, kind, ...rest);
    } as typeof original;
  });
  await page.goto('/');
  await expect(page.getByTestId('home-view')).toBeVisible();
  await expect(page.getByTestId('no-webgl')).toContainText('No WebGL');
  await page.getByTestId('play-classic').click();
  await expect(page.getByTestId('no-surface')).toBeVisible();
  await expect(page.getByTestId('no-surface')).toContainText('cannot draw the planet');
  await page.getByTestId('no-surface-back').click();
  await expect(page.getByTestId('home-view')).toBeVisible();
});
