import { expect } from '@playwright/test';
import { test } from './app.ts';

test('the start page lists the Groups in the database', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'Calculoides' })).toBeVisible();
  await expect(page.getByRole('listitem')).toHaveText(['Example flat', 'Example house']);
});
