import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { test } from './app.ts';
import { heading, signUpAndConfirm } from './journey.ts';
import {
  addMember,
  createGroup,
  makeOwner,
  noAccess,
  ownersPage,
  row,
  settings,
} from './members-page.ts';

const notOwner = "You are no longer the Owner of this Group, so this wasn't saved.";

function nameField(page: Page): Locator {
  return settings(page).getByRole('textbox', { name: 'Name' });
}

function newOwnerField(page: Page): Locator {
  return page.getByRole('dialog', { name: 'Change the Owner' }).getByRole('combobox', {
    name: 'New Owner',
  });
}

test('the Owner sees who is in the Group, renames it and hands it over', async ({ page, app }) => {
  const { owner, mel, sam } = await ownersPage(page, app, 'handover');
  await page.goto('/groups');
  await page.getByRole('main').getByRole('link').filter({ hasText: 'Flat' }).click();
  await page
    .getByRole('navigation', { name: 'Primary' })
    .getByRole('link', { name: 'Members' })
    .click();

  await expect(heading(page, 'Members')).toBeVisible();
  await expect(page).toHaveURL(/\/members\/[0-9a-f-]{36}$/u);
  await expect(row(page, owner)).toContainText('Ada (you)');
  await expect(row(page, owner).getByText('Owner', { exact: true })).toBeVisible();
  await expect(row(page, owner).getByTitle('Ada')).toHaveText('AD');
  // Avatar, name and email only, and the Owner's button: no income and no join date.
  await expect(row(page, mel)).toHaveText(`MMMel Member${mel}Remove`);

  await expect(nameField(page)).toHaveValue('Flat');
  const save = settings(page).getByRole('button', { name: 'Save' });
  await expect(save).toBeDisabled();
  await nameField(page).fill('Flat 4B');
  await save.click();
  await expect(page.getByRole('button', { name: 'Switch group' })).toHaveText('Flat 4B');
  await expect(save).toBeDisabled();
  await page.reload();
  await expect(nameField(page)).toHaveValue('Flat 4B');

  await settings(page).getByRole('button', { name: 'Change Owner' }).click();
  await newOwnerField(page).click();
  await page.getByRole('option', { name: `Sam Saver (${sam})` }).click();
  await page.getByRole('button', { name: 'Make Owner' }).click();

  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(row(page, sam).getByText('Owner', { exact: true })).toBeVisible();
  await expect(row(page, owner).getByText('Owner', { exact: true })).toHaveCount(0);
  await expect(settings(page)).toHaveCount(0);
});

test('a Member sees only the list, and an outsider nothing', async ({ page, browser, app }) => {
  const { groupId, owner } = await ownersPage(page, app, 'member');
  const theirs = await browser.newContext({ baseURL: app.url });
  const member = await theirs.newPage();
  await signUpAndConfirm(member, app.outbox, 'plain@example.com');

  await member.goto(`/members/${groupId}`);
  await expect(
    member.getByText("This Group doesn't exist or you no longer have access"),
  ).toBeVisible();

  await addMember(app.databaseUrl, groupId, { name: 'Ada', email: 'plain@example.com' });
  await member.reload();

  await expect(row(member, owner).getByText('Owner', { exact: true })).toBeVisible();
  await expect(row(member, 'plain@example.com')).toContainText('(you)');
  await expect(settings(member)).toHaveCount(0);
  await expect(member.getByRole('button', { name: 'Change Owner' })).toHaveCount(0);
  await theirs.close();
});

test('losing the Owner role while choosing the next one says why', async ({ page, app }) => {
  const { groupId, mel, sam } = await ownersPage(page, app, 'dialog');
  await settings(page).getByRole('button', { name: 'Change Owner' }).click();
  await newOwnerField(page).click();
  await page.getByRole('option', { name: `Sam Saver (${sam})` }).click();
  await makeOwner(app.databaseUrl, groupId, mel);

  await page.getByRole('button', { name: 'Make Owner' }).click();

  const dialog = page.getByRole('dialog', { name: 'Change the Owner' });
  await expect(dialog.getByRole('alert')).toHaveText(notOwner);
  await expect(newOwnerField(page)).toContainText('Sam Saver');
  await expect(dialog.getByRole('button', { name: 'Make Owner' })).toBeDisabled();
  // What is behind the dialog was reloaded.
  await expect(page.locator('li', { hasText: mel })).toContainText('Owner');

  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(settings(page)).toHaveCount(0);
  await expect(row(page, sam).getByText('Owner', { exact: true })).toHaveCount(0);
});

test('losing the Owner role while renaming keeps what was typed', async ({ page, app }) => {
  const { groupId, mel } = await ownersPage(page, app, 'rename');
  await nameField(page).fill('Mine');
  await makeOwner(app.databaseUrl, groupId, mel);

  await settings(page).getByRole('button', { name: 'Save' }).click();

  await expect(settings(page).getByRole('alert')).toHaveText(notOwner);
  await expect(row(page, mel).getByText('Owner', { exact: true })).toBeVisible();
  await expect(nameField(page)).toHaveValue('Mine');
  await expect(settings(page).getByRole('button', { name: 'Save' })).toBeDisabled();
  await expect(settings(page).getByRole('button', { name: 'Change Owner' })).toHaveCount(0);
});

test('a lost answer keeps the name, and trying again saves it', async ({ page, app }) => {
  await ownersPage(page, app, 'dropped');
  await page.route('**/_serverFn/**', (route) =>
    route.request().method() === 'POST' ? route.abort() : route.continue(),
  );
  await nameField(page).fill('Attic');
  await settings(page).getByRole('button', { name: 'Save' }).click();
  await expect(settings(page).getByRole('alert')).toHaveText(
    "We couldn't confirm that this was saved. Try again.",
  );
  await expect(nameField(page)).toHaveValue('Attic');

  await page.unroute('**/_serverFn/**');
  await settings(page).getByRole('button', { name: 'Save' }).click();

  await expect(page.getByRole('button', { name: 'Switch group' })).toHaveText('Attic');
  await expect(settings(page).getByRole('alert')).toHaveCount(0);
});

