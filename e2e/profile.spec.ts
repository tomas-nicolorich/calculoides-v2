// Profile, on desktop and phones, and signing out.
import { rm, writeFile } from 'node:fs/promises';
import { expect } from '@playwright/test';
import type { Browser, Locator, Page } from '@playwright/test';
import { emailsTo, linkSentTo } from '../test/outbox.ts';
import { test } from './app.ts';
import { heading, password, signUpAndConfirm } from './journey.ts';

// A User's browser keeps pages for the Back button. Playwright turns that off
// unless told not to, and its headless shell can't do it at all.
test.use({
  channel: 'chromium',
  launchOptions: { ignoreDefaultArgs: ['--disable-back-forward-cache'] },
});

const newPassword = 'staple the battery';

async function createGroup(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'New Group' }).click();
  await page.getByLabel('Group Name').fill(name);
  await page.getByRole('button', { name: 'Create Group' }).click();
  await expect(heading(page, name)).toBeVisible();
  await expect(page.getByRole('dialog')).toBeHidden();
}

async function openProfile(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Profile', exact: true }).click();
  await expect(heading(page, 'Profile')).toBeVisible();
}

/** A second device, which logs in as the same User. */
async function logInElsewhere(browser: Browser, baseURL: string, email: string): Promise<Page> {
  const context = await browser.newContext({ baseURL });
  const page = await context.newPage();
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(heading(page, 'My Groups')).toBeVisible();
  return page;
}

async function typePasswords(
  page: Page,
  current: string,
  next: string,
  repeated = next,
): Promise<void> {
  await page.getByLabel('Current Password', { exact: true }).fill(current);
  await page.getByLabel('New Password', { exact: true }).fill(next);
  await page.getByLabel('Confirm New Password', { exact: true }).fill(repeated);
  await page.getByRole('button', { name: 'Change Password' }).click();
}

async function askForEmail(page: Page, email: string, current = password): Promise<void> {
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Your Password', { exact: true }).fill(current);
  await page.getByRole('button', { name: 'Change Email' }).click();
}

/** Everything a page's script could have left in the browser, and where. */
function leftInTheBrowser(page: Page): Promise<{ stored: string; databases: number }> {
  return page.evaluate(async () => {
    const workers = await navigator.serviceWorker.getRegistrations();
    const stored = JSON.stringify([
      Object.entries(localStorage),
      Object.entries(sessionStorage),
      await caches.keys(),
      workers.map((worker) => worker.scope),
    ]);
    const databases = await indexedDB.databases();
    return { stored, databases: databases.length };
  });
}

test('journey 6: sign out and check that no cached data remains', async ({
  page,
  context,
  app,
}) => {
  await signUpAndConfirm(page, app.outbox, 'leaver@example.com');
  await createGroup(page, 'Hideaway');
  // Typed into the address bar, so the browser keeps the page with the Group for Back.
  await page.goto('/profile');
  await expect(page.getByLabel('Display Name')).toHaveValue('Ada');
  const otherTab = await context.newPage();
  await otherTab.goto('/groups');
  await expect(heading(otherTab, 'Hideaway')).toBeVisible();

  const loggedOut = page.waitForResponse(
    (response) => response.request().method() === 'POST' && response.url().includes('_serverFn'),
  );
  await page.getByRole('button', { name: 'Sign Out' }).click();

  // The browser is told to drop what it kept of the app's answers.
  expect(await (await loggedOut).headerValue('clear-site-data')).toBe('"cache"');
  await expect(page).toHaveURL('/login');
  await expect(heading(page, 'Sign In')).toBeVisible();
  // Another tab doesn't go on showing this User's Groups.
  await expect(otherTab).toHaveURL('/login');
  await expect(otherTab.getByText('Hideaway')).toHaveCount(0);

  expect(await context.cookies()).toStrictEqual([]);
  const { stored, databases } = await leftInTheBrowser(page);
  expect(databases).toBe(0);
  expect(stored).not.toMatch(/Hideaway|Ada|leaver@example\.com/u);

  // Back reaches no screen of this User, not even one the browser kept.
  // Not `page.goBack`, which waits for a load that a kept page never makes. The
  // mark is gone once another page is on screen.
  await page.evaluate(() => {
    document.body.dataset.left = 'not yet';
    setTimeout(() => {
      history.back();
    }, 0);
  });
  await expect(page.locator('body[data-left]')).toHaveCount(0);
  await expect(page).toHaveURL('/login');
  await expect(heading(page, 'Sign In')).toBeVisible();
  await expect(page.getByText(/Hideaway|leaver@example\.com/u)).toHaveCount(0);
});

