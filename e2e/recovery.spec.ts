// Getting back in: a forgotten password, a link that no longer works, and a
// login that expired.
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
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
  submitLogin,
} from './journey.ts';

const chosen = 'a brand new password';

/** Waits for an email that leaves after the page has its answer. */
async function emailsArrive(outbox: string, address: string, count: number): Promise<void> {
  await expect
    .poll(async () => {
      const emails = await emailsTo(outbox, address);
      return emails.length;
    })
    .toBe(count);
}

async function choosePassword(page: Page, secret: string): Promise<void> {
  await page.getByLabel('New Password', { exact: true }).fill(secret);
  await page.getByLabel('Confirm Password', { exact: true }).fill(secret);
  await page.getByRole('button', { name: 'Update Password' }).click();
}

test('journey 2: reset a password and log in again', async ({ page, browser, app }) => {
  const email = 'forgetful@example.com';
  await signUpAndConfirm(page, app.outbox, email);

  const phone = await anotherDevice(browser, app.url);
  await phone.goto('/login');
  await phone.getByRole('link', { name: 'Forgot password?' }).click();
  await expect(phone).toHaveURL('/forgot-password');
  await phone.getByLabel('Email').fill(email);
  await phone.getByRole('button', { name: 'Send Reset Link' }).click();
  await expect(
    phone.getByText(`If an account exists for ${email}, a password reset link is on its way.`),
  ).toBeVisible();
  await emailsArrive(app.outbox, email, 2);
  const link = await linkSentTo(app.outbox, email);

  // On a device that asked for nothing.
  const tablet = await anotherDevice(browser, app.url);
  await tablet.goto(link);
  await expect(heading(tablet, 'Set New Password')).toBeVisible();
  await choosePassword(tablet, chosen);
  await expect(heading(tablet, 'Password Updated')).toBeVisible();

  // The device that was logged in no longer is.
  await page.reload();
  await expect(page).toHaveURL('/login');

  await tablet.getByRole('link', { name: 'Sign In' }).click();
  await expect(heading(tablet, 'Sign In')).toBeVisible();
  await submitLogin(tablet, email, password);
  await expect(tablet.getByRole('alert')).toHaveText(loginRefused);
  await submitLogin(tablet, email, chosen);
  await expect(heading(tablet, 'My Groups')).toBeVisible();

  // The link works once, and the page offers a new one, logged in or not.
  await tablet.goto(link);
  await expect(heading(tablet, 'Link Expired')).toBeVisible();
  await tablet.getByRole('link', { name: 'Request New Link' }).click();
  await expect(heading(tablet, 'Reset Password')).toBeVisible();
  await expect(tablet.getByRole('button', { name: 'Send Reset Link' })).toBeVisible();

  await phone.context().close();
  await tablet.context().close();
});

test('a confirmation link that no longer works offers a new one', async ({
  page,
  browser,
  app,
}) => {
  const email = 'late@example.com';
  await fillSignup(page, email);
  await expect(heading(page, 'Check your email')).toBeVisible();
  const replaced = await linkSentTo(app.outbox, email);
  await fillSignup(page, email);
  await expect(heading(page, 'Check your email')).toBeVisible();

  await page.goto(replaced);
  await expect(heading(page, 'This link no longer works')).toBeVisible();
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send New Link' }).click();
  await expect(
    page.getByText(`If ${email} is waiting to be confirmed, a new link is on its way.`),
  ).toBeVisible();
  await emailsArrive(app.outbox, email, 3);
  const fresh = await linkSentTo(app.outbox, email);
  await page.goto(fresh);
  await expect(heading(page, 'My Groups')).toBeVisible();

  // Opened again where nobody is logged in, a used link says so too.
  const phone = await anotherDevice(browser, app.url);
  await phone.goto(fresh);
  await expect(heading(phone, 'This link no longer works')).toBeVisible();
  await phone.getByRole('link', { name: 'Sign In' }).click();
  await expect(phone).toHaveURL('/login');
  await phone.context().close();
});

test('a User whose login expired returns to the same screen', async ({ page, app }) => {
  const email = 'returning@example.com';
  await signUpAndConfirm(page, app.outbox, email);
  await page.getByRole('button', { name: 'New Group' }).click();
  await page.getByLabel('Group Name').fill('Flat');
  await page.getByRole('button', { name: 'Create Group' }).click();
  await page.getByRole('main').getByRole('link').filter({ hasText: 'Flat' }).click();
  await expect(heading(page, 'Flat')).toBeVisible();
  const screen = new URL(page.url()).pathname;
  const loginForIt = `/login?next=${encodeURIComponent(screen)}`;

  // On loading the screen.
  await page.context().clearCookies();
  await page.reload();
  await expect(page).toHaveURL(loginForIt);
  await submitLogin(page, email);
  await expect(page).toHaveURL(screen);
  await expect(heading(page, 'Flat')).toBeVisible();

  // While a screen is open: a save or a reload finds the login gone. The query is
  // there so that the address differs from where a login leads anyway.
  await page.goto('/groups?from=bookmark');
  await expect(heading(page, 'My Groups')).toBeVisible();
  await page.context().clearCookies();
  await page.getByRole('button', { name: 'Reload data' }).click();
  await expect(page).toHaveURL(`/login?next=${encodeURIComponent('/groups?from=bookmark')}`);
  await submitLogin(page, email);
  await expect(page).toHaveURL('/groups?from=bookmark');

  // Signing out leaves no screen to return to.
  await page.getByRole('button', { name: 'Sign Out' }).click();
  await expect(page).toHaveURL('/login');
  await logIn(page, email);
  await expect(page).toHaveURL('/groups');
});
