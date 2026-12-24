// What `bun run deploy` asks the live app.
import { expect } from '@playwright/test';
import { Client } from 'pg';
import { test } from './app.ts';

test('the health check answers with the version, or fails without the database', async ({
  request,
  app,
}) => {
  const working = await request.get('/api/health');
  expect(working.status()).toBe(200);
  expect(await working.text()).toBe('local');

  const database = new Client({ connectionString: app.databaseUrl });
  await database.connect();
  await database.query('alter table users rename to users_away');
  const broken = await request.get('/api/health');
  await database.query('alter table users_away rename to users');
  await database.end();

  expect(broken.status()).toBe(503);
  expect(await broken.text()).toBe('');
});

test('the login page has the text that the deploy looks for', async ({ request }) => {
  const login = await request.get('/login');

  expect(login.status()).toBe(200);
  expect(await login.text()).toContain('Sign In');
});
