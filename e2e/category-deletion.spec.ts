// Deleting a Budget Category from the dashboard, and keeping it after all. What
// each does to the months is tested on the server.
import { randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { monthName } from '../src/calendar/months.ts';
import { currentMonth } from '../src/calendar/today.ts';
import { test } from './app.ts';
import { signUpAndConfirm } from './journey.ts';
import { addMember, createGroup, inDatabase, makeOwner } from './members-page.ts';
import { categoryInDatabase, monthBefore } from './months.ts';
import { expensesInDatabase } from './records-in-database.ts';

const serverFunctions = '**/_serverFn/**';

/** Ada's Group, with Mel in it and one category, Gym. */
async function dashboard(page: Page, app: { outbox: string; databaseUrl: string }) {
  const tag = randomUUID().slice(0, 8);
  await signUpAndConfirm(page, app.outbox, `ada-${tag}@example.com`);
  const groupId = await createGroup(page, 'Flat');
  const mel = `mel-${tag}@example.com`;
  await addMember(app.databaseUrl, groupId, { name: 'Mel Member', email: mel });
  await categoryInDatabase(app.databaseUrl, groupId, { name: 'Gym', amountCents: 3000 });
  await page.goto(`/dashboard/${groupId}`);
  return { groupId, mel, here: { url: app.databaseUrl, groupId } };
}

function categories(page: Page): Locator {
  return page.getByRole('region', { name: 'Budget Categories' });
}

/** The button that opens and closes Gym. */
const gym = (page: Page) => categories(page).getByRole('button', { name: /^Gym/u });
const deleteGym = (page: Page) => categories(page).getByRole('button', { name: 'Delete Gym' });
const keepGym = (page: Page) => categories(page).getByRole('button', { name: 'Keep category' });
const confirmation = (page: Page) => page.getByRole('dialog', { name: 'Delete Category' });
const confirm = (page: Page) => confirmation(page).getByRole('button', { name: 'Delete Category' });

const month = monthName(currentMonth());
const leavesNow = `"Gym" has no records this month, so it leaves ${month} at once. Past months keep it.`;
const staysOn = `"Gym" has records this month, so it stays until ${month} ends, and the next month won't have it. Until then you can press "Keep category".`;

test('the Owner deletes a category with no records, and it leaves the month', async ({
  page,
  app,
}) => {
  await dashboard(page, app);
  await gym(page).click();

  await deleteGym(page).click();
  await expect(confirmation(page)).toContainText(leavesNow);
  await confirmation(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(gym(page)).toBeVisible();
  await deleteGym(page).click();
  await confirm(page).click();

  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(categories(page)).toContainText('No categories yet');
});

test('with records it stays until the month ends, unless it is kept', async ({ page, app }) => {
  const { here } = await dashboard(page, app);
  await gym(page).click();
  await deleteGym(page).click();
  await expect(confirmation(page)).toContainText(leavesNow);
  // Someone else records an Expense while the dialog is open.
  await expensesInDatabase(here, { paidBy: 'Mel Member', description: 'Day pass' });

  await confirm(page).click();

  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(gym(page)).toContainText('Ends this month');
  await expect(deleteGym(page)).toHaveCount(0);

  await keepGym(page).click();
  await expect(gym(page)).not.toContainText('Ends this month');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await deleteGym(page).click();
  await expect(confirmation(page)).toContainText(staysOn);
  await confirm(page).click();
  await expect(gym(page)).toContainText('Ends this month');

  // A "Keep category" whose answer never comes says so, and can be tried again.
  await page.route(serverFunctions, (route) => route.abort());
  await keepGym(page).click();
  const failed = page.getByRole('dialog', { name: 'Keep category' });
  await expect(failed.getByRole('alert')).toHaveText(
    "We couldn't confirm that this was saved. Try again.",
  );
  await page.unroute(serverFunctions);
  await failed.getByRole('button', { name: 'Keep category' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(gym(page)).not.toContainText('Ends this month');
});

test('an Expense whose category left first is refused, and keeps what was typed', async ({
  page,
  app,
}) => {
  const { here } = await dashboard(page, app);
  await page.getByRole('button', { name: 'Add Expense', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Add Expense' });
  await dialog.getByLabel('Description').fill('Day pass');
  await dialog.getByLabel('Amount (€)').fill('9.5');
  await dialog.getByLabel('Category').click();
  await page.getByRole('option', { name: 'Gym' }).click();
  // The Owner deletes the category while the Expense dialog is open.
  await inDatabase(here.url, (client) =>
    client.query('delete from period_categories where group_id = $1', [here.groupId]),
  );

  await dialog.getByRole('button', { name: 'Log Expense' }).click();

  await expect(dialog.getByText("That month doesn't have this category.")).toBeVisible();
  await expect(dialog.getByLabel('Description')).toHaveValue('Day pass');
  await expect(dialog.getByLabel('Amount (€)')).toHaveValue('9.5');
});

test('past months and Members have no Delete or "Keep category"', async ({ page, app }) => {
  const { groupId, mel, here } = await dashboard(page, app);
  const past = await monthBefore(app.databaseUrl, groupId);
  await expensesInDatabase(here, { paidBy: 'Mel Member', description: 'Day pass' });
  await page.reload();
  await gym(page).click();
  await deleteGym(page).click();
  await confirm(page).click();
  await expect(keepGym(page)).toBeVisible();

  await page.goto(`/dashboard/${groupId}?month=${past}`);
  await gym(page).click();
  await expect(categories(page).getByRole('list', { name: 'Gym per Member' })).toBeVisible();
  await expect(deleteGym(page)).toHaveCount(0);
  await expect(keepGym(page)).toHaveCount(0);

  await makeOwner(app.databaseUrl, groupId, mel);
  await page.goto(`/dashboard/${groupId}`);
  await gym(page).click();
  await expect(categories(page).getByRole('button', { name: 'Edit Gym' })).toBeVisible();
  await expect(keepGym(page)).toHaveCount(0);
  await expect(deleteGym(page)).toHaveCount(0);
});