test('a new name shows everywhere the name appears', async ({ page, app }) => {
  await signUpAndConfirm(page, app.outbox, 'renamed@example.com');
  await createGroup(page, 'Names');
  await openProfile(page);
  const name = page.getByLabel('Display Name');

  await name.fill('   ');
  await page.getByRole('button', { name: 'Update Profile' }).click();
  await expect(page.getByRole('alert')).toHaveText("Display name can't be empty.");

  await name.fill('  Grace ');
  await page.getByRole('button', { name: 'Update Profile' }).click();
  // The field shows what was saved, so no message says it.
  await expect(name).toHaveValue('Grace');
  await expect(page.getByRole('alert')).toHaveCount(0);

  await page.getByRole('link', { name: 'Groups', exact: true }).click();
  await expect(page.getByRole('main').getByTitle('Grace')).toHaveText('GR');
  await heading(page, 'Names').click();
  await page.getByRole('link', { name: 'Members', exact: true }).click();
  await expect(page.getByRole('list', { name: 'Members' })).toContainText('Grace (you)');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'More' }).click();
  await expect(page.getByRole('dialog', { name: 'More' })).toContainText(
    'Grace · renamed@example.com',
  );
});

test('a save cannot be changed or sent again while it runs', async ({ page, app }) => {
  await signUpAndConfirm(page, app.outbox, 'patient@example.com');
  await openProfile(page);
  const release = Promise.withResolvers<void>();
  await page.route('**/_serverFn/**', async (route) => {
    if (route.request().method() === 'POST') {
      await release.promise;
    }
    await route.continue();
  });

  await page.getByLabel('Display Name').fill('Grace');
  await page.getByRole('button', { name: 'Update Profile' }).click();
  await askForEmail(page, 'patiently@example.com');
  await typePasswords(page, password, newPassword);

  // The name and the password.
  await expect(page.getByRole('button', { name: 'Saving…', disabled: true })).toHaveCount(2);
  await expect(page.getByRole('button', { name: 'Sending…' })).toBeDisabled();
  const labels = ['Display Name', 'Email', 'Your Password', 'Current Password', 'New Password'];
  for (const label of labels) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- one field after another
    await expect(page.getByLabel(label, { exact: true })).not.toBeEditable();
  }

  release.resolve();
  await expect(page.getByText('Password changed')).toBeVisible();
  await expect(page.getByLabel('Current Password', { exact: true })).toBeEditable();
});

test('each form says when the answer to its save was lost', async ({ page, app }) => {
  await signUpAndConfirm(page, app.outbox, 'unanswered@example.com');
  await openProfile(page);
  await page.route('**/_serverFn/**', (route) =>
    route.request().method() === 'POST' ? route.abort() : route.continue(),
  );

  await page.getByLabel('Display Name').fill('Grace');
  await page.getByRole('button', { name: 'Update Profile' }).click();
  await askForEmail(page, 'answered@example.com');
  await typePasswords(page, password, newPassword);

  await expect(page.getByRole('alert')).toHaveText(
    Array.from({ length: 3 }, () => "We couldn't confirm that this was saved. Try again."),
  );
  await expect(page.getByLabel('Display Name')).toHaveValue('Grace');
});

