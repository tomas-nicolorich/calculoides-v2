import { randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { Client } from 'pg';
import { test } from './app.ts';
import { heading, signUpAndConfirm } from './journey.ts';

const notOwner = "You are no longer the Owner of this Group, so this wasn't saved.";

async function inDatabase(url: string, run: (client: Client) => Promise<void>): Promise<void> {
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    await run(client);
  } finally {
    await client.end();
  }
}

/** Puts a User into the Group, signing them up first if needed. No screen accepts an Invitation yet. */
async function addMember(
  url: string,
  groupId: string,
  { name, email }: { name: string; email: string },
): Promise<void> {
  await inDatabase(url, async (client) => {
    await client.query(
      'insert into users (id, name, email) values ($1, $2, $3) on conflict (email) do nothing',
      [randomUUID(), name, email],
    );
    await client.query(
      `insert into members (group_id, user_id) select $1, id from users where email = $2`,
      [groupId, email],
    );
  });
}

/** Moves the Owner role behind the back of whatever is on screen. */
async function makeOwner(url: string, groupId: string, email: string): Promise<void> {
  await inDatabase(url, async (client) => {
    await client.query('update members set is_owner = false where group_id = $1', [groupId]);
    await client.query(
      `update members set is_owner = true
       where group_id = $1 and user_id = (select id from users where email = $2)`,
      [groupId, email],
    );
  });
}

/** Creates a Group from My Groups. Returns its ID. */
async function createGroup(page: Page, name: string): Promise<string> {
  await page.getByRole('button', { name: 'New Group' }).click();
  await page.getByLabel('Group Name').fill(name);
  await page.getByRole('button', { name: 'Create Group' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  const card = page
    .getByRole('main')
    .getByRole('link')
    .filter({ has: heading(page, name) });
  const address = await card.getAttribute('href');
  return address?.split('/').at(-1) ?? '';
}

function row(page: Page, email: string): Locator {
  return page.getByRole('list', { name: 'Members' }).getByRole('listitem').filter({
    hasText: email,
  });
}

function settings(page: Page): Locator {
  return page.getByRole('region', { name: 'Group settings' });
}

function nameField(page: Page): Locator {
  return settings(page).getByRole('textbox', { name: 'Name' });
}

function newOwnerField(page: Page): Locator {
  return page.getByRole('dialog', { name: 'Change the Owner' }).getByRole('combobox', {
    name: 'New Owner',
  });
}

/** Signs up, creates a Group with Mel and Sam in it, and opens its Members page. */
async function ownersPage(page: Page, app: { outbox: string; databaseUrl: string }, tag: string) {
  const owner = `owner-${tag}@example.com`;
  const mel = `mel-${tag}@example.com`;
  const sam = `sam-${tag}@example.com`;
  await signUpAndConfirm(page, app.outbox, owner);
  const groupId = await createGroup(page, 'Flat');
  await addMember(app.databaseUrl, groupId, { name: 'Mel Member', email: mel });
  await addMember(app.databaseUrl, groupId, { name: 'Sam Saver', email: sam });
  await page.goto(`/members/${groupId}`);
  await expect(row(page, sam)).toBeVisible();
  return { groupId, owner, mel, sam };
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
  // Avatar, name and email only: no income and no join date.
  await expect(row(page, mel)).toHaveText(`MMMel Member${mel}`);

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
