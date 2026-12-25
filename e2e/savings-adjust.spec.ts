// Adjust while something else changes: another Member's save, the month, the goal
// itself, or the User's own save on its way.
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { serverFunctions } from './answers.ts';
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

const openMenu = (page: Page, name = 'Sofa') =>
  page.getByRole('button', { name: `Options for ${name}` }).click();

/** Holds every save, and loses its answer when the returned function is called. */
async function loseSaves(page: Page): Promise<() => void> {
  const lost = Promise.withResolvers<void>();
  await page.route(serverFunctions, async (route) => {
    if (route.request().method() !== 'POST') {
      await route.fallback();
      return;
    }
    await lost.promise;
    await route.abort();
  });
  return () => {
    lost.resolve();
  };
}

test('a save on its way keeps Edit shut, and says that it failed', async ({ page, app }) => {
  await sofa(page, app);
  const goal = card(page);
  await adjust(goal);
  await goal.getByLabel('Contribution for Ada').fill('100');
  const lose = await loseSaves(page);
  await goal.getByRole('button', { name: 'Save Changes' }).click();
  await expect(goal.getByRole('button', { name: 'Saving…' })).toBeVisible();

  await openMenu(page);
  await expect(page.getByRole('menuitem', { name: 'Edit' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  // Delete leaves the card as it is, so it stays on offer.
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await page
    .getByRole('dialog', { name: 'Delete Savings Goal' })
    .getByRole('button', { name: 'Cancel' })
    .click();
  lose();

  await expect(goal.getByRole('alert')).toContainText("We couldn't confirm that this was saved");
  await expect(goal.getByLabel('Contribution for Ada')).toHaveValue('100');
  await openMenu(page);
  await expect(page.getByRole('menuitem', { name: 'Edit' })).not.toHaveAttribute('aria-disabled');
});

test('Edit on one goal ends the Adjust of that goal only', async ({ page, app }) => {
  const { groupId } = await savings(page, app);
  await goalInDatabase(app.databaseUrl, groupId, inFive);
  await goalInDatabase(app.databaseUrl, groupId, inFive, 'Car');
  await page.reload();
  const car = card(page, 'Car');
  await adjust(card(page));
  await card(page).getByLabel('Contribution for Ada').fill('100');
  await adjust(car);

  await openMenu(page, 'Car');
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  await page
    .getByRole('dialog', { name: 'Edit Savings Goal' })
    .getByRole('button', { name: 'Cancel' })
    .click();

  await expect(car.getByRole('spinbutton')).toHaveCount(0);
  await expect(card(page).getByLabel('Contribution for Ada')).toHaveValue('100');
});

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
