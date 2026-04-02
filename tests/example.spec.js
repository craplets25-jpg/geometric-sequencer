// @ts-check
import { test, expect } from '@playwright/test';

test('cdn version loads the sequencer UI', async ({ page }) => {
  await page.goto('/cdn-version/');

  await expect(page.getByRole('button', { name: 'RUN SEQUENCER' })).toBeVisible();
  await expect(page.locator('#main-canvas')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'MIDI + Clock' })).toBeVisible();
});
