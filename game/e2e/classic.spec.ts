import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/** Click the guess minimap somewhere new each round, then GUESS. */
async function dropPinAndGuess(page: Page, round: number): Promise<void> {
  const map = page.getByTestId('guess-map').locator('canvas.maplibregl-canvas');
  await expect(map).toBeVisible();
  await map.click({ position: { x: 120 + round * 40, y: 100 + round * 25 } });
  const guess = page.getByTestId('guess-button');
  await expect(guess).toBeEnabled();
  await guess.click();
}

async function expectClueImageLoaded(page: Page): Promise<void> {
  const img = page.getByTestId('clue-image');
  await expect(img).toBeVisible();
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
}

test('plays a full 5-round Classic match against the local server and sees a final total', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('play-classic').click();

  let sum = 0;
  for (let round = 1; round <= 5; round++) {
    await expect(page.getByTestId('round-counter')).toContainText(`${round} / 5`);
    await expectClueImageLoaded(page);
    await dropPinAndGuess(page, round);

    const result = page.getByTestId('result-view');
    await expect(result).toBeVisible();
    const points = Number((await page.getByTestId('result-points').innerText()).match(/\d+/)![0]);
    expect(points).toBeGreaterThanOrEqual(0);
    expect(points).toBeLessThanOrEqual(5000);
    sum += points;
    // The result view draws the line from the guess to the answer.
    await expect(page.getByTestId('result-map')).toHaveAttribute('data-line-ready', 'true');
    await expect(page.getByTestId('result-map')).toHaveAttribute('data-has-line', 'true');
    await expect(page.getByTestId('answer-country')).not.toBeEmpty();
    await expect(page.getByTestId('result-row')).toHaveCount(1);
    await expect(page.getByTestId('ai-tag')).toHaveCount(0);
    await page.getByTestId('next-round').click();
  }

  const total = Number((await page.getByTestId('final-total').innerText()).trim());
  expect(total).toBe(sum);
  expect(total).toBeGreaterThanOrEqual(0);
  expect(total).toBeLessThanOrEqual(25_000);
});

test('shows the "AI" tag on a bot opponent\'s result row, and not on the human', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('play-bot').click();
  await expectClueImageLoaded(page);
  await dropPinAndGuess(page, 1);

  await expect(page.getByTestId('result-view')).toBeVisible();
  const rows = page.getByTestId('result-row');
  await expect(rows).toHaveCount(2);
  await expect(page.getByTestId('ai-tag')).toHaveCount(1);
  const botRow = rows.filter({ hasNot: page.getByText('(you)') });
  await expect(botRow).toHaveCount(1);
  await expect(botRow.getByTestId('ai-tag')).toHaveText('AI');
  await expect(rows.filter({ hasText: '(you)' }).getByTestId('ai-tag')).toHaveCount(0);
});
