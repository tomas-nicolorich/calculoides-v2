// Adjust while something else changes: another Member's save, the month, the goal
// itself, or the User's own save on its way.
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { test } from './app.ts';
import {
  adjust,
  card,
  contributions,
  customiseInDatabase,
  goalInDatabase,
  inFive,
  savedContributions,
  savings,
} from './savings-screen.ts';

/** The same on a screen with one goal, already loaded again after `goalInDatabase`. */
async function sofa(page: Page, app: { outbox: string; databaseUrl: string }) {
  const group = await savings(page, app);
  await goalInDatabase(app.databaseUrl, group.groupId, inFive);
  await page.reload();
  return group;
}

const reload = (page: Page) => page.getByRole('button', { name: 'Reload data' }).click();

test('a save leaves alone what another Member customised after a Reset', async ({ page, app }) => {
  const { groupId, mel } = await sofa(page, app);
  const goal = card(page);
  await adjust(goal);
  // Neither row has anything to reset.
  await goal.getByRole('button', { name: 'Reset to Income Split' }).click();
  await goal.getByLabel('Contribution for Ada').fill('100');
  await customiseInDatabase(app.databaseUrl, groupId, { email: mel, cents: 1000 });

  await reload(page);

  await expect(goal.getByLabel('Contribution for Mel Member')).toHaveValue('10.00');
  await expect(goal.getByLabel('Contribution for Ada')).toHaveValue('100');
  await goal.getByRole('button', { name: 'Save Changes' }).click();
  await expect(contributions(page)).toHaveText([/€100\.00$/u, /€10\.00$/u]);
  await expect(savedContributions(app.databaseUrl, groupId)).resolves.toStrictEqual([
    ['Ada', 10_000],
    ['Mel Member', 1000],
  ]);
});
