// The Owner's corrections of a past month on the dashboard. The rules behind them
// are tested on the server.
import { randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { test } from './app.ts';
import { signUpAndConfirm } from './journey.ts';
import { addMember, createGroup, inDatabase, makeOwner } from './members-page.ts';
import { monthBefore } from './months.ts';

/** Ada's Group with Rent at €600, in which Mel earns €1,000, this month and last. */
async function twoMonths(page: Page, app: { outbox: string; databaseUrl: string }) {
  const tag = randomUUID().slice(0, 8);
  const mel = `mel-${tag}@example.com`;
  await signUpAndConfirm(page, app.outbox, `ada-${tag}@example.com`);
  const groupId = await createGroup(page, 'Flat');
  await addMember(app.databaseUrl, groupId, {
    name: 'Mel Member',
    email: mel,
    incomeCents: 100_000,
  });
  await inDatabase(app.databaseUrl, async (client) => {
    const id = randomUUID();
    await client.query('insert into categories (id, group_id) values ($1, $2)', [id, groupId]);
    await client.query(
      `insert into period_categories
         (group_id, month, category_id, name, amount_cents, applies_to_everyone)
       select group_id, month, $2, 'Rent', 60000, true from periods where group_id = $1`,
      [groupId, id],
    );
  });
  const past = await monthBefore(app.databaseUrl, groupId);
  return { groupId, mel, past };
}

function section(page: Page, name: string): Locator {
  return page.getByRole('region', { name });
}

/** Opens Rent, and returns its button that corrects the amount. */
async function openRent(page: Page): Promise<Locator> {
  const categories = section(page, 'Budget Categories');
  await categories.getByRole('button', { name: /^Rent/u }).click();
  await expect(categories.getByRole('list', { name: 'Rent per Member' })).toBeVisible();
  return categories.getByRole('button', { name: 'Correct amount of Rent' });
}

test('the Owner corrects an income and an amount of last month only', async ({ page, app }) => {
  const { groupId, past } = await twoMonths(page, app);
  await page.goto(`/dashboard/${groupId}?month=${past}`);
  const incomes = section(page, 'Income Overview');
  const balances = section(page, 'Remaining Balance');
  await expect(balances).toContainText('€400.00');

  await incomes.getByRole('button', { name: 'Correct incomes' }).click();
  const income = page.getByRole('dialog', { name: /^Correct incomes for \w+ \d{4}$/u });
  await expect(income).toContainText(/Only \w+ \d{4} changes\./u);
  const mels = income.getByRole('spinbutton', { name: 'Income for Mel Member' });
  await mels.fill('');
  await expect(income.getByRole('alert')).toHaveText(
    'Enter a valid non-negative income for Mel Member.',
  );
  await expect(income.getByRole('button', { name: 'Save Correction' })).toBeDisabled();
  await mels.fill('1500');
  await income.getByRole('button', { name: 'Save Correction' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(incomes).toContainText('€1,500.00');
  await expect(balances).toContainText('€900.00');

  const correctRent = await openRent(page);
  await expect(page.getByRole('button', { name: 'Edit Rent' })).toHaveCount(0);
  await correctRent.click();
  const amount = page.getByRole('dialog', { name: /^Correct amount for \w+ \d{4}$/u });
  await expect(amount.getByLabel('Monthly Budget (€)')).toHaveValue('600.00');
  await amount.getByLabel('Monthly Budget (€)').fill('700');
  await amount.getByRole('button', { name: 'Save Correction' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(balances).toContainText('€800.00');

  await page.getByRole('button', { name: 'Next month' }).click();
  await expect(incomes).toContainText('€1,000.00');
  await expect(balances).toContainText('€400.00');
  await expect(incomes.getByRole('button', { name: 'Correct incomes' })).toHaveCount(0);
  await expect(await openRent(page)).toHaveCount(0);
});

test('a Member and an archived month offer no correction', async ({ page, app }) => {
  const { groupId, mel, past } = await twoMonths(page, app);
  await inDatabase(app.databaseUrl, (client) =>
    client.query(
      `update periods set archived_at = now() where group_id = $1 and to_char(month, 'YYYY-MM') = $2`,
      [groupId, past],
    ),
  );
  const noCorrection = async () => {
    await expect(section(page, 'Income Overview')).toContainText('€1,000.00');
    await expect(await openRent(page)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Correct incomes' })).toHaveCount(0);
  };

  // The Owner, in the archived month.
  await page.goto(`/dashboard/${groupId}?month=${past}`);
  await noCorrection();

  // A Member, in the same month while it was open.
  await inDatabase(app.databaseUrl, (client) =>
    client.query('update periods set archived_at = null where group_id = $1', [groupId]),
  );
  await makeOwner(app.databaseUrl, groupId, mel);
  await page.reload();
  await noCorrection();
});
