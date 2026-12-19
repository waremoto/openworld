import { expect, test } from '@playwright/test';
import { expectOnlyOwnOrigin, km, orbitSecrets, pinOn, satelliteNamed, waitForSurface, watch } from './helpers.ts';

test('plays a full 5-round Orbit Drop match on the Cesium globe, and nothing about the satellite leaves before the reveal', async ({ page, baseURL }) => {
  const probe = watch(page);
  await page.goto('/?surface=globe');
  await waitForSurface(page);
  await page.getByTestId('play-orbit').click();
  await expect(page.getByTestId('intro-card')).toContainText('Orbit Drop');

  let sum = 0;
  for (let round = 1; round <= 5; round++) {
    await expect(page.getByTestId('round-counter')).toContainText(`${round} / 5`);
    await expect(page.locator('[data-phase=round]')).toBeVisible();
    await waitForSurface(page);
    await expect(page.getByTestId('track-prompt')).toContainText('Where will it be in');
    await expect(page.getByTestId('clue-image')).toHaveCount(0);
    if (round === 1) await page.waitForTimeout(800);
    await pinOn(page, round, 'centre');
    await expect(page.getByTestId('guess-button')).toBeEnabled();
    await page.getByTestId('guess-button').click();

    await expect(page.getByTestId('result-view')).toBeVisible();
    await expect(page.getByTestId('surface')).toHaveAttribute('data-descent', 'done');
    const answer = probe.answers[round - 1]!;
    const [lat, lon] = (await page.getByTestId('surface').getAttribute('data-centre'))!.split(',').map(Number);
    expect(km({ lat: lat!, lon: lon! }, { lat: answer.lat!, lon: answer.lon! }), `round ${round}: camera to answer`).toBeLessThan(50);

    // the reveal names the satellite and credits CelesTrak
    await expect(page.getByTestId('answer-country')).toHaveText(answer.label!);
    await expect(page.getByTestId('result-credit')).toContainText('CelesTrak');
    expect(answer.path!.length).toBeGreaterThan(5);
    sum += Number((await page.getByTestId('result-points').innerText()).match(/\d+/)![0]);

    // before the reveal: no frame, no address and no file name held the satellite or the answer
    const mark = probe.revealedAt[round - 1]!;
    const sat = satelliteNamed(answer.label!);
    const earlier = [...probe.frames.slice(round === 1 ? 0 : probe.revealedAt[round - 2]!.frames + 1, mark.frames), ...probe.requests.slice(0, mark.requests).map((r) => r.url)];
    // the previous rounds' satellites are already public, so only this round's secrets are checked
    for (const item of earlier) expect(orbitSecrets(item, sat, { lat: answer.lat!, lon: answer.lon! }), item.slice(0, 200)).toEqual([]);

    await page.getByTestId('next-round').click();
  }
  const total = Number((await page.getByTestId('final-total').innerText()).trim());
  expect(total).toBe(sum);
  expectOnlyOwnOrigin(probe, baseURL!);
});

test('the home screen turns the planet with satellites from the game\'s own server', async ({ page, baseURL }) => {
  const probe = watch(page);
  await page.goto('/?surface=globe');
  await waitForSurface(page);
  await expect(page.getByTestId('play-classic')).toBeVisible();
  await page.waitForTimeout(1500);
  expect(probe.requests.some((r) => new URL(r.url).pathname === '/api/orbits')).toBe(true);
  expectOnlyOwnOrigin(probe, baseURL!);
});
