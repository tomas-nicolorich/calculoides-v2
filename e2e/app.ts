import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test as base } from '@playwright/test';
import { createThrowawayDatabase, dropThrowawayDatabases, newRunName } from '../test/database.ts';
import { startApp } from './server.ts';
import type { RunningApp } from './server.ts';

/**
 * The production build, with a database, an email folder and a port of its own,
 * so that two worktrees can run the browser tests at the same time.
 */
export const test = base.extend<object, { app: RunningApp }>({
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
});
