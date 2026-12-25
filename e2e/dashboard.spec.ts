// The dashboard's months and incomes, and the loading and saving rules that
// every screen shares with it.
import { randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import type { Locator, Page, Route } from '@playwright/test';
import { test } from './app.ts';
import { signUpAndConfirm } from './journey.ts';
import { addMember, createGroup, inDatabase, makeOwner } from './members-page.ts';

const serverFunctions = '**/_serverFn/**';
const stale = "Couldn't refresh. These figures may be out of date.";

function section(page: Page, name: 'Income Overview' | 'Remaining Balance'): Locator {
  return page.getByRole('region', { name });
}

function income(page: Page, name: string): Locator {
  return page
    .getByRole('textbox', { name: `Income for ${name}` })
    .or(page.getByRole('spinbutton', { name: `Income for ${name}` }));
}

function monthBefore(url: string, groupId: string): Promise<string> {
  return inDatabase(url, async (client) => {
    // A copy of the Group's oldest month, one month earlier.
    const { rows } = await client.query<{ month: string }>(
      `insert into periods (group_id, month)
       select group_id, (min(month) - interval '1 month')::date from periods
       where group_id = $1 group by group_id returning to_char(month, 'YYYY-MM') as month`,
      [groupId],
    );
    await client.query(
      `insert into period_members (group_id, month, member_id, income_cents)
       select group_id, (month - interval '1 month')::date, member_id, income_cents
       from period_members where group_id = $1
       and month = (select min(month) from period_members where group_id = $1)`,
      [groupId],
    );
    return rows[0]?.month ?? '';
  });
}

async function addCategory(url: string, groupId: string, amountCents: number): Promise<void> {
  await inDatabase(url, async (client) => {
    const id = randomUUID();
    await client.query('insert into categories (id, group_id) values ($1, $2)', [id, groupId]);
    await client.query(
      `insert into period_categories
         (group_id, month, category_id, name, amount_cents, applies_to_everyone)
       select group_id, month, $2, 'Rent', $3, true from periods where group_id = $1`,
      [groupId, id, amountCents],
    );
  });
}

/** Ada's Group, in which Mel earns €1,000 and Ada nothing yet, with Rent at €600. */
async function dashboard(page: Page, app: { outbox: string; databaseUrl: string }) {
  const tag = randomUUID().slice(0, 8);
  const ada = `ada-${tag}@example.com`;
  const mel = `mel-${tag}@example.com`;
  await signUpAndConfirm(page, app.outbox, ada);
  const groupId = await createGroup(page, 'Flat');
  await addMember(app.databaseUrl, groupId, {
    name: 'Mel Member',
    email: mel,
    incomeCents: 100_000,
  });
  await addCategory(app.databaseUrl, groupId, 60_000);
  await page.goto(`/dashboard/${groupId}`);
  await expect(section(page, 'Income Overview')).toContainText('€1,000.00');
  return { groupId, ada, mel };
}

/**
 * Lets every request to the server go through, except those whose answer holds
 * `word`. Returns how many of those it has failed.
 */
async function failAnswersWith(page: Page, word: string): Promise<() => number> {
  let failed = 0;
  await page.route(serverFunctions, async (route: Route) => {
    const response = await route.fetch();
    if ((await response.text()).includes(word)) {
      failed += 1;
      await route.abort();
      return;
    }
    await route.fulfill({ response });
  });
  return () => failed;
}

/** Holds back every month's figures until the returned function is called. */
async function holdFigures(page: Page): Promise<() => void> {
  const release = Promise.withResolvers<void>();
  // The check of who is logged in, which every change of address makes, goes through.
  await page.route(serverFunctions, async (route) => {
    const response = await route.fetch();
    if ((await response.text()).includes('isSelf')) {
      await release.promise;
    }
    await route.fulfill({ response });
  });
  return () => {
    release.resolve();
  };
}

test('the Owner changes several incomes at once', async ({ page, app }) => {
  await dashboard(page, app);
  const incomes = section(page, 'Income Overview');
  const balances = section(page, 'Remaining Balance');
  await expect(page.getByText('Shared budget · 2 members')).toBeVisible();
  // €1,000 of income and €600 of budget, all of it on Mel.
  await expect(balances).toContainText('€400.00');
  await expect(incomes).toContainText('(100.0%)');

  const release = Promise.withResolvers<void>();
  let saves = 0;
  await page.route(serverFunctions, async (route) => {
    if (route.request().method() === 'POST') {
      saves += 1;
      await release.promise;
    }
    await route.continue();
  });

  await page.getByRole('button', { name: 'Edit incomes' }).click();
  await expect(incomes).toContainText(/A change applies to the whole of \w+ \d{4} and to every/u);
  await income(page, 'Ada').fill('3000');
  await income(page, 'Mel Member').fill('1500.5');
  // A preview of the form, while the saved figures stay.
  await expect(incomes).toContainText('€4,500.50');
  await expect(balances).toContainText('€400.00');
  await incomes.getByRole('button', { name: 'Confirm' }).click();

  await expect(incomes.getByRole('button', { name: 'Saving…' })).toBeDisabled();
  await expect(incomes.getByRole('button', { name: 'Close' })).toBeDisabled();
  await income(page, 'Ada').press('Enter');
  await expect(balances).toContainText('€400.00');

  release.resolve();
  await expect(incomes.getByRole('button', { name: 'Edit incomes' })).toBeVisible();
  await expect(incomes).toContainText('€4,500.50');
  await expect(balances).toContainText('€3,900.50');
  expect(saves).toBe(1);
});

test('a save whose answer is lost keeps the form and what was typed', async ({ page, app }) => {
  await dashboard(page, app);
  const incomes = section(page, 'Income Overview');
  await page.getByRole('button', { name: 'Edit incomes' }).click();
  await income(page, 'Ada').fill('2000');
  await page.route(serverFunctions, (route) => route.abort());

  await incomes.getByRole('button', { name: 'Confirm' }).click();

  await expect(incomes.getByRole('alert')).toHaveText(
    "We couldn't confirm that this was saved. Try again.",
  );
  await expect(income(page, 'Ada')).toHaveValue('2000');

  await page.unroute(serverFunctions);
  await incomes.getByRole('button', { name: 'Confirm' }).click();
  await expect(incomes).toContainText('€3,000.00');
});

test('a Member changes only their own income, and is told when a save is refused', async ({
  page,
  app,
}) => {
  const { groupId, mel } = await dashboard(page, app);
  const incomes = section(page, 'Income Overview');
  await page.getByRole('button', { name: 'Edit incomes' }).click();
  await income(page, 'Mel Member').fill('1200');
  // Ada stops being the Owner while the form is open.
  await makeOwner(app.databaseUrl, groupId, mel);

  await incomes.getByRole('button', { name: 'Confirm' }).click();

  await expect(incomes.getByRole('alert')).toHaveText(
    "You are no longer the Owner of this Group, so this wasn't saved.",
  );
  await expect(incomes.getByRole('button', { name: 'Confirm' })).toBeDisabled();
  await expect(income(page, 'Mel Member')).toHaveValue('1200');
  await expect(income(page, 'Mel Member')).toBeEditable();

  await incomes.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'Edit incomes' }).click();
  await expect(income(page, 'Ada')).toBeVisible();
  await expect(income(page, 'Mel Member')).toHaveCount(0);
});

