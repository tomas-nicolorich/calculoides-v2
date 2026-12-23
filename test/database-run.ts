import type { TestProject } from 'vitest/node';
import { dropThrowawayDatabases, newRunName } from './database.ts';

declare module 'vitest' {
  interface ProvidedContext {
    databaseRun: string;
  }
}

// Vitest runs the teardown even when a test file fails to load.
export function setup(project: TestProject): () => Promise<void> {
  const run = newRunName();
  project.provide('databaseRun', run);
  return () => dropThrowawayDatabases(run);
}
