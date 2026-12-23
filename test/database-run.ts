import type { TestProject } from 'vitest/node';
import { ensurePostgres } from '../scripts/postgres.ts';
import { dropThrowawayDatabases, newRunName } from './database.ts';

declare module 'vitest' {
  interface ProvidedContext {
    databaseRun: string;
  }
}

// Vitest runs the teardown even when a test file fails to load.
export async function setup(project: TestProject): Promise<() => Promise<void>> {
  await ensurePostgres();
  const run = newRunName();
  project.provide('databaseRun', run);
  return () => dropThrowawayDatabases(run);
}