test('changing the password logs out every other device and keeps this one', async ({
  page,
  browser,
  app,
}) => {
  await signUpAndConfirm(page, app.outbox, 'secured@example.com');
  const elsewhere = await logInElsewhere(browser, app.url, 'secured@example.com');
  await openProfile(page);
  const change = page.getByRole('button', { name: 'Change Password' });
  const alert = page.getByRole('alert');

  await typePasswords(page, password, newPassword, 'staple the batery');
  await expect(alert).toHaveText('Passwords do not match');

  await typePasswords(page, 'not the password', newPassword);
  await expect(alert).toHaveText('Current password is incorrect.');
  await expect(change).toBeEnabled();

  await typePasswords(page, password, newPassword);
  await expect(alert).toHaveText('Password changed');
  await expect(page.getByLabel('Current Password', { exact: true })).toHaveValue('');
  await expect(page.getByLabel('New Password', { exact: true })).toHaveValue('');

  await page.reload();
  await expect(heading(page, 'Profile')).toBeVisible();
  await elsewhere.reload();
  await expect(elsewhere).toHaveURL('/login');
  await elsewhere.context().close();
});

test('changing the email waits for the link sent to the new address', async ({ page, app }) => {
  await signUpAndConfirm(page, app.outbox, 'moving@example.com');
  await openProfile(page);

  await askForEmail(page, 'moved@example.com', 'not the password');
  await expect(page.getByRole('alert')).toHaveText('Password is incorrect.');

  await askForEmail(page, 'moved@example.com');
  await expect(page.getByRole('alert')).toContainText('Check the new inbox');
  await expect(page.getByRole('alert')).toContainText('moved@example.com');
  await expect(page.getByLabel('Your Password', { exact: true })).toHaveValue('');
  await page.reload();
  await expect(page.getByLabel('Email', { exact: true })).toHaveValue('moving@example.com');

  await page.goto(await linkSentTo(app.outbox, 'moved@example.com'));

  await expect(page).toHaveURL('/profile');
  await expect(page.getByLabel('Email', { exact: true })).toHaveValue('moved@example.com');
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('an email that cannot be sent says so and can be tried again', async ({ page, app }) => {
  await signUpAndConfirm(page, app.outbox, 'unsent@example.com');
  await openProfile(page);
  // A file where the folder belongs makes the local sender throw.
  await rm(app.outbox, { recursive: true, force: true });
  await writeFile(app.outbox, '');

  await askForEmail(page, 'sent@example.com');

  await expect(page.getByRole('alert')).toContainText("The email couldn't be sent.");

  await rm(app.outbox);
  await page.getByRole('button', { name: 'Try again' }).click();

  await expect(page.getByRole('alert')).toContainText('Check the new inbox');
  expect(await emailsTo(app.outbox, 'sent@example.com')).toHaveLength(1);
});

test('a link for a new email that no longer works says so on Profile', async ({ page, app }) => {
  await signUpAndConfirm(page, app.outbox, 'stale@example.com');

  await page.goto('/profile?error=TOKEN_EXPIRED');

  await expect(page.getByRole('alert')).toContainText('That link no longer works.');
});

/** The labels of the phone's tabs. */
function tabs(page: Page): Locator {
  return page.getByRole('navigation', { name: 'Tabs' }).locator('a, button');
}

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('Profile is in the More sheet, under the tabs Groups and More', async ({ page, app }) => {
    await signUpAndConfirm(page, app.outbox, 'handheld@example.com');
    await createGroup(page, 'Pocket');
    await heading(page, 'Pocket').click();
    await expect(tabs(page)).toHaveText(['Dashboard', 'Records', 'Savings', 'History', 'More']);
    const more = page.getByRole('button', { name: 'More' });
    await expect(more).not.toHaveAttribute('aria-current');

    await more.click();
    const sheet = page.getByRole('dialog', { name: 'More' });
    await sheet.getByRole('link', { name: 'Profile' }).click();

    await expect(sheet).toBeHidden();
    await expect(page).toHaveURL('/profile');
    await expect(tabs(page)).toHaveText(['Groups', 'More']);
    await expect(more).toHaveAttribute('aria-current', 'page');
    await expect(more).toHaveClass(/(?:^| )text-brand-balance(?: |$)/u);
  });
});
