import { randomUUID } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test as base } from '@playwright/test';
import { createThrowawayDatabase, dropThrowawayDatabases, newRunName } from '../test/database.ts';
import { startApp } from './server.ts';
import type { RunningApp } from './server.ts';

/**
 * The production build, with a database, an email folder and a port of its own,
 * so that two worktrees can run the browser tests at the same time. The tests of
 * one worker share it, so each test signs up with an email no other test uses.
 */
export const test = base.extend<{ appErrors: null }, { app: RunningApp }>({
  /** Keeps what the app wrote to stderr next to a failed test's trace. */
  appErrors: [
    async ({ app }, provide, testInfo) => {
      await provide(null);
      if (testInfo.status !== testInfo.expectedStatus) {
        await writeFile(testInfo.outputPath('app-errors.txt'), app.errors());
      }
    },
    { auto: true },
  ],
  app: [
    // oxlint-disable-next-line eslint/no-empty-pattern -- Playwright reads a fixture's needs from this pattern
    async ({}, provide) => {
      const run = newRunName();
      const databaseUrl = await createThrowawayDatabase(run);
      const folder = await mkdtemp(join(tmpdir(), 'calculoides-e2e-'));
      const app = await startApp(databaseUrl, join(folder, 'emails'));
      await provide(app);
      await app.stop();
      await dropThrowawayDatabases(run);
      await rm(folder, { recursive: true, force: true });
    },
    { scope: 'worker' },
  ],
  baseURL: async ({ app }, provide) => {
    await provide(app.url);
  },
  // Vercel names the visitor's address in this header. Each test has one of its
  // own, so that the tests sharing an app don't use up each other's limits.
  // oxlint-disable-next-line eslint/no-empty-pattern -- Playwright reads a fixture's needs from this pattern
  extraHTTPHeaders: async ({}, provide) => {
    await provide({ 'x-vercel-forwarded-for': randomUUID() });
  },
});
