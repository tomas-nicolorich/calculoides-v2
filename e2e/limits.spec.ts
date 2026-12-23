// What the screens say and keep when an attempt is above a limit.
import { randomUUID } from 'node:crypto';
import { rm, writeFile } from 'node:fs/promises';
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { Client } from 'pg';
import { test } from './app.ts';
import { fillSignup, heading, password, signUpAndConfirm } from './journey.ts';

const inMinutes = 'Too many attempts. Try again in a few minutes.';
const inAnHour = 'Too many attempts. Try again in an hour.';

/** Presses a button and waits until the server has answered. */
async function press(page: Page, name: string): Promise<void> {
  const answered = page.waitForResponse('**/_serverFn/**');
  await page.getByRole('button', { name }).click();
  await answered;
  await expect(page.getByRole('button', { name })).toBeEnabled();
}

async function typeLogin(page: Page, email: string, secret: string): Promise<void> {
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(secret);
}

test('the eleventh wrong password is refused, and so is the right one', async ({ page, app }) => {
  await signUpAndConfirm(page, app.outbox, 'guessed@example.com');
  await page.getByRole('button', { name: 'Sign Out' }).click();
  await expect(heading(page, 'Sign In')).toBeVisible();

  // Made-up addresses in other headers, new ones each time, change nothing.
  await page.route('**/_serverFn/**', async (route) => {
    const fake = randomUUID();
    await route.continue({
      headers: { ...route.request().headers(), 'x-forwarded-for': fake, 'x-real-ip': fake },
    });
  });
  await typeLogin(page, 'guessed@example.com', 'not the password');
  for (let attempt = 1; attempt <= 10; attempt += 1) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- one click after another
    await press(page, 'Sign In');
  }
  await expect(page.getByRole('alert')).toContainText('Incorrect email or password.');

  await typeLogin(page, 'guessed@example.com', password);
  await press(page, 'Sign In');

  await expect(page.getByRole('alert')).toHaveText(inMinutes);
  await expect(page.getByLabel('Email')).toHaveValue('guessed@example.com');
  await expect(page.getByLabel('Password', { exact: true })).toHaveValue('');
});

test('the eleventh signup is refused and keeps the name and email', async ({ page, app }) => {
  for (let signup = 1; signup <= 10; signup += 1) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- one signup after another
    await fillSignup(page, `crowd-${signup}@example.com`);
    // oxlint-disable-next-line eslint/no-await-in-loop -- one signup after another
    await expect(heading(page, 'Check your email')).toBeVisible();
  }

  await fillSignup(page, 'one-too-many@example.com');

  await expect(page.getByRole('alert')).toHaveText(inAnHour);
  await expect(page.getByLabel('Name')).toHaveValue('Ada');
  await expect(page.getByLabel('Email')).toHaveValue('one-too-many@example.com');
  await expect(page.getByLabel('Password', { exact: true })).toHaveValue('');
  await expect(page.getByLabel('Confirm Password', { exact: true })).toHaveValue('');

  const database = new Client({ connectionString: app.databaseUrl });
  await database.connect();
  const saved = await database.query(`select 1 from users where email like 'one-too-many@%'`);
  expect(saved.rowCount).toBe(0);
  await database.end();
});

test.describe('the sixth confirmation email to one address in an hour', () => {
  /** A file where the folder belongs makes the local sender throw. */
  test.beforeEach(async ({ app }) => {
    await rm(app.outbox, { recursive: true, force: true });
    await writeFile(app.outbox, '');
  });
  test.afterEach(async ({ app }) => {
    await rm(app.outbox);
  });

  test('is refused after signup, on "Try again"', async ({ page }) => {
    await fillSignup(page, 'waiting@example.com');
    for (let attempt = 1; attempt <= 4; attempt += 1) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- one click after another
      await press(page, 'Try again');
    }
    await expect(page.getByText(inAnHour)).toBeHidden();

    await press(page, 'Try again');

    await expect(page.getByText(inAnHour)).toBeVisible();
    await expect(page.getByText('waiting@example.com')).toBeVisible();
  });

  test('is refused on the login screen, which keeps the email', async ({ page }) => {
    await fillSignup(page, 'refused@example.com');
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- one click after another
      await press(page, 'Try again');
    }
    await page.goto('/login');
    await typeLogin(page, 'refused@example.com', password);
    await press(page, 'Sign In');
    await expect(page.getByRole('alert')).toContainText("we couldn't send you a new link");

    await press(page, 'Try again');

    await expect(page.getByText(inAnHour)).toBeVisible();
    await expect(page.getByLabel('Email')).toHaveValue('refused@example.com');
    await expect(page.getByLabel('Password', { exact: true })).toHaveValue('');

    await typeLogin(page, 'refused@example.com', password);
    await press(page, 'Sign In');

    await expect(page.getByRole('alert')).toHaveText(inAnHour);
    await expect(page.getByLabel('Email')).toHaveValue('refused@example.com');
    await expect(page.getByLabel('Password', { exact: true })).toHaveValue('');
  });
});