test('each section loads on its own, and keeps older figures when a reload fails', async ({
  page,
  app,
}) => {
  await dashboard(page, app);
  const incomes = section(page, 'Income Overview');
  const balances = section(page, 'Remaining Balance');

  // Only the budget, which Remaining Balance reads, can't be loaded.
  const failed = await failAnswersWith(page, 'appliesTo');
  await page.reload();

  await expect(balances.getByRole('alert')).toContainText("Couldn't load the Remaining Balance.");
  // One try and one automatic retry.
  expect(failed()).toBe(2);
  await expect(incomes).toContainText('€1,000.00');
  await expect(incomes.getByRole('alert')).toHaveCount(0);

  await page.unroute(serverFunctions);
  await balances.getByRole('button', { name: 'Retry' }).click();
  await expect(balances).toContainText('€400.00');

  await page.route(serverFunctions, (route) => route.abort());
  await page.getByRole('button', { name: 'Reload data' }).click();

  await expect(balances.getByRole('alert')).toContainText(stale);
  await expect(incomes.getByRole('alert')).toContainText(stale);
  await expect(balances).toContainText('€400.00');
});

test('a past month shows its own figures, and none under another month', async ({ page, app }) => {
  const { groupId, ada } = await dashboard(page, app);
  const past = await monthBefore(app.databaseUrl, groupId);
  await inDatabase(app.databaseUrl, (client) =>
    // Ada's income now; last month she had none.
    client.query(
      `update period_members set income_cents = 500000
       where group_id = $1 and to_char(month, 'YYYY-MM') <> $2
       and member_id = (select m.id from members m join users u on u.id = m.user_id
                        where u.email = $3 and m.group_id = $1)`,
      [groupId, past, ada],
    ),
  );
  await page.reload();
  const incomes = section(page, 'Income Overview');
  await expect(incomes).toContainText('€6,000.00');
  await expect(page.getByRole('button', { name: 'Next month' })).toBeDisabled();

  // Last month's figures are slow, so that there is time to show the wrong ones.
  const release = await holdFigures(page);
  await page.getByRole('button', { name: 'Previous month' }).click();

  await expect(page).toHaveURL(`/dashboard/${groupId}?month=${past}`);
  await expect(incomes.getByTestId('incomes-skeleton')).toBeAttached();
  await expect(incomes).not.toContainText('€6,000.00');
  await expect(section(page, 'Remaining Balance')).not.toContainText('€');
  release();
  await expect(incomes).toContainText('€1,000.00');
  await expect(page.getByRole('button', { name: 'Edit incomes' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Previous month' })).toBeDisabled();

  // The menu has every month, newest first, and the current one has no name in the address.
  await page.getByRole('button', { name: /choose a month/u }).click();
  await expect(page.getByRole('menuitemradio')).toHaveCount(2);
  await page.getByRole('menuitemradio').first().click();
  await expect(page).toHaveURL(`/dashboard/${groupId}`);
  await expect(incomes).toContainText('€6,000.00');

  // An unknown month shows the current one.
  await page.goto(`/dashboard/${groupId}?month=1999-01`);
  await expect(incomes).toContainText('€6,000.00');
  await expect(page.getByRole('button', { name: 'Edit incomes' })).toBeVisible();

  // An archived month says so.
  await inDatabase(app.databaseUrl, (client) =>
    client.query(
      `update periods set archived_at = now() where group_id = $1 and to_char(month, 'YYYY-MM') = $2`,
      [groupId, past],
    ),
  );
  await page.goto(`/dashboard/${groupId}?month=${past}`);
  await expect(
    page.getByText('This month is archived, so nothing in it can change.'),
  ).toBeVisible();
});

test('the month follows to the Dashboard of another Group that has it', async ({ page, app }) => {
  const { groupId } = await dashboard(page, app);
  const past = await monthBefore(app.databaseUrl, groupId);
  await page.goto('/groups');
  const other = await createGroup(page, 'House');
  await monthBefore(app.databaseUrl, other);
  await page.goto(`/dashboard/${groupId}?month=${past}`);
  await expect(section(page, 'Income Overview')).toContainText('€1,000.00');
  const release = await holdFigures(page);

  await page.getByRole('button', { name: 'Switch group' }).click();
  await page.getByRole('menuitem', { name: 'House' }).click();

  await expect(page).toHaveURL(`/dashboard/${other}?month=${past}`);
  // Under the other Group's name, nothing of the Flat's figures.
  await expect(page.getByRole('heading', { name: 'House' })).toBeVisible();
  await expect(section(page, 'Income Overview').getByTestId('incomes-skeleton')).toBeAttached();
  await expect(section(page, 'Remaining Balance')).not.toContainText('€');
  release();
  await expect(page.getByText('Shared budget · 1 member')).toBeVisible();

  // And the sidebar's Dashboard link keeps it.
  await page.getByRole('link', { name: 'Dashboard' }).click();
  await expect(page).toHaveURL(`/dashboard/${other}?month=${past}`);
});

test('data is loaded again after 30 seconds, on focus and on reconnecting', async ({
  page,
  app,
  context,
}) => {
  await page.clock.install();
  await dashboard(page, app);
  await expect(section(page, 'Remaining Balance')).toContainText('€400.00');
  // Counted once answered, so that the next step of the clock ages them all.
  let loads = 0;
  page.on('requestfinished', (request) => {
    loads += request.url().includes('_serverFn') ? 1 : 0;
  });
  const focus = () => page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
  const reconnect = async () => {
    await context.setOffline(true);
    await context.setOffline(false);
  };

  // Still fresh.
  await page.clock.fastForward(20_000);
  await focus();
  await reconnect();
  await page.waitForTimeout(500);
  expect(loads).toBe(0);

  // The Group, its Members and incomes, the month's budget, and the Groups.
  await page.clock.fastForward(11_000);
  await focus();
  await expect.poll(() => loads).toBe(4);
  await expect(page.getByRole('button', { name: 'Reload data' }).locator('svg')).not.toHaveClass(
    /animate-spin/u,
  );

  await page.clock.fastForward(31_000);
  await reconnect();
  await expect.poll(() => loads).toBe(8);

  // Back to the dashboard from another screen. The copy shows while it reloads.
  await page.getByRole('link', { name: 'Members' }).click();
  await expect(page.getByRole('list', { name: 'Members' })).toBeVisible();
  await page.clock.fastForward(31_000);
  const budget = page.waitForResponse(async (response) =>
    (await response.text()).includes('appliesTo'),
  );
  await page.getByRole('link', { name: 'Dashboard' }).click();
  await budget;
});
