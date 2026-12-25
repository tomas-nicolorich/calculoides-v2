// A form left open while its month ends: nothing is saved, and the reason stays on
// screen as the page behind it moves to the new month.
import { randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { lastDayOf, monthAfter, monthAndYear, monthName } from '../src/calendar/months.ts';
import { currentMonth } from '../src/calendar/today.ts';
import { test } from './app.ts';
import { signUpAndConfirm } from './journey.ts';
import { createGroup, inDatabase, ownersPage, row } from './members-page.ts';
import { categoryInDatabase } from './months.ts';

const month = currentMonth();
const next = monthAfter(month, 1);
const ended = `${monthName(month)} has ended, so this wasn't saved.`;

// The tests of a worker share the app, and so its clock.
test.afterEach(async ({ app }) => {
  await app.setClock();
});

/**
 * Ada's Group, with Rent, on the month's last day, so that a day later it is
 * over and her login still holds.
 */
async function dashboard(
  page: Page,
  app: { outbox: string; databaseUrl: string; setClock: (instant: string) => Promise<void> },
): Promise<string> {
  await app.setClock(`${lastDayOf(month)}T10:00:00Z`);
  await signUpAndConfirm(page, app.outbox, `ada-${randomUUID().slice(0, 8)}@example.com`);
  const groupId = await createGroup(page, 'Flat');
  await categoryInDatabase(app.databaseUrl, groupId, { name: 'Rent', amountCents: 60_000 });
  await page.goto(`/dashboard/${groupId}`);
  await expect(page.getByRole('region', { name: 'Budget Categories' })).toContainText('Rent');
  return groupId;
}

/** What the database has for the month and the new one, oldest first. */
function stored(url: string, groupId: string) {
  return inDatabase(url, async (client) => {
    const { rows } = await client.query<{ income: number; categories: string }>(
      `select sum(income_cents)::int as income,
         (select string_agg(name || ' ' || amount_cents, ',' order by name) from period_categories c
          where c.group_id = m.group_id and c.month = m.month) as categories
       from period_members m where group_id = $1 group by group_id, month order by month`,
      [groupId],
    );
    return rows.map(({ income, categories }) => [income, categories]);
  });
}

const untouched = [
  [0, 'Rent 60000'],
  [0, 'Rent 60000'],
];

const monthShown = (page: Page, shown: string) =>
  page.getByRole('button', { name: `${monthAndYear(shown)}, choose a month` });

test('the income editor says the month has ended, and keeps what was typed', async ({
  page,
  app,
}) => {
  const groupId = await dashboard(page, app);
  const incomes = page.getByRole('region', { name: 'Income Overview' });
  await incomes.getByRole('button', { name: 'Edit incomes' }).click();
  await incomes.getByLabel('Income for Ada').fill('3000');
  await app.setClock(`${next.slice(0, -2)}01T10:00:00Z`);

  await incomes.getByRole('button', { name: 'Confirm' }).click();

  // The page behind has moved on by the time the message shows.
  await expect(monthShown(page, next)).toBeVisible();
  await expect(incomes.getByRole('alert')).toHaveText(ended);
  await expect(incomes.getByLabel('Income for Ada')).toHaveValue('3000');
  await expect(incomes.getByRole('button', { name: 'Confirm' })).toBeDisabled();
  await expect(stored(app.databaseUrl, groupId)).resolves.toStrictEqual(untouched);
  await incomes.getByRole('button', { name: 'Close' }).click();
  await expect(incomes.getByRole('button', { name: 'Edit incomes' })).toBeVisible();
});

for (const { opens, title, submit } of [
  { opens: 'New Category', title: 'Add Category', submit: 'Save Category' },
  { opens: 'Edit Rent', title: 'Edit Category', submit: 'Save Changes' },
]) {
  test(`the "${title}" dialog says the month has ended, and saves nothing`, async ({
    page,
    app,
  }) => {
    const groupId = await dashboard(page, app);
    const categories = page.getByRole('region', { name: 'Budget Categories' });
    if (opens === 'Edit Rent') {
      await categories.getByRole('button', { name: /^Rent/u }).click();
    }
    await categories.getByRole('button', { name: opens }).click();
    const dialog = page.getByRole('dialog', { name: title });
    await dialog.getByLabel('Category Name').fill('Home');
    await dialog.getByLabel('Monthly Budget (€)').fill('700');
    await app.setClock(`${next.slice(0, -2)}01T10:00:00Z`);

    await dialog.getByRole('button', { name: submit }).click();

    // A modal dialog hides the page from roles, so the heading is found by text.
    await expect(page.getByText(monthAndYear(next)).first()).toBeAttached();
    await expect(dialog.getByRole('alert')).toHaveText(ended);
    await expect(dialog.getByLabel('Category Name')).toHaveValue('Home');
    await expect(dialog.getByRole('button', { name: submit })).toBeDisabled();
    await expect(stored(app.databaseUrl, groupId)).resolves.toStrictEqual(untouched);
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(monthShown(page, next)).toBeVisible();
  });
}

test('the dialog to remove a Member says the month has ended, and names the new one next time', async ({
  page,
  app,
}) => {
  await app.setClock(`${lastDayOf(month)}T10:00:00Z`);
  const { mel } = await ownersPage(page, app, 'turn-remove');
  const open = row(page, mel).getByRole('button', { name: 'Remove' });
  await open.click();
  const dialog = page.getByRole('dialog', { name: 'Remove Mel Member?' });
  const remove = dialog.getByRole('button', { name: 'Remove' });
  await expect(dialog).toContainText(`they still count until the end of ${monthName(month)}.`);
  await app.setClock(`${next.slice(0, -2)}01T10:00:00Z`);

  await remove.click();

  await expect(dialog.getByRole('alert')).toHaveText(ended);
  await expect(remove).toBeDisabled();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(row(page, mel)).toBeVisible();

  await open.click();
  await expect(dialog).toContainText(`they still count until the end of ${monthName(next)}.`);
  await remove.click();
  await expect(row(page, mel)).toHaveCount(0);
});

test('the dialog to leave says the month has ended, and names the new one next time', async ({
  page,
  app,
}) => {
  await app.setClock(`${lastDayOf(month)}T10:00:00Z`);
  await ownersPage(page, app, 'turn-leave');
  const open = page.getByRole('button', { name: 'Leave', exact: true });
  await open.click();
  const dialog = page.getByRole('dialog', { name: 'Leave Flat?' });
  const leave = dialog.getByRole('button', { name: 'Leave Group' });
  await expect(dialog).toContainText(`you still count until the end of ${monthName(month)}.`);
  await app.setClock(`${next.slice(0, -2)}01T10:00:00Z`);

  await leave.click();

  await expect(dialog.getByRole('alert')).toHaveText(
    `${monthName(month)} has ended, so you didn't leave the Group.`,
  );
  await expect(leave).toBeDisabled();
  await dialog.getByRole('button', { name: 'Cancel' }).click();

  await open.click();
  await expect(dialog).toContainText(`you still count until the end of ${monthName(next)}.`);
  await leave.click();
  await expect(page).toHaveURL('/groups');
});
