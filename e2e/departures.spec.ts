// Leaving a Group and removing a Member from it, in the browser.
import { randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import type { Browser, Locator, Page } from '@playwright/test';
import { monthName, yearOf } from '../src/calendar/months.ts';
import { test } from './app.ts';
import type { RunningApp } from './server.ts';
import { anotherDevice, signUpAndConfirm } from './journey.ts';
import {
  addMember,
  createGroup,
  inDatabase,
  makeOwner,
  noAccess,
  ownersPage,
  row,
  settings,
} from './members-page.ts';

/** Adds Rent to the Group's only month, and returns that month. */
function addRent(url: string, groupId: string, amountCents: number): Promise<string> {
  return inDatabase(url, async (client) => {
    const categoryId = randomUUID();
    await client.query('insert into categories (id, group_id) values ($1, $2)', [
      categoryId,
      groupId,
    ]);
    const { rows } = await client.query<{ month: string }>(
      `insert into period_categories
         (group_id, month, category_id, name, amount_cents, applies_to_everyone)
       select group_id, month, $2, 'Rent', $3, true from periods where group_id = $1
       returning month::text`,
      [groupId, categoryId, amountCents],
    );
    return rows[0]?.month ?? '';
  });
}

/** The emails of the Group's current Owners. */
function ownersOf(url: string, groupId: string): Promise<string[]> {
  return inDatabase(url, async (client) => {
    const { rows } = await client.query<{ email: string }>(
      `select email from members join users on users.id = user_id
       where group_id = $1 and is_owner`,
      [groupId],
    );
    return rows.map((owner) => owner.email);
  });
}

/** Takes a Member out behind the back of whatever is on screen. */
async function takeOut(url: string, email: string): Promise<void> {
  await inDatabase(url, async (client) => {
    await client.query(
      'update members set left_at = now() where user_id = (select id from users where email = $1)',
      [email],
    );
  });
}

/** Another browser, logged in as a Member of the Group, on its Members page. */
async function membersDevice(
  browser: Browser,
  app: RunningApp,
  groupId: string,
  email: string,
): Promise<Page> {
  const page = await anotherDevice(browser, app.url);
  await signUpAndConfirm(page, app.outbox, email);
  await addMember(app.databaseUrl, groupId, { name: 'Ada', email, incomeCents: 100_000 });
  await page.goto(`/members/${groupId}`);
  await expect(row(page, email)).toBeVisible();
  return page;
}

function leaveDialog(page: Page): Locator {
  return page.getByRole('dialog', { name: 'Leave Flat?' });
}

async function openLeave(page: Page): Promise<Locator> {
  await page.getByRole('button', { name: 'Leave', exact: true }).click();
  return leaveDialog(page);
}

function nextOwner(dialog: Locator): Locator {
  return dialog.getByRole('combobox', { name: 'Who becomes the Owner?' });
}

test('a Member leaves after seeing their balance, and loses the Group', async ({
  page,
  browser,
  app,
}) => {
  const { groupId } = await ownersPage(page, app, 'leave');
  const member = await membersDevice(browser, app, groupId, 'leaver@example.com');
  const month = await addRent(app.databaseUrl, groupId, 30_000);
  await expect(member.getByRole('button', { name: 'Remove' })).toHaveCount(0);

  const dialog = await openLeave(member);

  await expect(dialog).toContainText(`you still count until the end of ${monthName(month)}.`);
  const balances = dialog.getByRole('list', { name: 'Your balance in open months' });
  // Two Members earn €1,000 and two nothing, so this one's half of Rent is €150.
  await expect(balances.getByRole('listitem')).toHaveText(
    `${monthName(month)} ${yearOf(month)}€150.00under quota`,
  );
  await expect(nextOwner(dialog)).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Leave Group' }).click();

  await expect(member).toHaveURL('/groups');
  await expect(member.getByText('You are not part of any groups yet.')).toBeVisible();
  await member.goto(`/dashboard/${groupId}`);
  await expect(member.getByText(noAccess)).toBeVisible();
  await member.context().close();
});

test('the Owner removes a Member after seeing their balance', async ({ page, browser, app }) => {
  const { groupId } = await ownersPage(page, app, 'remove');
  const member = await membersDevice(browser, app, groupId, 'removed@example.com');
  await addRent(app.databaseUrl, groupId, 30_000);
  await page.reload();

  await row(page, 'removed@example.com').getByRole('button', { name: 'Remove' }).click();
  const dialog = page.getByRole('dialog', { name: 'Remove Ada?' });
  await expect(dialog.getByRole('list', { name: 'Their balance in open months' })).toContainText(
    '€150.00under quota',
  );
  await dialog.getByRole('button', { name: 'Remove' }).click();

  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(row(page, 'removed@example.com')).toHaveCount(0);
  await member.reload();
  await expect(member.getByText(noAccess)).toBeVisible();
  await member.goto('/groups');
  await expect(member.getByText('You are not part of any groups yet.')).toBeVisible();
  await member.context().close();
});

test('an Owner who leaves hands the Group to the one they choose', async ({ page, app }) => {
  const { groupId, sam } = await ownersPage(page, app, 'succeed');
  await page.goto('/groups');
  await page.goto(`/members/${groupId}`);

  const dialog = await openLeave(page);

  // Mel joined first, so has the longest Tenure.
  await expect(nextOwner(dialog)).toContainText('Mel Member');
  await nextOwner(dialog).click();
  await page.getByRole('option', { name: `Sam Saver (${sam})` }).click();
  await dialog.getByRole('button', { name: 'Leave Group' }).click();

  await expect(page).toHaveURL('/groups');
  await expect(page.getByText('You are not part of any groups yet.')).toBeVisible();
  await expect(ownersOf(app.databaseUrl, groupId)).resolves.toStrictEqual([sam]);
});

test('the last Member is offered to delete the Group instead', async ({ page, app }) => {
  await signUpAndConfirm(page, app.outbox, 'alone@example.com');
  const groupId = await createGroup(page, 'Flat');
  await page.goto(`/members/${groupId}`);

  await page.getByRole('button', { name: 'Leave', exact: true }).click();

  const dialog = page.getByRole('dialog', { name: 'Delete Flat?' });
  await expect(dialog).toContainText(
    "You are the last Member, so you can't leave. You can delete the Group instead.",
  );
  await expect(leaveDialog(page)).toHaveCount(0);
  await dialog.getByRole('textbox', { name: 'Type Flat to confirm' }).fill('Flat');
  await dialog.getByRole('button', { name: 'Delete Group' }).click();
  await expect(page).toHaveURL('/groups');
  await expect(page.getByText('You are not part of any groups yet.')).toBeVisible();
});

test('the next Owner leaving first is said, and so is being the last', async ({ page, app }) => {
  const { mel, sam } = await ownersPage(page, app, 'vanish');
  const dialog = await openLeave(page);
  const leave = dialog.getByRole('button', { name: 'Leave Group' });
  await expect(nextOwner(dialog)).toContainText('Mel Member');
  await expect(leave).toBeEnabled();
  await takeOut(app.databaseUrl, mel);

  await leave.click();

  await expect(dialog.getByRole('alert')).toHaveText(
    'That person is no longer a Member of this Group. Choose someone else.',
  );
  await expect(nextOwner(dialog)).toContainText('Sam Saver');
  await takeOut(app.databaseUrl, sam);
  await leave.click();
  await expect(page.getByRole('dialog', { name: 'Delete Flat?' })).toContainText(
    "You are the last Member, so you can't leave.",
  );
  await expect(leaveDialog(page)).toBeHidden();
});

test('becoming the Owner while leaving asks to choose the next one', async ({
  page,
  browser,
  app,
}) => {
  const { groupId, owner } = await ownersPage(page, app, 'promoted');
  const member = await membersDevice(browser, app, groupId, 'heir@example.com');
  const dialog = await openLeave(member);
  const leave = dialog.getByRole('button', { name: 'Leave Group' });
  await expect(leave).toBeEnabled();
  await makeOwner(app.databaseUrl, groupId, 'heir@example.com');

  await leave.click();

  await expect(dialog.getByRole('alert')).toHaveText(
    'You are now the Owner of this Group. Choose who takes over.',
  );
  // The old Owner joined first.
  await expect(nextOwner(dialog)).toContainText(owner);
  await leave.click();
  await expect(member).toHaveURL('/groups');
  await expect(ownersOf(app.databaseUrl, groupId)).resolves.toStrictEqual([owner]);
  await member.context().close();
});

test('a lost answer to leaving leads to My Groups on the next try', async ({ page, app }) => {
  await ownersPage(page, app, 'lost');
  const dialog = await openLeave(page);
  const leave = dialog.getByRole('button', { name: 'Leave Group' });
  await expect(leave).toBeEnabled();
  // The server gets the request, and the browser never hears back.
  await page.route('**/_serverFn/**', async (route) => {
    if (route.request().method() !== 'POST') {
      await route.continue();
      return;
    }
    await route.fetch();
    await route.abort();
  });
  await leave.click();
  await expect(dialog.getByRole('alert')).toHaveText(
    "We couldn't confirm that you left the Group. Try again.",
  );

  await page.unroute('**/_serverFn/**');
  await leave.click();

  await expect(page).toHaveURL('/groups');
  await expect(page.getByText('You are not part of any groups yet.')).toBeVisible();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('leaving opens a sheet with the balances and the next Owner', async ({ page, app }) => {
    await ownersPage(page, app, 'sheet');
    await expect(settings(page)).toBeHidden();

    const dialog = await openLeave(page);

    await expect(dialog.getByRole('list', { name: 'Your balance in open months' })).toContainText(
      'even',
    );
    await expect(nextOwner(dialog)).toBeInViewport();
    await expect(dialog.getByRole('button', { name: 'Leave Group' })).toBeInViewport();
  });
});
