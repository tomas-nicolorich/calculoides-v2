// Logging in to the app with the accounts the import wrote.
import { Pool } from 'pg';
import { beforeAll, describe, expect, inject, it, vi } from 'vitest';
import { backgroundWork } from '../test/background.ts';
import { answers } from '../test/import.ts';
import { createOldDatabase } from '../test/old-database.ts';
import { linkSentTo } from '../test/outbox.ts';
import { outbox } from '../test/users.ts';
import { visitor } from '../test/visitor.ts';
import { logIn } from '../src/server/accounts.ts';
import { requestPasswordReset, resetPassword } from '../src/server/password-reset.ts';
import { readSettings } from '../src/settings/settings.ts';
import { importData } from './import/import-data.ts';

// Passwords are slow to hash on purpose.
vi.setConfig({ testTimeout: 30_000 });

beforeAll(async () => {
  const from = new Pool({ connectionString: await createOldDatabase(inject('databaseRun')) });
  // The database the app of this file runs on.
  const to = new Pool({ connectionString: readSettings().databaseUrl });
  await importData({ from, to, answers });
  await Promise.all([from.end(), to.end()]);
});

function logInAs(email: string, password: string): ReturnType<typeof logIn> {
  return logIn({ email, password }, visitor());
}

describe('logging in after the import', () => {
  it('takes the old password, also one shorter than 8 characters, and refuses a wrong one', async () => {
    await expect(logInAs('ada@example.com', 'abc124')).resolves.toBe('wrong-credentials');
    await expect(logInAs('ada@example.com', 'abc123')).resolves.toBe('logged-in');
    await expect(logInAs('ada@example.com', 'abc123')).resolves.toBe('logged-in');
    await expect(logInAs('Ben.Berg@example.com', 'ben-password')).resolves.toBe('logged-in');
  });

  it('lets a User who moved without a password choose one by resetting it', async () => {
    await requestPasswordReset('finn@example.com');
    await backgroundWork();
    const emailed = new URL(await linkSentTo(outbox, 'finn@example.com'));
    const token = String(emailed.pathname.split('/').at(-1));

    await expect(resetPassword({ token, password: 'a new password' })).resolves.toBe(
      'password-reset',
    );

    await expect(logInAs('finn@example.com', 'a new password')).resolves.toBe('logged-in');
  });

  it('answers an unconfirmed email as a wrong password, and sends it a link', async () => {
    await expect(logInAs('cleo@example.com', 'cleo-password')).resolves.toBe('wrong-credentials');

    await backgroundWork();
    await expect(linkSentTo(outbox, 'cleo@example.com')).resolves.toContain('verify-email');
  });
});
