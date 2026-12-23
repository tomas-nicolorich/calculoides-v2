import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeEach, inject, vi } from 'vitest';
import { createThrowawayDatabase } from './database.ts';

// Keeps the links that the local email sender prints out of the test output.
beforeEach(() => {
  vi.spyOn(process.stdout, 'write').mockReturnValue(true);
});

const outbox = await mkdtemp(join(tmpdir(), 'calculoides-outbox-'));
afterAll(() => rm(outbox, { recursive: true, force: true }));

// Runs before each database test file imports the app, which reads its settings on import.
vi.stubEnv('DATABASE_URL', await createThrowawayDatabase(inject('databaseRun')));
vi.stubEnv('BETTER_AUTH_URL', 'http://localhost:3000');
vi.stubEnv('BETTER_AUTH_SECRET', 'made-up-secret-for-tests-only-0123456789');
vi.stubEnv('EMAIL_OUTBOX', outbox);
vi.stubEnv('RESEND_API_KEY', '');
