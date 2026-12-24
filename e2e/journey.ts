// Steps that several browser tests take.
import { expect } from '@playwright/test';
import type { Browser, Page } from '@playwright/test';
import { linkSentTo } from '../test/outbox.ts';

export const password = 'correct horse battery';

export function heading(page: Page, name: string): ReturnType<Page['getByRole']> {
  return page.getByRole('heading', { name, exact: true });
}

export async function fillSignup(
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

/** Logs in on the page that is open, which has to be the login page. */
export async function submitLogin(page: Page, email: string, secret = password): Promise<void> {
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(secret);
  await page.getByRole('button', { name: 'Sign In' }).click();
}

export async function logIn(page: Page, email: string, secret = password): Promise<void> {
  await page.goto('/login');
  await submitLogin(page, email, secret);
}

/** A browser that has never seen the app: no cookies, nothing stored. */
export async function anotherDevice(browser: Browser, baseURL: string): Promise<Page> {
  const context = await browser.newContext({ baseURL });
  return context.newPage();
}

/** What a login says for a wrong password, and for an email that isn't confirmed. */
export const loginRefused =
  "Incorrect email or password, or the email isn't confirmed yet. Check your inbox.";

/** Signs up in this browser and opens the link in it, which logs in. */
export async function signUpAndConfirm(page: Page, outbox: string, email: string): Promise<void> {
  await fillSignup(page, email);
  await expect(heading(page, 'Check your email')).toBeVisible();
  await page.goto(await linkSentTo(outbox, email));
  await expect(heading(page, 'My Groups')).toBeVisible();
}
