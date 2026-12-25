// Browser journey 3: add a category, an Expense and a Transfer, then check the
// dashboard and Who pays whom, on desktop and on phones.
import { randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { test } from './app.ts';
import { signUpAndConfirm } from './journey.ts';
import { addMember, createGroup, inDatabase } from './members-page.ts';
import { monthBefore } from './months.ts';

const sizes = {
  desktop: { width: 1280, height: 720 },
  phone: { width: 390, height: 844 },
};

const region = (page: Page, name: string): Locator => page.getByRole('region', { name });

async function choose(page: Page, field: Locator, option: string): Promise<void> {
  await field.click();
  await page.getByRole('option', { name: option }).click();
}

/** Ada's Group, in which she and Mel earn €1,000 each. It has no categories. */
async function flat(page: Page, app: { outbox: string; databaseUrl: string }): Promise<string> {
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
  return groupId;
}

/** Rent at €600, split between both, with "Show who owes whom". */
async function addRent(page: Page): Promise<void> {
  await region(page, 'Budget Categories').getByRole('button', { name: 'New Category' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add Category' });
  await dialog.getByLabel('Category Name').fill('Rent');
  await dialog.getByLabel('Monthly Budget (€)').fill('600');
  await dialog.getByRole('checkbox', { name: 'Show who owes whom' }).check();
  await dialog.getByRole('button', { name: 'Save Category' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
}

/** Ada pays the whole rent. */
async function payRent(page: Page): Promise<void> {
  await region(page, 'Recent Expenses')
    .getByRole('button', { name: 'Add your first expense' })
    .click();
  const dialog = page.getByRole('dialog', { name: 'Add Expense' });
  await dialog.getByLabel('Description').fill('Rent');
  await dialog.getByLabel('Amount (€)').fill('600');
  await choose(page, dialog.getByLabel('Category'), 'Rent');
  await dialog.getByRole('button', { name: 'Log Expense' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
}

/** Mel gives Ada €100 of their part of Rent. */
async function transferToAda(page: Page): Promise<void> {
  const categories = region(page, 'Budget Categories');
  await categories.getByRole('button', { name: /^Rent/u }).click();
  await categories.getByRole('button', { name: 'Transfer from Mel Member' }).click();
  const dialog = page.getByRole('dialog', { name: 'Transfer Budget' });
  await choose(page, dialog.getByLabel('To'), 'Ada');
  await dialog.getByLabel('Amount (€)').fill('100');
  await dialog.getByRole('button', { name: 'Send Transfer' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
}

for (const [size, viewport] of Object.entries(sizes)) {
  test.describe(`on a ${size}`, () => {
    test.use({ viewport });

    test('a category, an Expense and a Transfer show on the dashboard and in Who pays whom', async ({
      page,
      app,
    }) => {
      const groupId = await flat(page, app);
      await page.goto(`/dashboard/${groupId}`);
      const owed = region(page, 'Who pays whom');
      const payments = owed.getByRole('list', { name: 'Payments' }).getByRole('listitem');
      const remaining = region(page, 'Remaining Balance');
      // No category is marked yet, so the loaded dashboard has no card.
      await expect(remaining).toContainText('€2,000.00');
      await expect(owed).toHaveCount(0);

      await addRent(page);
      await expect(owed).toContainText('Nobody owes anything');
      await expect(owed).toContainText(
        "Based on the categories marked for this. The app doesn't track these payments.",
      );
      await expect(remaining).toContainText('€1,400.00');

      await payRent(page);
      await expect(payments).toHaveText([/Mel.*to.*You.*€300\.00/u]);
      await expect(region(page, 'Recent Expenses')).toContainText('-€600.00');
      await expect(region(page, 'Budget Categories')).toContainText('100% spent');

      await transferToAda(page);
      await expect(payments).toHaveText([/Mel.*to.*You.*€200\.00/u]);
      await expect(region(page, 'Budget Transfers')).toContainText('€100.00');
      // Ada now budgets €400 of Rent and Mel €200.
      await expect(remaining).toContainText('€600.00');
      await expect(remaining).toContainText('€800.00');
      // It is for reference: nothing in it pays or records anything.
      await expect(owed.getByRole('button')).toHaveCount(0);
      await expect(owed.getByRole('link')).toHaveCount(0);

      // A past month has no card, although its category is marked.
      const past = await monthBefore(app.databaseUrl, groupId);
      await inDatabase(app.databaseUrl, (client) =>
        client.query('update period_categories set shows_amounts_owed = true where group_id = $1', [
          groupId,
        ]),
      );
      await page.goto(`/dashboard/${groupId}?month=${past}`);
      await expect(remaining).toContainText('€1,400.00');
      await expect(owed).toHaveCount(0);
    });
  });
}
