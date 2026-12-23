import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import type { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { test as base } from '@playwright/test';
import { seed } from '../scripts/seed-data.ts';
import { createThrowawayDatabase, dropThrowawayDatabases, newRunName } from '../test/database.ts';

const server = fileURLToPath(new URL('../.output/server/index.mjs', import.meta.url));

async function listeningAddress(output: Readable): Promise<string> {
  const lines = createInterface({ input: output, signal: AbortSignal.timeout(20_000) });
  for await (const line of lines) {
    const port = /Listening on: http:\/\/[^\s]+:(?<port>\d+)/u.exec(line)?.groups?.port;
    if (port !== undefined) {
      // Keep draining, so that the app never blocks on a full pipe.
      output.resume();
      return `http://127.0.0.1:${port}`;
    }
  }
  throw new Error('The app did not say where it listens.');
}

/**
 * The production build, with a seeded database and a port of its own, so that
 * two worktrees can run the browser tests at the same time.
 */
export const test = base.extend<object, { appUrl: string }>({
  appUrl: [
    // oxlint-disable-next-line eslint/no-empty-pattern -- Playwright reads a fixture's needs from this pattern
    async ({}, provide) => {
      const run = newRunName();
      const databaseUrl = await createThrowawayDatabase(run);
      await seed(databaseUrl);
      const app = spawn(process.execPath, [server], {
        env: { DATABASE_URL: databaseUrl, PORT: '0', HOST: '127.0.0.1' },
        stdio: ['ignore', 'pipe', 'inherit'],
      });
      const stopped = once(app, 'exit');
      await provide(await listeningAddress(app.stdout));
      // A graceful stop would wait for the browser's open connections.
      app.kill('SIGKILL');
      await stopped;
      await dropThrowawayDatabases(run);
    },
    { scope: 'worker' },
  ],
  baseURL: async ({ appUrl }, provide) => {
    await provide(appUrl);
  },
});
