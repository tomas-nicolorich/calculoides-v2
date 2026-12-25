// Recording Transfers from a category and finding them again, on desktop and on
// phones. The rules behind a save and the list are tested on the server. Also
// here, because Expenses and Transfers share the code: what a Member who isn't
// the Owner sees, how a Former Member shows, and moving between pages.
import { randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { test } from './app.ts';
import { archiveBeside } from './archiving.ts';
import { heading, signUpAndConfirm } from './journey.ts';
import { addMember, createGroup, inDatabase, makeOwner } from './members-page.ts';
import { categoryInDatabase, monthBefore } from './months.ts';
import { expensesInDatabase, transfersInDatabase } from './records-in-database.ts';

const serverFunctions = '**/_serverFn/**';
const phone = { width: 390, height: 844 };

interface App {
  outbox: string;
  databaseUrl: string;
}

/**
 * Ada's Group, in which she and Mel earn €1,000 each and Rent is €600, so each
 * has a quota of €300.
 */
async function flat(page: Page, app: App) {
  const tag = randomUUID().slice(0, 8);
  await signUpAndConfirm(page, app.outbox, `ada-${tag}@example.com`);
  const groupId = await createGroup(page, 'Flat');
  await inDatabase(app.databaseUrl, (client) =>
    client.query('update period_members set income_cents = 100000 where group_id = $1', [groupId]),
  );
  const mel = `mel-${tag}@example.com`;
  await addMember(app.databaseUrl, groupId, {
    name: 'Mel Member',
    email: mel,
    incomeCents: 100_000,
  });
  await categoryInDatabase(app.databaseUrl, groupId, { name: 'Rent', amountCents: 60_000 });
  return { groupId, tag, mel, here: { url: app.databaseUrl, groupId } };
}

/** Opens Rent on the dashboard, and returns each Member's part of it. */
async function openRent(page: Page): Promise<Locator> {
  await page
    .getByRole('region', { name: 'Budget Categories' })
    .getByRole('button', { name: /^Rent/u })
    .click();
  return page.getByRole('list', { name: 'Rent per Member' });
}

const memberPart = (parts: Locator, name: string) =>
  parts.getByRole('listitem').filter({ hasText: name });

const transferFrom = (parts: Locator, name: string) =>
  parts.getByRole('button', { name: `Transfer from ${name}` });

async function choose(page: Page, field: Locator, option: string): Promise<void> {
  await field.click();
  await page.getByRole('option', { name: option }).click();
}

const transferDialog = (page: Page) => page.getByRole('dialog', { name: 'Transfer Budget' });
const details = (page: Page) => page.getByRole('dialog', { name: 'Transfer Details' });
const recent = (page: Page) => page.getByRole('region', { name: 'Budget Transfers' });
const table = (page: Page, name: string) => page.getByRole('table', { name });
const nextPage = (page: Page) => page.getByRole('button', { name: 'Next page' });
const previousPage = (page: Page) => page.getByRole('button', { name: 'Previous page' });

test('a Transfer from a category moves quota, and can be found and deleted', async ({
  page,
  app,
}) => {
  const { groupId } = await flat(page, app);
  await page.goto(`/dashboard/${groupId}`);
  await expect(recent(page)).toContainText('No recent transfers');
  const parts = await openRent(page);

  await transferFrom(parts, 'Mel Member').click();
  const dialog = transferDialog(page);
  await expect(dialog).toContainText("Move budget from Mel's quota in Rent to another member.");
  await expect(dialog).toContainText('Mel can give up to €300.00');
  await choose(page, dialog.getByLabel('To'), 'Ada');
  // More than Mel has: refused, and the dialog keeps what was typed.
  await dialog.getByLabel('Amount (€)').fill('400');
  await dialog.getByRole('button', { name: 'Send Transfer' }).click();
  await expect(dialog.getByRole('alert')).toHaveText(
    "The giver can give only €300.00 in this category, so this wasn't saved.",
  );
  await expect(dialog.getByLabel('Amount (€)')).toHaveValue('400');
  await dialog.getByLabel('Amount (€)').fill('100');
  await dialog.getByRole('button', { name: 'Send Transfer' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();

  await expect(memberPart(parts, 'Mel Member')).toContainText('€200.00');
  await expect(memberPart(parts, 'Ada')).toContainText('€400.00');
  await expect(recent(page).getByRole('listitem')).toContainText('€100.00');
  // Each earns €1,000, so Ada has €600 left over and Mel €800.
  const remaining = page.getByRole('region', { name: 'Remaining Balance' });
  await expect(remaining).toContainText('€600.00');
  await expect(remaining).toContainText('€800.00');

  await recent(page).getByRole('link', { name: 'View All' }).click();
  await expect(heading(page, 'Budget Transfers')).toBeVisible();
  await expect(page.getByText('History of transfers for Flat')).toBeVisible();
  await expect(page.getByText('Showing 1 of 1 transfer')).toBeVisible();

  // A click anywhere on the row opens it: here on the amount, which the row's
  // button covers. `force` sends the click to whatever is on top at that spot.
  const amount = table(page, 'Transfers').getByRole('cell', { name: '€100.00', exact: true });
  await amount.click({ force: true });
  await expect(details(page)).toContainText('Mel Member');
  await details(page).getByRole('button', { name: 'Close' }).first().click();
  await expect(page.getByRole('dialog')).toBeHidden();

  await page.getByRole('button', { name: /^Options for the Transfer/u }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  const confirmation = page.getByRole('dialog', { name: 'Delete Transfer' });
  await confirmation.getByRole('button', { name: 'Delete Transfer' }).click();
  await expect(page.getByText(/^No transfers in \w+ \d{4}\.$/u)).toBeVisible();
  await expect(page.getByText('To record one, open a category on the dashboard.')).toBeVisible();
});

test('the dashboard’s empty Transfers card says how to record one, where one can be', async ({
  page,
  app,
}) => {
  const { groupId } = await flat(page, app);
  const past = await monthBefore(app.databaseUrl, groupId);
  await page.goto(`/dashboard/${groupId}`);
  await expect(recent(page)).toContainText('To record one, open a category.');

  await archiveBeside(page, groupId, past);
  await page.goto(`/dashboard/${groupId}?month=${past}`);

  await expect(page.getByText(/is archived, so nothing in it can change\./u)).toBeVisible();
  await expect(recent(page)).toContainText('No recent transfers');
  await expect(recent(page)).not.toContainText('To record one');
});

test('the Transfers page filters and reloads', async ({ page, app }) => {
  const { groupId, here } = await flat(page, app);
  await page.goto(`/transfers/${groupId}`);
  await expect(page.getByText(/^No transfers in/u)).toBeVisible();

  await transfersInDatabase(here, { from: 'Mel Member', to: 'Ada', cents: 100 });
  await page.getByRole('button', { name: 'Reload data' }).click();
  await expect(page.getByText('Showing 1 of 1 transfer')).toBeVisible();

  await page.getByRole('button', { name: 'Filters' }).click();
  // Without dates, which only Expenses are filtered by.
  await expect(page.getByRole('button', { name: /^From/u })).toHaveCount(0);
  await choose(page, page.getByRole('combobox', { name: 'Category' }), 'Rent');
  await choose(page, page.getByRole('combobox', { name: 'Member' }), 'Ada');
  await expect(page).toHaveURL(/member=/u);
  await expect(page.getByText('Showing 1 of 1 transfer')).toBeVisible();
  await page.goto(`/transfers/${groupId}?member=${randomUUID()}`);
  await expect(page.getByText('Nothing matches these filters')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).first().click();
  await expect(page.getByText('Showing 1 of 1 transfer')).toBeVisible();

  // Dates in the address don't apply to Transfers.
  await page.goto(`/transfers/${groupId}?from=2000-01-01`);
  await expect(page.getByText('Showing 1 of 1 transfer')).toBeVisible();
  await expect(page.getByRole('button', { name: /^\w+ \d{4}, choose a month$/u })).toBeVisible();
});

test('trying again after a lost answer records the Transfer once', async ({ page, app }) => {
  const { groupId } = await flat(page, app);
  await page.goto(`/dashboard/${groupId}`);
  const parts = await openRent(page);
  await transferFrom(parts, 'Mel Member').click();
  const dialog = transferDialog(page);
  await choose(page, dialog.getByLabel('To'), 'Ada');
  // All Mel has, so a second Transfer would be refused.
  await dialog.getByLabel('Amount (€)').fill('300');
  // The server saves, and its answer never arrives. Only the save's: the check of
  // who is logged in, which follows a failed save, would still be on its way at
  // `unroute`.
  await page.route(serverFunctions, async (route) => {
    if (route.request().method() !== 'POST') {
      await route.continue();
      return;
    }
    await route.fetch();
    await route.abort();
  });
  await dialog.getByRole('button', { name: 'Send Transfer' }).click();
  await expect(dialog.getByRole('alert')).toHaveText(
    "We couldn't confirm that this was saved. Try again.",
  );

  await page.unroute(serverFunctions);
  await dialog.getByRole('button', { name: 'Send Transfer' }).click();

  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(recent(page).getByRole('listitem')).toHaveCount(1);
  await expect(memberPart(parts, 'Mel Member')).toContainText('€0.00');
});

test('a Member records and deletes only their own, and sees who has left', async ({
  page,
  app,
}) => {
  const { groupId, tag, mel, here } = await flat(page, app);
  for (const name of ['Sam Saver', 'Fred Former']) {
    const email = `${name.split(' ')[0]?.toLowerCase()}-${tag}@example.com`;
    // oxlint-disable-next-line eslint/no-await-in-loop -- in the order they join
    await addMember(app.databaseUrl, groupId, { name, email, incomeCents: 100_000 });
  }
  await transfersInDatabase(here, { from: 'Mel Member', to: 'Ada', cents: 100 });
  await transfersInDatabase(here, { from: 'Mel Member', to: 'Sam Saver', cents: 200 });
  await transfersInDatabase(here, { from: 'Fred Former', to: 'Mel Member', cents: 300 });
  await expensesInDatabase(here, { paidBy: 'Ada', description: 'Bread' });
  await expensesInDatabase(here, { paidBy: 'Fred Former', description: 'Old milk' });
  // Ada stays as a Member who isn't the Owner, and Fred leaves.
  await makeOwner(app.databaseUrl, groupId, mel);
  await inDatabase(app.databaseUrl, (client) =>
    client.query(
      `update members set left_at = now() where group_id = $1
       and user_id = (select id from users where email = $2)`,
      [groupId, `fred-${tag}@example.com`],
    ),
  );

  await page.goto(`/transfers/${groupId}`);
  const rows = table(page, 'Transfers').getByRole('row');
  await expect(rows.filter({ hasText: '€3.00' })).toContainText('Fred(Former)');
  await expect(page.getByRole('button', { name: /^Options for the Transfer/u })).toHaveCount(1);
  await rows
    .filter({ hasText: '€2.00' })
    .getByRole('button', { name: /^Details of/u })
    .click();
  await expect(details(page)).toContainText('Sam Saver');
  await expect(details(page).getByRole('button', { name: 'Delete Transfer' })).toHaveCount(0);
  await details(page).getByRole('button', { name: 'Close' }).first().click();
  await rows
    .filter({ hasText: '€1.00' })
    .getByRole('button', { name: /^Details of/u })
    .click();
  await expect(details(page).getByRole('button', { name: 'Delete Transfer' })).toBeVisible();

  await page.goto(`/dashboard/${groupId}`);
  await expect(
    page
      .getByRole('region', { name: 'Recent Expenses' })
      .getByRole('listitem')
      .filter({ hasText: 'Old milk' }),
  ).toContainText('Fred(Former)');
  const parts = await openRent(page);
  await expect(transferFrom(parts, 'Fred Former')).toHaveCount(0);
  const dialog = transferDialog(page);
  // From their own row: "From" is them, and "To" is another who is still in.
  await transferFrom(parts, 'Ada').click();
  await expect(dialog.getByLabel('From')).toHaveCount(0);
  await dialog.getByLabel('To').click();
  await expect(page.getByRole('option')).toHaveText(['Mel Member', 'Sam Saver']);
  await page.keyboard.press('Escape');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  // From another's row, they receive.
  await transferFrom(parts, 'Sam Saver').click();
  await expect(dialog.getByLabel('To')).toHaveCount(0);
  await expect(dialog).toContainText('Ada');
  await dialog.getByLabel('Amount (€)').fill('4');
  await dialog.getByRole('button', { name: 'Send Transfer' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(recent(page).getByRole('listitem').filter({ hasText: '€4.00' })).toBeVisible();

  await page.goto(`/expenses/${groupId}`);
  const expenses = table(page, 'Expenses').getByRole('row');
  await expect(expenses.filter({ hasText: 'Old milk' })).toContainText('Fred(Former)');
  await expect(page.getByRole('button', { name: 'Options for Bread' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Options for Old milk' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Add Expense', exact: true }).click();
  const added = page.getByRole('dialog', { name: 'Add Expense' });
  // Who paid is plain text, not a choice.
  await expect(added.getByText('Paid By')).toBeVisible();
  await expect(added.getByLabel('Paid By')).toHaveCount(0);
  await expect(added.getByText('Ada', { exact: true })).toBeVisible();
  await added.getByRole('button', { name: 'Cancel' }).click();

  await page.setViewportSize(phone);
  await expect(page.getByText('Tap an Expense you paid to edit it.')).toBeVisible();
  const list = page.getByRole('list', { name: 'Expenses' });
  await expect(list.getByRole('listitem')).toHaveCount(2);
  await expect(list.getByRole('button')).toHaveCount(1);
  await expect(list.getByRole('button')).toContainText('Bread');
});

test('lists longer than 25 are moved through a page at a time', async ({ page, app }) => {
  const { groupId, here } = await flat(page, app);
  await transfersInDatabase(here, { from: 'Mel Member', to: 'Ada', cents: 100, count: 26 });
  await expensesInDatabase(here, { paidBy: 'Ada', description: 'Bread', count: 26 });

  for (const [path, name, many] of [
    ['transfers', 'Transfers', 'transfers'],
    ['expenses', 'Expenses', 'expenses'],
  ] as const) {
    // oxlint-disable no-await-in-loop -- one list after the other
    await page.goto(`/${path}/${groupId}`);
    const rows = table(page, name).getByRole('row');
    await expect(page.getByText(`Showing 25 of 26 ${many}`)).toBeVisible();
    // The heading row and 25 of them.
    await expect(rows).toHaveCount(26);
    await expect(page.getByText('1–25 of 26')).toBeVisible();
    await expect(previousPage(page)).toBeDisabled();

    await nextPage(page).click();
    await expect(page).toHaveURL(/page=2/u);
    await expect(page.getByText('26–26 of 26')).toBeVisible();
    await expect(rows).toHaveCount(2);
    await expect(nextPage(page)).toBeDisabled();

    await previousPage(page).click();
    await expect(page.getByText('1–25 of 26')).toBeVisible();
    await expect(page).not.toHaveURL(/page=/u);
    await nextPage(page).click();
    await expect(rows).toHaveCount(2);

    // Deleting the only one of the last page goes back one.
    await page.getByRole('button', { name: /^Options for/u }).click();
    await page.getByRole('menuitem', { name: 'Delete' }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /^Delete (?:Transfer|Expense)$/u })
      .click();
    await expect(page.getByText(`Showing 25 of 25 ${many}`)).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Pages' })).toHaveCount(0);
    // oxlint-enable no-await-in-loop
  }

  // Of the 25 Transfers that are left, and of as many Expenses and one more, the
  // dashboard shows the latest five.
  await expensesInDatabase(here, { paidBy: 'Ada', description: 'Milk' });
  await page.goto(`/dashboard/${groupId}`);
  await expect(recent(page).getByRole('listitem')).toHaveCount(5);
  const expenses = page.getByRole('region', { name: 'Recent Expenses' }).getByRole('listitem');
  await expect(expenses).toHaveCount(5);
  await expect(expenses.first()).toContainText('Milk');
});

test.describe('on a phone', () => {
  test.use({ viewport: phone });

  test('Records switches to Transfers, where a row opens with a tap or a key', async ({
    page,
    app,
  }) => {
    const { groupId } = await flat(page, app);
    await page.goto(`/dashboard/${groupId}`);
    const parts = await openRent(page);
    await transferFrom(parts, 'Mel Member').click();
    const dialog = transferDialog(page);
    await choose(page, dialog.getByLabel('To'), 'Ada');
    await dialog.getByLabel('Amount (€)').fill('25');
    await dialog.getByRole('button', { name: 'Send Transfer' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();

    const records = page
      .getByRole('navigation', { name: 'Tabs' })
      .getByRole('link', { name: 'Records' });
    await records.click();
    const lists = page.getByRole('group', { name: 'Records' });
    await lists.getByRole('button', { name: 'Transfers' }).click();
    await expect(heading(page, 'Budget Transfers')).toBeVisible();
    await expect(lists.getByRole('button', { name: 'Transfers' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(records).toHaveAttribute('aria-current', 'page');
    await expect(page.getByText('Tap a transfer to see its details.')).toBeVisible();

    const row = page.getByRole('list', { name: 'Transfers' }).getByRole('button');
    for (const key of ['Enter', 'Space']) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- one way of opening after the other
      await row.press(key);
      // oxlint-disable-next-line eslint/no-await-in-loop -- the same
      await details(page).getByRole('button', { name: 'Close' }).first().click();
      // oxlint-disable-next-line eslint/no-await-in-loop -- the same
      await expect(page.getByRole('dialog')).toBeHidden();
    }
    await row.click();
    await details(page).getByRole('button', { name: 'Delete Transfer' }).click();
    await page
      .getByRole('dialog', { name: 'Delete Transfer' })
      .getByRole('button', { name: 'Delete Transfer' })
      .click();
    await expect(page.getByText(/^No transfers in/u)).toBeVisible();

    await lists.getByRole('button', { name: 'Expenses' }).click();
    await expect(heading(page, 'All Expenses')).toBeVisible();
  });
});
