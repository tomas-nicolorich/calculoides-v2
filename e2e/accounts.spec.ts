import { rm, writeFile } from 'node:fs/promises';
import { expect } from '@playwright/test';
import type { Browser, Page } from '@playwright/test';
import { Client } from 'pg';
import { emailsTo, linkSentTo } from '../test/outbox.ts';
import { test } from './app.ts';

const password = 'correct horse battery';

async function fillSignup(
  page: Page,
  email: string,
  secret = password,
  repeated = secret,
): Promise<void> {
  await page.goto('/signup');
  await page.getByLabel('Name').fill('Ada');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(secret);
  await page.getByLabel('Confirm Password', { exact: true }).fill(repeated);
  await page.getByRole('button', { name: 'Sign Up' }).click();
}

async function logIn(page: Page, email: string, secret = password): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(secret);
  await page.getByRole('button', { name: 'Sign In' }).click();
}

function heading(page: Page, name: string): ReturnType<Page['getByRole']> {
  return page.getByRole('heading', { name, exact: true });
}

/** A browser that has never seen the app: no cookies, nothing stored. */
async function anotherDevice(browser: Browser, baseURL: string): Promise<Page> {
  const context = await browser.newContext({ baseURL });
  return context.newPage();
}

/** Signs up in this browser and opens the link in it, which logs in. */
async function signUpAndConfirm(page: Page, outbox: string, email: string): Promise<void> {
  await fillSignup(page, email);
  await expect(heading(page, 'Check your email')).toBeVisible();
  await page.goto(await linkSentTo(outbox, email));
  await expect(heading(page, 'My Groups')).toBeVisible();
}

test('sign up, confirm on another device, sign out and log in again', async ({
  page,
  browser,
  app,
}) => {
  await fillSignup(page, 'ada@example.com');
  await expect(heading(page, 'Check your email')).toBeVisible();
  await expect(page.getByText("We've sent a confirmation link to ada@example.com.")).toBeVisible();
  await page.goto('/groups');
  await expect(page).toHaveURL('/login');

  const phone = await anotherDevice(browser, app.url);
  await phone.goto(await linkSentTo(app.outbox, 'ada@example.com'));
  await expect(phone).toHaveURL('/groups');
  await expect(heading(phone, 'My Groups')).toBeVisible();

  const cookies = await phone.context().cookies();
  await phone.getByRole('button', { name: 'Sign Out' }).click();
  await expect(phone).toHaveURL('/login');
  await expect(heading(phone, 'Sign In')).toBeVisible();

  // The cookie from before signing out no longer works anywhere.
  const thief = await anotherDevice(browser, app.url);
  await thief.context().addCookies(cookies);
  await thief.goto('/groups');
  await expect(thief).toHaveURL('/login');

  await logIn(phone, 'ada@example.com');
  await expect(phone).toHaveURL('/groups');
  await expect(heading(phone, 'My Groups')).toBeVisible();

  await phone.context().close();
  await thief.context().close();
});

test('each screen leads to where the visitor belongs', async ({ page, app }) => {
  await page.goto('/');
  await expect(page).toHaveURL('/login');
  await page.goto('/groups');
  await expect(page).toHaveURL('/login');
  await page.getByRole('link', { name: 'Sign Up' }).click();
  await expect(page).toHaveURL('/signup');
  await page.getByRole('link', { name: 'Sign In' }).click();
  await expect(page).toHaveURL('/login');

  await signUpAndConfirm(page, app.outbox, 'routes@example.com');

  for (const path of ['/', '/login', '/signup']) {
    // One after another: each visit replaces the page.
    // oxlint-disable-next-line eslint/no-await-in-loop -- one tab, three visits
    await page.goto(path);
    // oxlint-disable-next-line eslint/no-await-in-loop -- one tab, three visits
    await expect(page).toHaveURL('/groups');
  }
});

test('signup asks for at least 8 characters', async ({ page, app }) => {
  await fillSignup(page, 'short@example.com', '1234567');

  await expect(page.getByLabel('Password', { exact: true })).toHaveJSProperty(
    'validity.tooShort',
    true,
  );
  await expect(heading(page, 'Create an Account')).toBeVisible();
  expect(await emailsTo(app.outbox, 'short@example.com')).toHaveLength(0);
});

