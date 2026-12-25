import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeEach, inject, vi } from 'vitest';
import { createThrowawayDatabase } from './database.ts';

// Keeps the links that the local email sender prints out of the test output.
beforeEach(() => {
  vi.spyOn(process.stdout, 'write').mockReturnValue(true);
});

// Better Auth warns about every wrong password a test types. A test that checks
// what is logged puts its own spy on top of this; anything else still shows. It
// is no spy itself, because `vi.restoreAllMocks` would remove it.
const writeError = process.stderr.write.bind(process.stderr);
Object.assign(process.stderr, {
  write: (text: string | Uint8Array) =>
    String(text).startsWith('Better Auth warn: ') || writeError(text),
});

const outbox = await mkdtemp(join(tmpdir(), 'calculoides-outbox-'));
afterAll(() => rm(outbox, { recursive: true, force: true }));

// Runs before each database test file imports the app, which reads its settings on import.
vi.stubEnv('DATABASE_URL', await createThrowawayDatabase(inject('databaseRun')));
vi.stubEnv('BETTER_AUTH_URL', 'http://localhost:3000');
vi.stubEnv('BETTER_AUTH_SECRET', 'made-up-secret-for-tests-only-0123456789');
vi.stubEnv('EMAIL_OUTBOX', outbox);
vi.stubEnv('RESEND_API_KEY', '');
