// Adjust while something else changes: another Member's save, the month, the goal
// itself, or the User's own save on its way.
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { lastDayOf, monthAfter, monthAndYear } from '../src/calendar/months.ts';
import { holdAnswersWith, serverFunctions } from './answers.ts';
import { test } from './app.ts';
import { inDatabase } from './members-page.ts';
import { categoryInDatabase } from './months.ts';
import {
  adjust,
  card,
  contributions,
  customiseInDatabase,
  goalInDatabase,
  inFive,
  month,
  savedContributions,
  savings,
} from './savings-screen.ts';

/** Only the month's answer has it. */
const inMonth = 'isSelf';

// The tests of a worker share the app, and so its clock.
test.afterEach(async ({ app }) => {
  await app.setClock();
});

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

test('the month turning keeps what is open, and never shows one month as another', async ({
  page,
  app,
}) => {
  const next = monthAfter(month, 1);
  await app.setClock(`${lastDayOf(month)}T10:00:00Z`);
  const { groupId } = await savings(page, app);
  // Ada's quota is €2,610 of it, which leaves her €390.
  await categoryInDatabase(app.databaseUrl, groupId, { name: 'Rent', amountCents: 348_000 });
  await goalInDatabase(app.databaseUrl, groupId, inFive);
  await goalInDatabase(app.databaseUrl, groupId, inFive, 'Car');
  await page.reload();
  const goal = card(page);
  const adas = goal.getByLabel('Contribution for Ada');
  const mels = goal.getByLabel('Contribution for Mel Member');
  const ceiling = page.getByRole('dialog', { name: 'Over Balance' });
  const adasWarning = goal.getByRole('button', { name: /^Over Balance: Ada/u });
  await adjust(goal);
  await adas.fill('400');
  await openMenu(page, 'Car');
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  const editing = page.getByRole('dialog', { name: 'Edit Savings Goal' });
  await editing.getByLabel('Name').fill('Estate car');

  await app.setClock(`${next.slice(0, -2)}01T10:00:00Z`);
  const release = await holdAnswersWith(page, inMonth);
  const asked = page.waitForRequest((request) => decodeURIComponent(request.url()).includes(next));
  // The open dialog covers the button.
  await page.locator('button[aria-label="Reload data"]').dispatchEvent('click');
  await asked;

  await expect(editing.getByLabel('Name')).toHaveValue('Estate car');
  await editing.getByRole('button', { name: 'Cancel' }).click();
  // The new month is still on its way, so the old one stays under its own name.
  await expect(adas).toHaveValue('400');
  await expect(mels).toHaveValue('62.50');
  await adasWarning.click();
  await expect(ceiling).toContainText(`Remaining Balance for ${monthAndYear(month)}.`);
  await page.keyboard.press('Escape');
  release();

  // A month later, three months are left for the €1,000.
  await expect(mels).toHaveValue('83.33');
  await expect(adas).toHaveValue('400');
  await adasWarning.click();
  await expect(ceiling).toContainText(`Remaining Balance for ${monthAndYear(next)}.`);
});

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

/** What someone else saves toward the goal, or takes from it. */
const currentAmount = (url: string, groupId: string, cents: number) =>
  inDatabase(url, (client) =>
    client.query('update savings_goals set current_cents = $2 where group_id = $1', [
      groupId,
      cents,
    ]),
  );

test('a goal reached during Adjust ends it for good, and says so', async ({ page, app }) => {
  const { groupId } = await sofa(page, app);
  const goal = card(page);
  await adjust(goal);
  await goal.getByLabel('Contribution for Ada').fill('100');

  await currentAmount(app.databaseUrl, groupId, 125_000);
  await reload(page);

  await expect(page.getByRole('alert')).toContainText(
    '"Sofa" has been reached, so its Contributions weren\'t saved.',
  );
  await expect(goal.getByRole('spinbutton')).toHaveCount(0);

  await currentAmount(app.databaseUrl, groupId, 25_000);
  await reload(page);

  await expect(goal.getByRole('button', { name: 'Adjust' })).toBeVisible();
  await expect(goal.getByRole('spinbutton')).toHaveCount(0);
  await page.getByRole('button', { name: 'Dismiss' }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('a goal reached after a lost answer keeps Adjust, which claims nothing', async ({
  page,
  app,
}) => {
  const { groupId } = await sofa(page, app);
  const goal = card(page);
  await adjust(goal);
  await goal.getByLabel('Contribution for Ada').fill('100');
  const lose = await loseSaves(page);
  lose();
  await goal.getByRole('button', { name: 'Save Changes' }).click();
  const unconfirmed = "We couldn't confirm that this was saved";
  await expect(goal.getByRole('alert')).toContainText(unconfirmed);

  await currentAmount(app.databaseUrl, groupId, 125_000);
  await reload(page);

  await expect(goal).toContainText('Reached');
  await expect(page.getByRole('alert')).toHaveCount(1);
  await expect(goal.getByRole('alert')).toContainText(unconfirmed);
  await goal.getByRole('button', { name: 'Cancel' }).click();
  await expect(goal.getByRole('spinbutton')).toHaveCount(0);
});

test('a reload that finds adjusted goals deleted says so of each', async ({ page, app }) => {
  const { groupId } = await savings(page, app);
  await goalInDatabase(app.databaseUrl, groupId, inFive);
  await goalInDatabase(app.databaseUrl, groupId, inFive, 'Car');
  await page.reload();
  await adjust(card(page));
  await adjust(card(page, 'Car'));
  await inDatabase(app.databaseUrl, (client) =>
    client.query('delete from savings_goals where group_id = $1', [groupId]),
  );

  await reload(page);

  await expect(page.getByRole('alert')).toContainText([
    '"Sofa" was deleted, so its Contributions weren\'t saved.',
    '"Car" was deleted, so its Contributions weren\'t saved.',
  ]);
});

test('a save that reaches its goal, and a User’s own Delete, say nothing', async ({
  page,
  app,
}) => {
  const { groupId } = await savings(page, app);
  await goalInDatabase(app.databaseUrl, groupId, inFive);
  await goalInDatabase(app.databaseUrl, groupId, inFive, 'Car');
  await page.reload();
  const goal = card(page);
  await adjust(goal);
  await goal.getByLabel('Contribution for Ada').fill('100');
  await inDatabase(app.databaseUrl, (client) =>
    client.query(
      `update savings_goals set current_cents = target_cents
       where group_id = $1 and name = 'Sofa'`,
      [groupId],
    ),
  );

  await goal.getByRole('button', { name: 'Save Changes' }).click();

  await expect(goal).toContainText('Reached');
  await expect(goal.getByRole('spinbutton')).toHaveCount(0);
  await expect(page.getByRole('alert')).toHaveCount(0);

  await adjust(card(page, 'Car'));
  await openMenu(page, 'Car');
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await page
    .getByRole('dialog', { name: 'Delete Savings Goal' })
    .getByRole('button', { name: 'Delete Savings Goal' })
    .click();

  await expect(card(page, 'Car')).toHaveCount(0);
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('alert')).toHaveCount(0);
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
