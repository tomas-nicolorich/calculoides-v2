// Planning the budget on the dashboard: the list of Budget Categories and its
// dialog. The rules behind a save are tested on the server.
import { randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { test } from './app.ts';
import { signUpAndConfirm } from './journey.ts';
import { addMember, createGroup } from './members-page.ts';
import { monthBefore } from './months.ts';

const serverFunctions = '**/_serverFn/**';

/** Ada's Group, in which Mel earns €1,000 and Ada nothing. */
async function dashboard(page: Page, app: { outbox: string; databaseUrl: string }) {
  const tag = randomUUID().slice(0, 8);
  await signUpAndConfirm(page, app.outbox, `ada-${tag}@example.com`);
  const groupId = await createGroup(page, 'Flat');
  await addMember(app.databaseUrl, groupId, {
    name: 'Mel Member',
    email: `mel-${tag}@example.com`,
    incomeCents: 100_000,
  });
  await page.goto(`/dashboard/${groupId}`);
  return groupId;
}

function categories(page: Page): Locator {
  return page.getByRole('region', { name: 'Budget Categories' });
}

/** The button that opens and closes a category. */
function category(page: Page, name: string): Locator {
  return categories(page).getByRole('button', { name: new RegExp(`^${name}`, 'u') });
}

async function addCategory(page: Page, name: string, amount: string): Promise<Locator> {
  await categories(page).getByRole('button', { name: 'New Category' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add Category' });
  await dialog.getByLabel('Category Name').fill(name);
  await dialog.getByLabel('Monthly Budget (€)').fill(amount);
  return dialog;
}

test('a Member adds a category, sees each quota, and edits it', async ({ page, app }) => {
  await dashboard(page, app);
  await expect(categories(page)).toContainText('No categories yet');

  const added = await addCategory(page, 'Rent', '600');
  await added.getByRole('button', { name: 'Icon: Other' }).click();
  await page.getByRole('textbox', { name: 'Search icons' }).fill('house');
  await page.getByRole('button', { name: 'House', exact: true }).click();
  await expect(added.getByRole('button', { name: 'Icon: House' })).toBeVisible();

  // Everyone to start with.
  const ada = added.getByRole('button', { name: 'Ada', exact: true });
  await expect(ada).toHaveAttribute('aria-pressed', 'true');
  await expect(added).toContainText('Everyone. People who join later are added.');
  await ada.click();
  await expect(ada).toHaveAttribute('aria-pressed', 'false');
  await expect(added).toContainText("Only these Members. People who join later aren't added.");
  await added.getByRole('checkbox', { name: 'Show who owes whom' }).check();
  await added.getByRole('button', { name: 'Save Category' }).click();

  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(category(page, 'Rent')).toContainText('€600.00');
  await expect(category(page, 'Rent')).toContainText('0% spent');
  await expect(page.getByRole('region', { name: 'Remaining Balance' })).toContainText('€400.00');

  await category(page, 'Rent').click();
  const lines = categories(page).getByRole('list', { name: 'Rent per Member' });
  const mel = lines.getByRole('listitem').filter({ hasText: 'Mel Member' });
  await expect(mel).toContainText('100.0%');
  await expect(mel).toContainText('€600.00 left');
  await expect(lines.getByRole('listitem').filter({ hasText: 'Ada' })).toContainText(
    'Not included',
  );

  await categories(page).getByRole('button', { name: 'Edit Rent' }).click();
  const edited = page.getByRole('dialog', { name: 'Edit Category' });
  await expect(edited.getByLabel('Monthly Budget (€)')).toHaveValue('600.00');
  await expect(edited.getByRole('checkbox', { name: 'Show who owes whom' })).toBeChecked();
  await expect(edited.getByRole('button', { name: 'Ada', exact: true })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await edited.getByLabel('Category Name').fill('Home');
  await edited.getByLabel('Monthly Budget (€)').fill('700.5');
  await edited.getByRole('button', { name: 'Save Changes' }).click();

  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(category(page, 'Home')).toContainText('€700.50');
  await expect(category(page, 'Home')).toHaveAttribute('aria-expanded', 'true');
});

test('a save that fails keeps the dialog and what was typed', async ({ page, app }) => {
  await dashboard(page, app);
  const dialog = await addCategory(page, 'Food', '250');
  await page.route(serverFunctions, (route) => route.abort());

  await dialog.getByRole('button', { name: 'Save Category' }).click();

  await expect(dialog.getByRole('alert')).toHaveText(
    "We couldn't confirm that this was saved. Try again.",
  );
  await expect(dialog.getByLabel('Category Name')).toHaveValue('Food');
  await expect(dialog.getByLabel('Monthly Budget (€)')).toHaveValue('250');

  await page.unroute(serverFunctions);
  await dialog.getByRole('button', { name: 'Save Category' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(category(page, 'Food')).toHaveCount(1);
});

test('a past month lists its categories with no way to add or edit', async ({ page, app }) => {
  const groupId = await dashboard(page, app);
  const dialog = await addCategory(page, 'Rent', '600');
  await dialog.getByRole('button', { name: 'Save Category' }).click();
  await expect(category(page, 'Rent')).toBeVisible();
  const past = await monthBefore(app.databaseUrl, groupId);

  await page.goto(`/dashboard/${groupId}?month=${past}`);

  await category(page, 'Rent').click();
  await expect(categories(page).getByRole('list', { name: 'Rent per Member' })).toBeVisible();
  await expect(categories(page).getByRole('button', { name: 'New Category' })).toHaveCount(0);
  await expect(categories(page).getByRole('button', { name: 'Edit Rent' })).toHaveCount(0);
});
