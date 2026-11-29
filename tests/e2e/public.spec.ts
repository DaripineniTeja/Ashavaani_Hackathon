import { expect, test } from '@playwright/test';

test('public homepage and privacy navigation', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Your voice/i })).toBeVisible();
  await expect(page.getByText('Provider key not configured. Demo mode is enabled.')).toBeVisible();
  await page.getByRole('link', { name: 'Privacy' }).first().click();
  await expect(page.getByRole('heading', { name: 'Privacy policy' })).toBeVisible();
});

test('mobile page has no horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 }); await page.goto('/');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});
