// "Delete all" on the Expenses and Transfers pages. What it deletes, and who may,
// is tested on the server.
import { randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { monthAndYear } from '../src/calendar/months.ts';
import { currentMonth, today } from '../src/calendar/today.ts';
import { test } from './app.ts';
import { signUpAndConfirm } from './journey.ts';
import { addMember, createGroup, inDatabase, makeOwner } from './members-page.ts';
import { categoryInDatabase, monthBefore } from './months.ts';
import { expensesInDatabase, transfersInDatabase } from './records-in-database.ts';

/**
 * Ada's Group with Mel in it. This month holds two Expenses that Ada paid and a
 * Transfer from her to Mel, and the month before holds an Expense.
 */
async function flat(page: Page, app: { outbox: string; databaseUrl: string }) {
  const tag = randomUUID().slice(0, 8);
  await signUpAndConfirm(page, app.outbox, `ada-${tag}@example.com`);
  const groupId = await createGroup(page, 'Flat');
  const mel = `mel-${tag}@example.com`;
  await addMember(app.databaseUrl, groupId, { name: 'Mel Member', email: mel });
  await categoryInDatabase(app.databaseUrl, groupId, { name: 'Rent', amountCents: 60_000 });
  const before = await monthBefore(app.databaseUrl, groupId);
  const here = { url: app.databaseUrl, groupId };
  await expensesInDatabase(here, { paidBy: 'Ada', description: 'Keys', count: 2 });
  await expensesInDatabase(here, {
    paidBy: 'Ada',
    description: 'Old keys',
    date: `${before}-01`,
  });
  await transfersInDatabase(here, { from: 'Ada', to: 'Mel Member', cents: 100 });
  return { groupId, mel, before };
}

const deleteButton = (page: Page) => page.getByRole('button', { name: 'Delete All', exact: true });
const thisMonth = monthAndYear(currentMonth());

test('the Owner empties a month of one kind of record, whatever the filters show', async ({
  page,
  app,
}) => {
  const { groupId, before } = await flat(page, app);
  await page.goto(`/expenses/${groupId}`);
  await page.getByRole('button', { name: 'Filters' }).click();
  await page.getByLabel('Member').click();
  await page.getByRole('option', { name: 'Mel Member' }).click();
  await expect(page.getByText('No expenses match these filters.')).toBeVisible();

  await deleteButton(page).click();
  const dialog = page.getByRole('dialog', { name: 'Delete All Expenses' });
  await expect(dialog).toContainText(
    `This deletes all 2 Expenses of ${thisMonth}, whatever the filters show. It can't be undone.`,
  );
  const confirm = dialog.getByRole('button', { name: 'Delete All Expenses' });
  await expect(confirm).toBeDisabled();
  await dialog.getByLabel('Type DELETE to confirm').fill('delete');
  await expect(confirm).toBeDisabled();
  await dialog.getByLabel('Type DELETE to confirm').fill('DELETE');
  await confirm.click();
  await expect(page.getByRole('dialog')).toBeHidden();

  await page.getByRole('button', { name: 'Clear filters' }).first().click();
  await expect(page.getByText(`No expenses in ${thisMonth}.`)).toBeVisible();
  await expect(deleteButton(page)).toBeDisabled();
  await page.goto(`/expenses/${groupId}?month=${before}`);
  await expect(page.getByRole('row').filter({ hasText: 'Old keys' })).toBeVisible();

  // Dates search across months, so there is no month on screen to empty.
  await expect(deleteButton(page)).toBeEnabled();
  await page.goto(`/expenses/${groupId}?from=${today()}`);
  await expect(page.getByRole('button', { name: 'By date, choose a month' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reload data' })).toBeVisible();
  await expect(deleteButton(page)).toBeHidden();

  await page.goto(`/transfers/${groupId}`);
  await deleteButton(page).click();
  const transfers = page.getByRole('dialog', { name: 'Delete All Transfers' });
  await expect(transfers).toContainText(
    `This deletes 1 Transfer of ${thisMonth}, whatever the filters show. It can't be undone.`,
  );
  await transfers.getByLabel('Type DELETE to confirm').fill('DELETE');
  await transfers.getByRole('button', { name: 'Delete All Transfers' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByText(`No transfers in ${thisMonth}.`)).toBeVisible();
});

test('an archived month refuses, and only the Owner is offered it', async ({ page, app }) => {
  const { groupId, mel, before } = await flat(page, app);
  await page.goto(`/expenses/${groupId}?month=${before}`);
  await deleteButton(page).click();
  const dialog = page.getByRole('dialog', { name: 'Delete All Expenses' });
  await dialog.getByLabel('Type DELETE to confirm').fill('DELETE');
  // Archived behind the open dialog.
  await inDatabase(app.databaseUrl, (client) =>
    client.query('update periods set archived_at = now() where group_id = $1 and month = $2', [
      groupId,
      `${before}-01`,
    ]),
  );
  await dialog.getByRole('button', { name: 'Delete All Expenses' }).click();
  await expect(dialog.getByRole('alert')).toHaveText(/was archived, so it can't change\.$/u);
  await expect(dialog.getByRole('button', { name: 'Delete All Expenses' })).toBeDisabled();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('row').filter({ hasText: 'Old keys' })).toBeVisible();
  await expect(deleteButton(page)).toBeHidden();

  await makeOwner(app.databaseUrl, groupId, mel);
  await page.goto(`/expenses/${groupId}`);
  await expect(page.getByText('Showing 2 of 2 expenses')).toBeVisible();
  await expect(deleteButton(page)).toBeHidden();
  await page.goto(`/transfers/${groupId}`);
  await expect(page.getByText('Showing 1 of 1 transfer')).toBeVisible();
  await expect(deleteButton(page)).toBeHidden();
});
