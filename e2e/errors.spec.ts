// What a failure on the server shows on screen, sends to the browser and logs.
import { rm, writeFile } from 'node:fs/promises';
import { expect } from '@playwright/test';
import type { Page, Response } from '@playwright/test';
import { Client } from 'pg';
import { test } from './app.ts';
import { fillSignup, heading, password, signUpAndConfirm } from './journey.ts';

const generalError = 'Something went wrong. Please try again.';
const fromServer = 'Something went wrong on the server.';

/** Runs SQL on the app's own database. */
async function run(url: string, ...statements: string[]): Promise<void> {
  const client = new Client({ connectionString: url });
  await client.connect();
  for (const statement of statements) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- one after another
    await client.query(statement);
  }
  await client.end();
}

/** The answer to the next request that saves. */
function nextSave(page: Page): Promise<Response> {
  return page.waitForResponse((response) => response.request().method() === 'POST');
}

test('a value the database refuses reaches the browser as a fixed message', async ({
  page,
  app,
}) => {
  await signUpAndConfirm(page, app.outbox, 'nul@example.com');
  await page.getByRole('button', { name: 'New Group' }).click();
  // Postgres stores no NUL character.
  await page.getByLabel('Group Name').fill('Hidden\u0000name');
  const saving = nextSave(page);
  await page.getByRole('button', { name: 'Create Group' }).click();
  const response = await saving;

  const body = await response.text();
  expect(body).toContain(fromServer);
  for (const leak of ['insert into', 'Failed query', 'UTF8', 'Hidden']) {
    expect(body).not.toContain(leak);
  }
  await expect(page.getByRole('alert')).toHaveText(
    "We couldn't confirm that this was saved. Try again.",
  );
  // The log has the SQL and the reason, without the values.
  expect(app.errors()).toContain('insert into "groups"');
  expect(app.errors()).toContain('22021');
  expect(app.errors()).not.toContain('Hidden');

  // Another site's page still can't call the function.
  const request = response.request();
  const forged = await page.request.fetch(request.url(), {
    method: 'POST',
    headers: {
      ...(await request.allHeaders()),
      origin: 'https://elsewhere.example',
      'sec-fetch-site': 'cross-site',
    },
    data: request.postData() ?? '',
  });
  expect(forged.status()).toBe(403);
});

test('the log of a failed signup holds no password and no hash', async ({ page, app }) => {
  await run(
    app.databaseUrl,
    `create function refuse() returns trigger language plpgsql as
      $$ begin raise exception 'no accounts today'; end $$`,
    'create trigger refuse before insert on accounts execute function refuse()',
  );
  const saving = nextSave(page);
  await fillSignup(page, 'hash@example.com');
  const body = await (await saving).text();
  await run(app.databaseUrl, 'drop trigger refuse on accounts', 'drop function refuse');

  await expect(page.getByRole('alert')).toHaveText(generalError);
  expect(body).toContain(fromServer);
  expect(body).not.toContain('accounts');
  expect(app.errors()).toContain('no accounts today');
  expect(app.errors()).not.toContain(password);
  expect(app.errors()).not.toContain('params:');
  // How Better Auth writes a hash: salt, colon, key.
  expect(app.errors()).not.toMatch(/[0-9a-f]{32}:[0-9a-f]{64}/u);
});

test('the log of a failed login check holds no token', async ({ page, app }) => {
  await signUpAndConfirm(page, app.outbox, 'token@example.com');
  const cookies = await page.context().cookies();
  const cookie = cookies.find(({ name }) => name.endsWith('session_token'));
  const [token] = decodeURIComponent(cookie?.value ?? '').split('.');
  expect(token).toHaveLength(32);

  await run(app.databaseUrl, 'alter table sessions rename to sessions_away');
  await page.reload();
  await run(app.databaseUrl, 'alter table sessions_away rename to sessions');

  expect(app.errors()).toContain('sessions');
  expect(app.errors()).not.toContain(token);
  expect(app.errors()).not.toContain('params:');
});

test('a page load that fails says so, and Retry loads the page', async ({ page, app }) => {
  await signUpAndConfirm(page, app.outbox, 'outage@example.com');

  // Nobody's login can be checked, as while the database is down.
  await run(app.databaseUrl, 'alter table sessions rename to sessions_away');
  await page.goto('/groups');
  await expect(page.getByRole('alert')).toContainText("Couldn't load this page.");
  await expect(page.locator('body')).not.toContainText(fromServer);
  await run(app.databaseUrl, 'alter table sessions_away rename to sessions');

  await page.getByRole('button', { name: 'Retry' }).click();

  await expect(heading(page, 'My Groups')).toBeVisible();
  await expect(page.getByRole('alert')).toBeHidden();
});

test('"Try again" says so when something other than the email fails', async ({ page, app }) => {
  await rm(app.outbox, { recursive: true, force: true });
  // A file where the folder belongs makes the local sender throw.
  await writeFile(app.outbox, '');
  await fillSignup(page, 'broken@example.com');
  await expect(heading(page, "We couldn't send the email")).toBeVisible();

  await run(app.databaseUrl, 'alter table users rename to users_away');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText(generalError)).toBeVisible();
  await run(app.databaseUrl, 'alter table users_away rename to users');
  await rm(app.outbox);

  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(heading(page, 'Check your email')).toBeVisible();
});
