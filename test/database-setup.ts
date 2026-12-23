import { inject, vi } from 'vitest';
import { createThrowawayDatabase } from './database.ts';

// Runs before each database test file imports the app, which reads its settings on import.
vi.stubEnv('DATABASE_URL', await createThrowawayDatabase(inject('databaseRun')));
