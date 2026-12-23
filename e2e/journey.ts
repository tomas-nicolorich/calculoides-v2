// Steps that several browser tests take.
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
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

/** Signs up in this browser and opens the link in it, which logs in. */
export async function signUpAndConfirm(page: Page, outbox: string, email: string): Promise<void> {
  await fillSignup(page, email);
  await expect(heading(page, 'Check your email')).toBeVisible();
  await page.goto(await linkSentTo(outbox, email));
  await expect(heading(page, 'My Groups')).toBeVisible();
}
