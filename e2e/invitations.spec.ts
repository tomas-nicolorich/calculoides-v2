import { rm, writeFile } from 'node:fs/promises';
import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { Client } from 'pg';
import { emailsTo, invitationLinkSentTo } from '../test/outbox.ts';
import { test } from './app.ts';
import { anotherDevice, heading, password, signUpAndConfirm } from './journey.ts';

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
  return section(page).getByRole('button', { name: 'Send Invitation' });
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

/** Keeps every save from reaching the server until the returned function is called. */
async function holdSaves(page: Page): Promise<() => void> {
  const held = Promise.withResolvers<void>();
  await page.route('**/_serverFn/**', async (route) => {
    if (route.request().method() === 'POST') {
      await held.promise;
    }
    await route.continue();
  });
  return held.resolve;
}

test('My Groups says so when the Invitations cannot be loaded', async ({ page, app }) => {
  await signUpAndConfirm(page, app.outbox, 'unloaded@example.com');
  await inDatabase(app.databaseUrl, 'alter table invitations rename to invitations_away', []);
  await page.reload();
  await expect(page.getByRole('alert')).toContainText("Couldn't load your Invitations.");

  await inDatabase(app.databaseUrl, 'alter table invitations_away rename to invitations', []);
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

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
  // The list shows it, so no message says it.
  await expect(row(page, 'jo@example.com')).toHaveCount(0);
  await expect(message(page)).toHaveCount(0);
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
  await expect(row(page, 'no-thanks@example.com')).toHaveCount(0);
  await expect(message(page)).toHaveCount(0);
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

/** The Owner of a Group named "Flat" invites `email`. Returns the emailed link. */
async function invitationFor(owner: Page, outbox: string, email: string): Promise<string> {
  await invite(owner, email);
  await expect(row(owner, email)).toContainText('Invited');
  return invitationLinkSentTo(outbox, email);
}

const deadLink = 'This link no longer works';

test('a User with an account logs in from the link and joins', async ({ page, browser, app }) => {
  const groupId = await ownersPage(page, app.outbox, 'host-login@example.com');
  const guest = await anotherDevice(browser, app.url);
  await signUpAndConfirm(guest, app.outbox, 'guest-login@example.com');
  await guest.context().clearCookies();
  const link = await invitationFor(page, app.outbox, 'guest-login@example.com');

  await guest.goto(link);
  await expect(guest.getByText('Ada invited guest-login@example.com')).toBeVisible();
  // Signing up with a taken email says what any signup says.
  await guest.getByRole('link', { name: 'Create account' }).click();
  await guest.getByLabel('Name').fill('Grace');
  await guest.getByLabel('Password', { exact: true }).fill('another password');
  await guest.getByLabel('Confirm Password', { exact: true }).fill('another password');
  await guest.getByRole('button', { name: 'Sign Up' }).click();
  await expect(heading(guest, 'Check your email')).toBeVisible();
  await guest.getByRole('link', { name: 'Back to Sign In' }).click();

  await expect(guest.getByLabel('Email')).toHaveValue('guest-login@example.com');
  await guest.getByLabel('Password', { exact: true }).fill(password);
  await guest.getByRole('button', { name: 'Sign In' }).click();
  await guest.getByLabel('Your monthly income').fill('0');
  await guest.getByRole('button', { name: 'Join Flat' }).click();
  await expect(guest).toHaveURL(`/dashboard/${groupId}`);

  // A Member who reopens the link goes to the Group, and nobody else does.
  await guest.goto(link);
  await expect(guest).toHaveURL(`/dashboard/${groupId}`);
  await guest.context().clearCookies();
  await guest.goto(link);
  await expect(heading(guest, deadLink)).toBeVisible();
  await expect(guest.locator('body')).not.toContainText('Flat');
  await expect(guest.getByText('Ask the Owner of the Group for a new Invitation.')).toBeVisible();
  await guest.context().close();
});

test('someone logged in with another email can only sign out and continue', async ({
  page,
  context,
  app,
}) => {
  await ownersPage(page, app.outbox, 'host-other@example.com');
  const link = await invitationFor(page, app.outbox, 'guest-other@example.com');
  const otherTab = await context.newPage();
  await otherTab.goto('/groups');
  await expect(heading(otherTab, 'My Groups')).toBeVisible();

  // The Owner opens it, logged in with their own email.
  await page.goto(link);
  await expect(heading(page, 'This Invitation is for another email')).toBeVisible();
  await expect(page.getByText('guest-other@example.com')).toBeVisible();
  await expect(page.getByText('host-other@example.com')).toBeVisible();
  await expect(page.getByLabel('Your monthly income')).toHaveCount(0);

  await page.getByRole('button', { name: 'Sign Out and continue' }).click();

  await expect(page.getByRole('link', { name: 'Create account' })).toBeVisible();
  await expect(page).toHaveURL(link);
  // As after any sign-out, another tab doesn't go on showing the User's screens.
  await expect(otherTab).toHaveURL('/login');
});

test('a User answers from the card on My Groups', async ({ page, browser, app }) => {
  await ownersPage(page, app.outbox, 'host-groups@example.com');
  const guest = await anotherDevice(browser, app.url);
  await signUpAndConfirm(guest, app.outbox, 'guest-groups@example.com');
  const link = await invitationFor(page, app.outbox, 'guest-groups@example.com');
  const invitation = guest.getByRole('article', { name: 'Flat' });

  await guest.reload();
  await expect(invitation).toContainText('Ada invited you to join');
  await invitation.getByRole('button', { name: 'Accept' }).click();
  await expect(heading(guest, 'Join Flat')).toBeVisible();
  // Opening the card answered nothing.
  await guest.goto('/groups');
  await expect(invitation).toBeVisible();
  const release = await holdSaves(guest);
  await invitation.getByRole('button', { name: 'Decline' }).click();
  await expect(invitation.getByRole('button', { name: 'Saving…' })).toBeDisabled();
  release();
  await expect(invitation).toHaveCount(0);

  await page.reload();
  await expect(row(page, 'guest-groups@example.com')).toContainText('Declined');
  await guest.goto(link);
  await expect(heading(guest, deadLink)).toBeVisible();
  await guest.context().close();
});

test('declining on the joining card, and a card whose Invitation was cancelled', async ({
  page,
  browser,
  app,
}) => {
  await ownersPage(page, app.outbox, 'host-cancel@example.com');
  const guest = await anotherDevice(browser, app.url);
  await signUpAndConfirm(guest, app.outbox, 'guest-cancel@example.com');
  await guest.goto(await invitationFor(page, app.outbox, 'guest-cancel@example.com'));
  const release = await holdSaves(guest);
  await guest.getByRole('button', { name: 'Decline' }).click();
  await expect(guest.getByRole('button', { name: 'Saving…' })).toBeDisabled();
  release();
  await expect(guest).toHaveURL('/groups');
  await page.reload();
  await expect(row(page, 'guest-cancel@example.com')).toContainText('Declined');

  await invite(page, 'guest-cancel@example.com');
  await guest.goto(await invitationFor(page, app.outbox, 'guest-cancel@example.com'));
  // The page clears an income typed before its JavaScript starts.
  await expect(guest.getByRole('button', { name: 'Join Flat' })).toBeEnabled();
  await guest.getByLabel('Your monthly income').fill('100');
  await buttons(page, 'guest-cancel@example.com').getByText('Cancel').click();
  await expect(row(page, 'guest-cancel@example.com')).toHaveCount(0);
  await guest.getByRole('button', { name: 'Join Flat' }).click();

  await expect(heading(guest, deadLink)).toBeVisible();
  await guest.context().close();
});

test('signing out in another tab takes the joining card away', async ({ page, browser, app }) => {
  await ownersPage(page, app.outbox, 'host-tabs@example.com');
  const guest = await anotherDevice(browser, app.url);
  await signUpAndConfirm(guest, app.outbox, 'guest-tabs@example.com');
  await guest.goto(await invitationFor(page, app.outbox, 'guest-tabs@example.com'));
  await expect(heading(guest, 'Join Flat')).toBeVisible();

  const otherTab = await guest.context().newPage();
  await otherTab.goto('/groups');
  await otherTab.getByRole('button', { name: 'Sign Out' }).click();

  await expect(guest).toHaveURL('/login');
  await guest.context().close();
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