test('signup waits until both passwords match', async ({ page, app }) => {
  await fillSignup(page, 'typo@example.com', password, 'correct horse batery');

  await expect(page.getByRole('alert')).toHaveText('Passwords do not match');
  await expect(heading(page, 'Create an Account')).toBeVisible();
  expect(await emailsTo(app.outbox, 'typo@example.com')).toHaveLength(0);

  // Correcting the first field clears the message too.
  await page.getByLabel('Password', { exact: true }).fill('correct horse batery');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.getByRole('button', { name: 'Sign Up' }).click();
  await expect(heading(page, 'Check your email')).toBeVisible();
});

test('a login with a wrong password or an unconfirmed email says why', async ({ page, app }) => {
  await fillSignup(page, 'later@example.com');
  await expect(heading(page, 'Check your email')).toBeVisible();

  await logIn(page, 'later@example.com', 'not the password');
  await expect(page.getByRole('alert')).toHaveText(
    'Incorrect email or password. Double-check and try again.',
  );

  await logIn(page, 'later@example.com');
  await expect(page.getByRole('alert')).toHaveText(
    "Your email isn't confirmed yet. We've sent you a new link.",
  );
  await expect(page.getByRole('button', { name: 'Sign In' })).toBeEnabled();
  expect(await emailsTo(app.outbox, 'later@example.com')).toHaveLength(2);

  await page.goto(await linkSentTo(app.outbox, 'later@example.com'));
  await expect(heading(page, 'My Groups')).toBeVisible();
});

/** A file where the folder belongs makes the local sender throw. */
async function breakTheSender(outbox: string): Promise<void> {
  await rm(outbox, { recursive: true, force: true });
  await writeFile(outbox, '');
}

test.describe('when emails cannot be sent', () => {
  test('signup says so and offers to try again, and the app logs it', async ({ page, app }) => {
    await breakTheSender(app.outbox);
    await fillSignup(page, 'unlucky@example.com');

    await expect(heading(page, "We couldn't send the email")).toBeVisible();
    await expect(page.getByRole('alert')).toContainText("The confirmation email couldn't be sent.");
    expect(app.errors()).toContain('Could not send the "Confirm your email" email');

    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('button', { name: 'Try again' })).toBeEnabled();
    await expect(heading(page, "We couldn't send the email")).toBeVisible();

    await rm(app.outbox);
    await page.getByRole('button', { name: 'Try again' }).click();

    await expect(heading(page, 'Check your email')).toBeVisible();
    await page.goto(await linkSentTo(app.outbox, 'unlucky@example.com'));
    await expect(heading(page, 'My Groups')).toBeVisible();
  });

  test('a login with an unconfirmed email says so too', async ({ page, app }) => {
    await fillSignup(page, 'stuck@example.com');
    await expect(heading(page, 'Check your email')).toBeVisible();
    await breakTheSender(app.outbox);

    await logIn(page, 'stuck@example.com');
    await expect(page.getByRole('alert')).toContainText(
      "Your email isn't confirmed yet, and we couldn't send you a new link.",
    );

    await rm(app.outbox);
    await page.getByRole('button', { name: 'Try again' }).click();

    await expect(page.getByRole('alert')).toHaveText(
      "Your email isn't confirmed yet. We've sent you a new link.",
    );
    expect(await emailsTo(app.outbox, 'stuck@example.com')).toHaveLength(1);
  });
});

test('using the app renews a login, in the browser too', async ({ page, app }) => {
  await signUpAndConfirm(page, app.outbox, 'regular@example.com');
  const database = new Client({ connectionString: app.databaseUrl });
  await database.connect();
  const mine = `user_id = (select id from users where email = 'regular@example.com')`;
  // As if ten days had passed since the last renewal.
  const age = `update sessions set expires_at = now() + interval '20 days' where ${mine}`;
  const fresh = `select 1 from sessions where ${mine} and expires_at > now() + interval '29 days'`;

  await database.query(age);
  const response = await page.reload();
  // The cookie's 30 days are 2 592 000 seconds.
  expect(await response?.headerValue('set-cookie')).toContain('Max-Age=2592000');
  const renewed = await database.query(fresh);
  expect(renewed.rowCount).toBe(1);

  await database.end();
});