function deleteDialog(page: Page): Locator {
  return page.getByRole('dialog', { name: 'Delete Flat?' });
}

/** Opens the delete dialog from Group settings and types the name. */
async function confirmDelete(page: Page): Promise<Locator> {
  await settings(page).getByRole('button', { name: 'Delete', exact: true }).click();
  await deleteDialog(page).getByRole('textbox', { name: 'Type Flat to confirm' }).fill('Flat');
  return deleteDialog(page).getByRole('button', { name: 'Delete Group' });
}

test('the Owner deletes the Group by typing its name, and it is gone for everyone', async ({
  page,
  browser,
  app,
}) => {
  const { groupId } = await ownersPage(page, app, 'delete');
  const theirs = await browser.newContext({ baseURL: app.url });
  const member = await theirs.newPage();
  await signUpAndConfirm(member, app.outbox, 'stays@example.com');
  await addMember(app.databaseUrl, groupId, { name: 'Ada', email: 'stays@example.com' });
  await member.goto(`/members/${groupId}`);
  await expect(row(member, 'stays@example.com')).toBeVisible();
  await expect(member.getByRole('button', { name: 'Delete', exact: true })).toHaveCount(0);
  await page.goto('/groups');
  await createGroup(page, 'Cabin');
  await page.goto(`/members/${groupId}`);

  await settings(page).getByRole('button', { name: 'Delete', exact: true }).click();
  const dialog = deleteDialog(page);
  await expect(dialog).toContainText("This can't be undone.");
  await expect(dialog).toContainText('Print the Monthly Reports first if you want to keep them.');
  const confirm = dialog.getByRole('button', { name: 'Delete Group' });
  const typed = dialog.getByRole('textbox', { name: 'Type Flat to confirm' });
  await expect(confirm).toBeDisabled();
  for (const wrong of ['Fla', 'flat', 'Flat 2']) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- one after another
    await typed.fill(wrong);
    // oxlint-disable-next-line eslint/no-await-in-loop -- about what was just typed
    await expect(confirm).toBeDisabled();
  }
  await typed.fill('Flat');
  await confirm.click();

  await expect(page).toHaveURL('/groups');
  await expect(heading(page, 'My Groups')).toBeVisible();
  const cards = page.getByRole('main').getByRole('listitem');
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText('Cabin');

  await member.reload();
  await expect(member.getByText(noAccess)).toBeVisible();
  await member.goto(`/dashboard/${groupId}`);
  await expect(member.getByText(noAccess)).toBeVisible();
  await theirs.close();
});

test('losing the Owner role while deleting says why, and deletes nothing', async ({
  page,
  app,
}) => {
  const { groupId, mel } = await ownersPage(page, app, 'keep');
  const confirm = await confirmDelete(page);
  await makeOwner(app.databaseUrl, groupId, mel);

  await confirm.click();

  const dialog = deleteDialog(page);
  await expect(dialog.getByRole('alert')).toHaveText(
    "You are no longer the Owner of this Group, so it wasn't deleted.",
  );
  await expect(confirm).toBeDisabled();
  // What is behind the dialog was reloaded.
  await expect(page.locator('li', { hasText: mel })).toContainText('Owner');

  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(settings(page)).toHaveCount(0);
  await expect(row(page, mel)).toBeVisible();
});

test('a lost answer to a delete leads to "no access" on the next try', async ({ page, app }) => {
  await ownersPage(page, app, 'gone');
  const confirm = await confirmDelete(page);
  // The server gets the request, and the browser never hears back.
  await page.route('**/_serverFn/**', async (route) => {
    if (route.request().method() !== 'POST') {
      await route.continue();
      return;
    }
    await route.fetch();
    await route.abort();
  });
  await confirm.click();
  await expect(deleteDialog(page).getByRole('alert')).toHaveText(
    "We couldn't confirm that the Group was deleted. Try again.",
  );

  await page.unroute('**/_serverFn/**');
  await confirm.click();

  await expect(page.getByText(noAccess)).toBeVisible();
  await page.getByRole('button', { name: 'Go to Groups' }).click();
  await expect(page.getByText('You are not part of any groups yet.')).toBeVisible();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('the Owner sees one section at a time, a Member only the list', async ({ page, app }) => {
    const { groupId, mel, sam } = await ownersPage(page, app, 'phone');
    const tabs = page.getByRole('tablist');
    await expect(tabs.getByRole('tab')).toHaveText(['Members', 'Invitations', 'Settings']);
    await expect(row(page, mel)).toBeVisible();
    await expect(settings(page)).toBeHidden();

    await tabs.getByRole('tab', { name: 'Settings' }).click();
    await expect(nameField(page)).toBeVisible();
    await expect(row(page, mel)).toBeHidden();

    await page.goto('/groups');
    await page.getByRole('main').getByRole('link').filter({ hasText: 'Flat' }).click();
    await page.getByRole('button', { name: 'More' }).click();
    const sheet = page.getByRole('dialog', { name: 'More' });
    await sheet.getByRole('link', { name: 'Members' }).click();
    await expect(sheet).toBeHidden();
    await expect(page).toHaveURL(`/members/${groupId}`);

    await makeOwner(app.databaseUrl, groupId, sam);
    await page.reload();
    await expect(row(page, mel)).toBeVisible();
    await expect(tabs).toHaveCount(0);
    await expect(settings(page)).toHaveCount(0);
  });
});
