// Recording Expenses from the dashboard and the Expenses page, on desktop and on
// phones. The rules behind a save and the list are tested on the server.
import { randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { daysIn } from '../src/calendar/months.ts';
import { test } from './app.ts';
import { archiveBeside } from './archiving.ts';
import { heading, signUpAndConfirm } from './journey.ts';
import { addMember, createGroup, inDatabase } from './members-page.ts';
import { categoryInDatabase, monthBefore } from './months.ts';
import { expensesInDatabase } from './records-in-database.ts';

const serverFunctions = '**/_serverFn/**';
const phone = { width: 390, height: 844 };

/** Ada's Group, in which Mel earns €1,000 and Ada nothing, with Rent at €600. */
async function flat(page: Page, app: { outbox: string; databaseUrl: string }) {
  const tag = randomUUID().slice(0, 8);
  await signUpAndConfirm(page, app.outbox, `ada-${tag}@example.com`);
  const groupId = await createGroup(page, 'Flat');
  await addMember(app.databaseUrl, groupId, {
    name: 'Mel Member',
    email: `mel-${tag}@example.com`,
    incomeCents: 100_000,
  });
  await categoryInDatabase(app.databaseUrl, groupId, { name: 'Rent', amountCents: 60_000 });
  return groupId;
}

function recent(page: Page): Locator {
  return page.getByRole('region', { name: 'Recent Expenses' });
}

/** The desktop table's row of the Expense. */
function row(page: Page, description: string): Locator {
  return page.getByRole('row').filter({ hasText: description });
}

async function fill(dialog: Locator, description: string, amount: string): Promise<void> {
  await dialog.getByLabel('Description').fill(description);
  await dialog.getByLabel('Amount (€)').fill(amount);
}

async function choose(page: Page, field: Locator, option: string): Promise<void> {
  await field.click();
  await page.getByRole('option', { name: option }).click();
}

/** Records an Expense in Rent through the dialog that `add` opens. */
async function record(page: Page, add: Locator, description: string, amount: string) {
  await add.click();
  const dialog = page.getByRole('dialog', { name: 'Add Expense' });
  await fill(dialog, description, amount);
  await choose(page, dialog.getByLabel('Category'), 'Rent');
  await dialog.getByRole('button', { name: 'Log Expense' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
}

/** Every "Add Expense". A list that loads empty brings one of its own. */
const addButtons = (page: Page) => page.getByRole('button', { name: 'Add Expense', exact: true });

/** The header's, or the round one on a phone: there from the start. */
const addButton = (page: Page) => addButtons(page).first();

test('a quick add on the dashboard shows there and on the Expenses page', async ({ page, app }) => {
  const groupId = await flat(page, app);
  await page.goto(`/dashboard/${groupId}`);
  await expect(recent(page)).toContainText('No recent expenses');

  await record(
    page,
    recent(page).getByRole('button', { name: 'Add your first expense' }),
    'Keys',
    '150',
  );

  await expect(recent(page)).toContainText('-€150.00');
  const categories = page.getByRole('region', { name: 'Budget Categories' });
  await expect(categories).toContainText('25% spent');
  await record(page, addButton(page), 'Deposit', '60.5');
  await expect(recent(page).getByRole('listitem')).toHaveCount(2);

  await categories.getByRole('button', { name: /^Rent/u }).click();
  await categories.getByRole('link', { name: 'See expenses in Rent' }).click();
  await expect(heading(page, 'All Expenses')).toBeVisible();
  await expect(page).toHaveURL(/category=/u);
  await expect(page.getByLabel('Category')).toContainText('Rent');
  await expect(page.getByText('Total €210.50')).toBeVisible();

  await page.getByRole('link', { name: 'Dashboard' }).click();
  await recent(page).getByRole('link', { name: 'View All' }).click();
  await expect(page.getByText('Showing 2 of 2 expenses')).toBeVisible();
});

test('the Expenses page edits, filters and deletes', async ({ page, app }) => {
  const groupId = await flat(page, app);
  await page.goto(`/expenses/${groupId}`);
  await expect(page.getByText(/^No expenses in \w+ \d{4}\.$/u)).toBeVisible();
  // The empty card's own button, below the header's.
  await record(page, addButtons(page).last(), 'Keys', '150');

  await page.getByRole('button', { name: 'Options for Keys' }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  const edited = page.getByRole('dialog', { name: 'Edit Expense' });
  await expect(edited.getByLabel('Amount (€)')).toHaveValue('150.00');
  await edited.getByLabel('Description').fill('Spare keys');
  await choose(page, edited.getByLabel('Paid By'), 'Mel Member');
  await edited.getByRole('button', { name: 'Save Changes' }).click();
  await expect(row(page, 'Spare keys')).toContainText('Mel');

  // Reload brings what changed elsewhere.
  const rename = (from: string, to: string) =>
    inDatabase(app.databaseUrl, (client) =>
      client.query(
        'update expenses set description = $3 where group_id = $1 and description = $2',
        [groupId, from, to],
      ),
    );
  await rename('Spare keys', 'House keys');
  await page.getByRole('button', { name: 'Reload data' }).click();
  await expect(row(page, 'House keys')).toBeVisible();
  await rename('House keys', 'Spare keys');
  await page.getByRole('button', { name: 'Reload data' }).click();
  await expect(row(page, 'Spare keys')).toBeVisible();

  await page.getByRole('button', { name: 'Filters' }).click();
  await choose(page, page.getByLabel('Member'), 'Ada');
  await expect(page.getByText('Nothing matches these filters')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).first().click();
  await expect(row(page, 'Spare keys')).toBeVisible();

  // A date searches across months, and the month selector says so.
  await page.getByRole('button', { name: /^From/u }).click();
  await page.getByRole('button', { name: /, 1 \w+ \d{4}$/u }).click();
  await expect(page.getByRole('button', { name: 'By date, choose a month' })).toBeVisible();
  await expect(row(page, 'Spare keys')).toBeVisible();
  // Choosing the month, even the same one, drops the dates.
  await page.getByRole('button', { name: 'By date, choose a month' }).click();
  await page.getByRole('menuitemradio').first().click();
  await expect(page).not.toHaveURL(/from=/u);
  await expect(page.getByRole('button', { name: /^\w+ \d{4}, choose a month$/u })).toBeVisible();

  await page.goto(`/expenses/${groupId}`);
  await page.getByRole('button', { name: 'Options for Spare keys' }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  const confirmation = page.getByRole('dialog', { name: 'Delete Expense' });
  await expect(confirmation).toContainText('Delete "Spare keys" (€150.00)?');
  await confirmation.getByRole('button', { name: 'Delete Expense' }).click();
  await expect(page.getByText(/^No expenses in \w+ \d{4}\.$/u)).toBeVisible();
});

test('a date in a past month records the Expense there', async ({ page, app }) => {
  const groupId = await flat(page, app);
  const past = await monthBefore(app.databaseUrl, groupId);
  await page.goto(`/expenses/${groupId}?month=${past}`);

  await addButton(page).click();
  const dialog = page.getByRole('dialog', { name: 'Add Expense' });
  await expect(dialog.getByRole('button', { name: /^Date/u })).toContainText(
    String(daysIn(`${past}-01`)),
  );
  await fill(dialog, 'Old bill', '12');
  await choose(page, dialog.getByLabel('Category'), 'Rent');
  await dialog.getByRole('button', { name: 'Log Expense' }).click();

  await expect(row(page, 'Old bill')).toBeVisible();
  await page.goto(`/expenses/${groupId}`);
  await expect(page.getByText(/^No expenses in/u)).toBeVisible();
});

test('trying again after a lost answer records the Expense once', async ({ page, app }) => {
  const groupId = await flat(page, app);
  await page.goto(`/expenses/${groupId}`);
  // The list has loaded, so its own "Add Expense" is there beside the header's.
  await expect(page.getByText(/^No expenses in/u)).toBeVisible();
  await addButton(page).click();
  const dialog = page.getByRole('dialog', { name: 'Add Expense' });
  await fill(dialog, 'Keys', '150');
  await choose(page, dialog.getByLabel('Category'), 'Rent');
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
  await dialog.getByRole('button', { name: 'Log Expense' }).click();
  await expect(dialog.getByRole('alert')).toHaveText(
    "We couldn't confirm that this was saved. Try again.",
  );
  await expect(dialog.getByLabel('Description')).toHaveValue('Keys');

  await page.unroute(serverFunctions);
  await dialog.getByRole('button', { name: 'Log Expense' }).click();

  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByText('Showing 1 of 1 expense')).toBeVisible();
});

test('a dialog says why when its Expense was deleted or its month archived', async ({
  page,
  app,
}) => {
  const groupId = await flat(page, app);
  // Only a month that has ended can be archived.
  const past = await monthBefore(app.databaseUrl, groupId);
  await expensesInDatabase(
    { url: app.databaseUrl, groupId },
    { paidBy: 'Ada', description: 'Deposit', date: `${past}-01` },
  );
  await page.goto(`/expenses/${groupId}`);
  await record(page, addButton(page), 'Keys', '150');
  const edit = async (description: string) => {
    await page.getByRole('button', { name: `Options for ${description}` }).click();
    await page.getByRole('menuitem', { name: 'Edit' }).click();
    const dialog = page.getByRole('dialog', { name: 'Edit Expense' });
    await dialog.getByLabel('Description').fill('Changed');
    return dialog;
  };

  const deleted = await edit('Keys');
  await inDatabase(app.databaseUrl, (client) =>
    client.query("delete from expenses where description = 'Keys' and group_id = $1", [groupId]),
  );
  await deleted.getByRole('button', { name: 'Save Changes' }).click();
  await expect(deleted.getByRole('alert')).toHaveText(
    "This Expense was deleted, so this wasn't saved.",
  );
  await expect(deleted.getByRole('button', { name: 'Save Changes' })).toBeDisabled();
  await expect(deleted.getByLabel('Description')).toHaveValue('Changed');
  await deleted.getByRole('button', { name: 'Cancel' }).click();
  await expect(row(page, 'Keys')).toHaveCount(0);

  await page.goto(`/expenses/${groupId}?month=${past}`);
  const archived = await edit('Deposit');
  await archiveBeside(page, groupId, past);
  await archived.getByRole('button', { name: 'Save Changes' }).click();
  await expect(archived.getByText(/was archived, so it can't change\./u)).toBeVisible();
  await expect(archived.getByRole('button', { name: 'Save Changes' })).toBeDisabled();
  await expect(archived.getByLabel('Description')).toHaveValue('Changed');
  await archived.getByRole('button', { name: 'Cancel' }).click();
  await expect(addButtons(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Options for Deposit' })).toHaveCount(0);
});

test.describe('on a phone', () => {
  test.use({ viewport: phone });

  test('Records opens on Expenses, where a row opens to be changed or deleted', async ({
    page,
    app,
  }) => {
    const groupId = await flat(page, app);
    await page.goto(`/dashboard/${groupId}`);
    await page
      .getByRole('navigation', { name: 'Tabs' })
      .getByRole('link', { name: 'Records' })
      .click();
    await expect(heading(page, 'All Expenses')).toBeVisible();
    // The round one above the tab bar.
    await record(page, addButton(page), 'Keys', '150');

    const keys = page.getByRole('list', { name: 'Expenses' }).getByRole('button');
    const dialog = page.getByRole('dialog', { name: 'Edit Expense' });
    for (const key of ['Enter', 'Space']) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- one way of opening after the other
      await keys.press(key);
      // oxlint-disable-next-line eslint/no-await-in-loop -- the same
      await dialog.getByRole('button', { name: 'Cancel' }).click();
      // oxlint-disable-next-line eslint/no-await-in-loop -- the same
      await expect(page.getByRole('dialog')).toBeHidden();
    }
    await keys.click();
    await dialog.getByRole('button', { name: 'Delete' }).click();
    await page
      .getByRole('dialog', { name: 'Delete Expense' })
      .getByRole('button', { name: 'Delete Expense' })
      .click();

    await expect(page.getByText(/^No expenses in/u)).toBeVisible();
  });
});
