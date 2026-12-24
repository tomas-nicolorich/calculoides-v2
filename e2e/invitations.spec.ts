import { rm, writeFile } from 'node:fs/promises';
import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { Client } from 'pg';
import { emailsTo, invitationLinkSentTo } from '../test/outbox.ts';
import { test } from './app.ts';
import { heading, signUpAndConfirm } from './journey.ts';

async function inDatabase(url: string, sql: string, values: string[]): Promise<void> {
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    await client.query(sql, values);
  } finally {
    await client.end();
  }
}

/** Signs up, creates a Group and opens its Members page. Returns the Group's ID. */
async function ownersPage(page: Page, outbox: string, email: string): Promise<string> {
  await signUpAndConfirm(page, outbox, email);
  await page.getByRole('button', { name: 'New Group' }).click();
  await page.getByLabel('Group Name').fill('Flat');
  await page.getByRole('button', { name: 'Create Group' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  const card = page
    .getByRole('main')
    .getByRole('link')
    .filter({ has: heading(page, 'Flat') });
  const groupId = (await card.getAttribute('href'))?.split('/').at(-1) ?? '';
  await page.goto(`/members/${groupId}`);
  await expect(section(page)).toBeVisible();
  return groupId;
}

function section(page: Page): Locator {
  return page.getByRole('region', { name: 'Invitations' });
}

function row(page: Page, email: string): Locator {
  return section(page).getByRole('listitem').filter({ hasText: email });
}

function emailField(page: Page): Locator {
  return section(page).getByRole('textbox', { name: 'Email address' });
}

function send(page: Page): Locator {
  return section(page).getByRole('button', { name: 'Send invitation' });
}

async function invite(page: Page, email: string): Promise<void> {
  await emailField(page).fill(email);
  await send(page).click();
}

function message(page: Page): Locator {
  return section(page).getByRole('alert');
}

function buttons(page: Page, email: string): Locator {
  return row(page, email).getByRole('button');
}

test('the Owner invites by email, resends and cancels', async ({ page, app }) => {
  await ownersPage(page, app.outbox, 'inviter-invites@example.com');
  await expect(section(page)).toContainText('No Invitations to show.');

  await invite(page, 'Jo@Example.com');

  await expect(message(page)).toHaveText('Invitation sent to jo@example.com.');
  await expect(emailField(page)).toHaveValue('');
  await expect(row(page, 'jo@example.com')).toContainText('Invited');
  await expect(row(page, 'jo@example.com')).toContainText(/Expires on \d{1,2} [A-Z][a-z]+/u);
  await expect(buttons(page, 'jo@example.com')).toHaveText(['Resend', 'Cancel']);
  await expect(invitationLinkSentTo(app.outbox, 'jo@example.com')).resolves.toMatch(
    new RegExp(`^${app.url}/invitations/`, 'u'),
  );

  await invite(page, 'jo@example.com');
  await expect(message(page)).toContainText('jo@example.com already has an unanswered Invitation.');
  await message(page).getByRole('button', { name: 'Resend it' }).click();
  await expect(message(page)).toHaveText(
    'New link sent to jo@example.com. The old one no longer works.',
  );
  await expect(emailsTo(app.outbox, 'jo@example.com')).resolves.toHaveLength(2);

  await invite(page, 'inviter-invites@example.com');
  await expect(message(page)).toHaveText('Ada is already a Member of Flat.');
  await expect(emailField(page)).toHaveValue('inviter-invites@example.com');

  await buttons(page, 'jo@example.com').getByText('Resend').click();
  await expect(message(page)).toContainText('New link sent to jo@example.com.');
  await buttons(page, 'jo@example.com').getByText('Cancel').click();
  await expect(message(page)).toHaveText(
    'Invitation to jo@example.com cancelled. Its link no longer works.',
  );
  await expect(row(page, 'jo@example.com')).toHaveCount(0);
});

test('each state of an Invitation offers what can be done with it', async ({ page, app }) => {
  const groupId = await ownersPage(page, app.outbox, 'inviter-states@example.com');
  await invite(page, 'late@example.com');
  await expect(row(page, 'late@example.com')).toBeVisible();
  await invite(page, 'no-thanks@example.com');
  await expect(row(page, 'no-thanks@example.com')).toBeVisible();

  await inDatabase(
    app.databaseUrl,
    `update invitations set expires_at = now() - interval '1 day'
     where group_id = $1 and email = 'late@example.com'`,
    [groupId],
  );
  await inDatabase(
    app.databaseUrl,
    `update invitations set status = 'declined'
     where group_id = $1 and email = 'no-thanks@example.com'`,
    [groupId],
  );
  // A file where the folder belongs makes the local sender fail.
  await rm(app.outbox, { recursive: true, force: true });
  await writeFile(app.outbox, '');
  await page.reload();

  await invite(page, 'unlucky@example.com');
  await expect(message(page)).toHaveText(
    'The Invitation is saved, but the email to unlucky@example.com failed. Resend it from the list.',
  );
  await rm(app.outbox);

  await expect(row(page, 'unlucky@example.com')).toContainText('Not sent');
  await expect(buttons(page, 'unlucky@example.com')).toHaveText(['Resend', 'Cancel']);
  await expect(row(page, 'late@example.com')).toContainText('Expired');
  await expect(buttons(page, 'late@example.com')).toHaveText(['Resend', 'Remove']);
  await expect(row(page, 'no-thanks@example.com')).toContainText('Declined');
  await expect(buttons(page, 'no-thanks@example.com')).toHaveText(['Remove']);

  await buttons(page, 'unlucky@example.com').getByText('Resend').click();
  await expect(row(page, 'unlucky@example.com')).toContainText('Invited');
  await buttons(page, 'no-thanks@example.com').getByText('Remove').click();
  await expect(message(page)).toHaveText('no-thanks@example.com removed from the list.');
  await expect(row(page, 'no-thanks@example.com')).toHaveCount(0);
});

const notOwner = "You are no longer the Owner of this Group, so this wasn't saved.";

/** Takes the Owner role away behind the back of the screen. */
function demote(url: string, groupId: string): Promise<void> {
  return inDatabase(url, 'update members set is_owner = false where group_id = $1', [groupId]);
}

test('losing the Owner role while inviting keeps the email and says why', async ({ page, app }) => {
  const groupId = await ownersPage(page, app.outbox, 'inviter-lost@example.com');
  await emailField(page).fill('kept@example.com');
  await demote(app.databaseUrl, groupId);

  await send(page).click();

  await expect(message(page)).toHaveText(notOwner);
  await expect(emailField(page)).toHaveValue('kept@example.com');
  await expect(send(page)).toBeDisabled();
});

test('losing the Owner role before resending says why', async ({ page, app }) => {
  const groupId = await ownersPage(page, app.outbox, 'inviter-resend@example.com');
  await invite(page, 'waiting@example.com');
  await expect(row(page, 'waiting@example.com')).toBeVisible();
  await demote(app.databaseUrl, groupId);

  await buttons(page, 'waiting@example.com').getByText('Resend').click();

  await expect(message(page)).toHaveText(notOwner);
  await expect(row(page, 'waiting@example.com')).toHaveCount(0);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('the Owner has a tab for Invitations', async ({ page, app }) => {
    await signUpAndConfirm(page, app.outbox, 'inviter-phone@example.com');
    await page.getByRole('button', { name: 'New Group' }).click();
    await page.getByLabel('Group Name').fill('Flat');
    await page.getByRole('button', { name: 'Create Group' }).click();
    await page.getByRole('main').getByRole('link').filter({ hasText: 'Flat' }).click();
    await page.getByRole('button', { name: 'More' }).click();
    await page.getByRole('dialog', { name: 'More' }).getByRole('link', { name: 'Members' }).click();
    await expect(section(page)).toBeHidden();

    await page.getByRole('tablist').getByRole('tab', { name: 'Invitations' }).click();
    await invite(page, 'phone-guest@example.com');

    await expect(row(page, 'phone-guest@example.com')).toContainText('Invited');
    await expect(message(page)).toHaveText('Invitation sent to phone-guest@example.com.');
  });
});
