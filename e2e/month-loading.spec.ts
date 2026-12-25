// What shows while a month is still loading, or can't be: nothing that only the
// loaded month can say.
import { randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { failAnswersWith, holdAnswersWith } from './answers.ts';
import { test } from './app.ts';
import { signUpAndConfirm } from './journey.ts';
import { addMember, createGroup, inDatabase } from './members-page.ts';
import { categoryInDatabase, monthBefore } from './months.ts';
import { expensesInDatabase } from './records-in-database.ts';

/** Only the month's budget has it. */
const inBudget = 'showsAmountsOwed';
/** The filters' choices have it, and the budget too, which these tests don't load with them. */
const inChoices = 'categories';

/** Ada's Group, in which she and Mel earn €1,000 each, with Rent, which Mel paid once. */
async function flat(page: Page, app: { outbox: string; databaseUrl: string }) {
  const tag = randomUUID().slice(0, 8);
  await signUpAndConfirm(page, app.outbox, `ada-${tag}@example.com`);
  const groupId = await createGroup(page, 'Flat');
  await inDatabase(app.databaseUrl, (client) =>
    client.query('update period_members set income_cents = 100000 where group_id = $1', [groupId]),
  );
  await addMember(app.databaseUrl, groupId, {
    name: 'Mel Member',
    email: `mel-${tag}@example.com`,
    incomeCents: 100_000,
  });
  await categoryInDatabase(app.databaseUrl, groupId, { name: 'Rent', amountCents: 60_000 });
  await expensesInDatabase(
    { url: app.databaseUrl, groupId },
    { paidBy: 'Mel Member', description: 'Keys' },
  );
  return groupId;
}

async function editKeys(page: Page) {
  await page.getByRole('button', { name: 'Options for Keys' }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  return page.getByRole('dialog', { name: 'Edit Expense' });
}

test('the Expense dialog names no payer before the month is loaded', async ({ page, app }) => {
  const groupId = await flat(page, app);
  await page.goto(`/expenses/${groupId}`);
  const release = await holdAnswersWith(page, inBudget);

  const dialog = await editKeys(page);

  await expect(dialog.getByTestId('month-fields-skeleton')).toBeAttached();
  await expect(dialog.getByText('Paid By')).toHaveCount(0);
  await expect(dialog.getByText('You', { exact: true })).toHaveCount(0);
  release();
  await expect(dialog.getByLabel('Paid By')).toContainText('Mel Member');
  await expect(dialog.getByTestId('month-fields-skeleton')).toHaveCount(0);
});

test('nor when the month can’t be loaded, until Retry', async ({ page, app }) => {
  const groupId = await flat(page, app);
  await page.goto(`/expenses/${groupId}`);
  const failing = await failAnswersWith(page, inBudget);

  const dialog = await editKeys(page);

  await expect(dialog.getByRole('alert')).toContainText(
    "Couldn't load the categories of this month.",
  );
  await expect(dialog.getByText('Paid By')).toHaveCount(0);
  await expect(dialog.getByTestId('month-fields-skeleton')).toHaveCount(0);
  failing.stop();
  await dialog.getByRole('button', { name: 'Retry' }).click();
  await expect(dialog.getByLabel('Paid By')).toContainText('Mel Member');
});

test('the Transfer dialog shows a skeleton while another month loads', async ({ page, app }) => {
  const groupId = await flat(page, app);
  const past = await monthBefore(app.databaseUrl, groupId);
  await page.goto(`/dashboard/${groupId}`);
  const categories = page.getByRole('region', { name: 'Budget Categories' });
  await categories.getByRole('button', { name: /^Rent/u }).click();
  await categories.getByRole('button', { name: 'Transfer from Mel Member' }).click();
  const dialog = page.getByRole('dialog', { name: 'Transfer Budget' });
  await expect(dialog.getByLabel('To')).toBeVisible();
  const release = await holdAnswersWith(page, inBudget);

  await dialog.getByRole('button', { name: /^Date/u }).click();
  await page.getByRole('button', { name: 'Previous month' }).last().click();
  await page.getByRole('button', { name: /, 1 \w+ \d{4}$/u }).click();

  await expect(dialog.getByTestId('month-fields-skeleton')).toBeAttached();
  await expect(dialog.getByText('From', { exact: true })).toHaveCount(0);
  release();
  await expect(dialog.getByLabel('To')).toBeVisible();
  expect(past).not.toBe('');
});

/** The dashboard's "See expenses" of Rent. */
async function seeRentExpenses(page: Page): Promise<void> {
  const categories = page.getByRole('region', { name: 'Budget Categories' });
  await categories.getByRole('button', { name: /^Rent/u }).click();
  await categories.getByRole('link', { name: 'See expenses in Rent' }).click();
}

test('"See expenses" doesn’t read "All categories" while the filters load', async ({
  page,
  app,
}) => {
  const groupId = await flat(page, app);
  await page.goto(`/dashboard/${groupId}`);
  await expect(page.getByRole('region', { name: 'Budget Categories' })).toContainText('Rent');
  const release = await holdAnswersWith(page, inChoices);

  await seeRentExpenses(page);

  await expect(page.getByTestId('filters-skeleton')).toBeAttached();
  await expect(page.getByText('All categories')).toHaveCount(0);
  await expect(page.getByText('All members')).toHaveCount(0);
  release();
  await expect(page.getByLabel('Category')).toContainText('Rent');
});

test('nor when the filters can’t be loaded, until Retry', async ({ page, app }) => {
  const groupId = await flat(page, app);
  await page.goto(`/dashboard/${groupId}`);
  await expect(page.getByRole('region', { name: 'Budget Categories' })).toContainText('Rent');
  const failing = await failAnswersWith(page, inChoices);

  await seeRentExpenses(page);

  await expect(page.getByRole('alert')).toContainText("Couldn't load the filters.");
  await expect(page.getByText('All categories')).toHaveCount(0);
  await expect(page.getByTestId('filters-skeleton')).toHaveCount(0);
  failing.stop();
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByLabel('Category')).toContainText('Rent');
});

test('Who pays whom has a Retry when its first load fails', async ({ page, app }) => {
  const groupId = await flat(page, app);
  await inDatabase(app.databaseUrl, (client) =>
    client.query('update period_categories set shows_amounts_owed = true where group_id = $1', [
      groupId,
    ]),
  );
  const failing = await failAnswersWith(page, inBudget);

  await page.goto(`/dashboard/${groupId}`);

  const owed = page.getByRole('region', { name: 'Who pays whom' });
  await expect(owed.getByRole('alert')).toContainText("Couldn't load who pays whom.");
  failing.stop();
  await owed.getByRole('button', { name: 'Retry' }).click();
  await expect(owed.getByRole('list', { name: 'Payments' })).toContainText('Mel');
});
