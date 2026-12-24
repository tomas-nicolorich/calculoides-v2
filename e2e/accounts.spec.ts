import { rm, writeFile } from 'node:fs/promises';
import { expect } from '@playwright/test';
import { Client } from 'pg';
import { emailsTo, linkSentTo } from '../test/outbox.ts';
import { test } from './app.ts';
import {
  anotherDevice,
  fillSignup,
  heading,
  logIn,
  loginRefused,
  password,
  signUpAndConfirm,
} from './journey.ts';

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

test('a password may be any 8 characters, spaces too', async ({ page, app }) => {
  const spaces = ' '.repeat(8);
  await fillSignup(page, 'spaces@example.com', spaces);
  await expect(heading(page, 'Check your email')).toBeVisible();
  await page.goto(await linkSentTo(app.outbox, 'spaces@example.com'));
  await page.getByRole('button', { name: 'Sign Out' }).click();
  await expect(heading(page, 'Sign In')).toBeVisible();

  await logIn(page, 'spaces@example.com', spaces);

  await expect(heading(page, 'My Groups')).toBeVisible();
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

test('a login is refused alike for a wrong password and an unconfirmed email', async ({
  page,
  app,
}) => {
  await fillSignup(page, 'later@example.com');
  await expect(heading(page, 'Check your email')).toBeVisible();

  await logIn(page, 'later@example.com', 'not the password');
  await expect(page.getByRole('alert')).toHaveText(loginRefused);

  await logIn(page, 'later@example.com');
  await expect(page.getByRole('alert')).toHaveText(loginRefused);
  await expect(page.getByRole('button', { name: 'Sign In' })).toBeEnabled();
  // The new link leaves after the answer.
  await expect
    .poll(async () => {
      const emails = await emailsTo(app.outbox, 'later@example.com');
      return emails.length;
    })
    .toBe(2);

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

    const answered = page.waitForResponse('**/_serverFn/**');
    await page.getByRole('button', { name: 'Try again' }).click();
    await answered;
    await expect(page.getByRole('button', { name: 'Try again' })).toBeEnabled();
    await expect(heading(page, "We couldn't send the email")).toBeVisible();

    await rm(app.outbox);
    await page.getByRole('button', { name: 'Try again' }).click();

    await expect(heading(page, 'Check your email')).toBeVisible();
    await page.goto(await linkSentTo(app.outbox, 'unlucky@example.com'));
    await expect(heading(page, 'My Groups')).toBeVisible();
  });

  // A message about the email would show that this one is waiting for a link.
  test('a login with an unconfirmed email says no more, and the app logs it', async ({
    page,
    app,
  }) => {
    await fillSignup(page, 'stuck@example.com');
    await expect(heading(page, 'Check your email')).toBeVisible();
    await breakTheSender(app.outbox);
    const logged = app.errors().length;

    await logIn(page, 'stuck@example.com');

    await expect(page.getByRole('alert')).toHaveText(loginRefused);
    await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0);
    await expect
      .poll(() => app.errors().slice(logged))
      .toContain('Could not send the "Confirm your email" email');
    await rm(app.outbox);
  });
});

test('using the app renews a login, in the browser too', async ({ page, app }, testInfo) => {
  const email = `regular-${testInfo.repeatEachIndex}-${testInfo.retry}@example.com`;
  await signUpAndConfirm(page, app.outbox, email);
  const database = new Client({ connectionString: app.databaseUrl });
  await database.connect();
  const mine = `user_id = (select id from users where email = '${email}')`;
  // As if ten days had passed since the last renewal.
  const age = `update sessions set expires_at = now() + interval '20 days' where ${mine}`;
  const fresh = `select 1 from sessions where ${mine} and expires_at > now() + interval '29 days'`;

  // The list loads after the heading shows, and that request would renew the login itself.
  await expect(page.getByText('You are not part of any groups yet.')).toBeVisible();
  await database.query(age);
  const response = await page.reload();
  // The cookie's 30 days are 2 592 000 seconds.
  expect(await response?.headerValue('set-cookie')).toContain('Max-Age=2592000');
  const renewed = await database.query(fresh);
  expect(renewed.rowCount).toBe(1);

  await database.end();
});
