// Passwords that came over from Supabase as bcrypt hashes.
import { eq } from 'drizzle-orm';
import { describe, expect, it, vi } from 'vitest';
import { backgroundWork } from '../../test/background.ts';
import { openLink } from '../../test/links.ts';
import { ownTransaction, untilWaiting } from '../../test/locks.ts';
import { linkSentTo } from '../../test/outbox.ts';
import { outbox, signedIn } from '../../test/users.ts';
import { visitor } from '../../test/visitor.ts';
import { database } from '../database/database.ts';
import { accounts, users } from '../database/schema.ts';
import { logIn } from './accounts.ts';
import { changePassword } from './profile.ts';

// As Supabase writes them: `$2a$`, cost 10. Made by Postgres's own `crypt`.
const shortPassword = 'abc123';
const shortPasswordHash = '$2a$10$ViPAmIotktbzbx2S7wdxiebjA6c8L1wCGohJ.v3nJHXBhmU6oMrHe';

/** A User as the import leaves one. */
async function imported(email: string, { confirmed = true } = {}): Promise<string> {
  const [user] = await database
    .insert(users)
    .values({ name: 'Ada', email, emailVerified: confirmed })
    .returning({ id: users.id });
  const userId = user?.id ?? '';
  const password = shortPasswordHash;
  await database
    .insert(accounts)
    .values({ userId, accountId: userId, providerId: 'credential', password });
  return userId;
}

async function hashOf(userId: string): Promise<string> {
  const [account] = await database
    .select({ password: accounts.password })
    .from(accounts)
    .where(eq(accounts.userId, userId));
  return account?.password ?? '';
}

async function idOf(email: string): Promise<string> {
  const [user] = await database.select({ id: users.id }).from(users).where(eq(users.email, email));
  return user?.id ?? '';
}

function logInAs(email: string, password: string): ReturnType<typeof logIn> {
  return logIn({ email, password }, visitor());
}

// Passwords are slow to hash on purpose.
vi.setConfig({ testTimeout: 30_000 });

describe('logging in with a password from Supabase', () => {
  it('works with the old password, also one shorter than 8 characters, and saves scrypt', async () => {
    const userId = await imported('short@example.com');

    await expect(logInAs('short@example.com', shortPassword)).resolves.toBe('logged-in');

    // Better Auth's scrypt is a salt and a key, in hex.
    await expect(hashOf(userId)).resolves.toMatch(/^[0-9a-f]{32}:[0-9a-f]{128}$/u);
    await expect(logInAs('short@example.com', shortPassword)).resolves.toBe('logged-in');
    await expect(logInAs('short@example.com', 'abc124')).resolves.toBe('wrong-credentials');
  });

  it('refuses a wrong password as any wrong password, and keeps the hash', async () => {
    const userId = await imported('wrong@example.com');

    await expect(logInAs('wrong@example.com', 'abc124')).resolves.toBe('wrong-credentials');

    await expect(hashOf(userId)).resolves.toBe(shortPasswordHash);
  });

  it('keeps a password that changed while the login was saving scrypt', async () => {
    const userId = await imported('meanwhile@example.com');
    const holder = await ownTransaction();
    try {
      // Changed and not yet committed, so the login still reads Supabase's hash,
      // and then has to wait before it can write over it.
      await holder.run('update accounts set password = $1 where user_id = $2', ['changed', userId]);
      const loggingIn = logInAs('meanwhile@example.com', shortPassword);
      await untilWaiting(1);
      await holder.commit();
      await expect(loggingIn).resolves.toBe('logged-in');
    } finally {
      await holder.commit();
    }

    await expect(hashOf(userId)).resolves.toBe('changed');
  });

  it('leaves the hash of a User who signed up here as it is', async () => {
    await signedIn('Ben', 'new@example.com');
    const userId = await idOf('new@example.com');
    const before = await hashOf(userId);

    await expect(logInAs('new@example.com', 'correct horse battery')).resolves.toBe('logged-in');

    await expect(hashOf(userId)).resolves.toBe(before);
  });

  it('sends an unconfirmed User a link, which lets them change the old password', async () => {
    const userId = await imported('unconfirmed@example.com', { confirmed: false });

    await expect(logInAs('unconfirmed@example.com', shortPassword)).resolves.toBe(
      'wrong-credentials',
    );
    await backgroundWork();
    await expect(hashOf(userId)).resolves.toBe(shortPasswordHash);

    // The link logs them in while the hash is still Supabase's.
    const { cookies } = await openLink(await linkSentTo(outbox, 'unconfirmed@example.com'));
    const input = { currentPassword: shortPassword, newPassword: 'a longer password' };
    await expect(changePassword(cookies, input)).resolves.toBe('changed');
    await expect(logInAs('unconfirmed@example.com', 'a longer password')).resolves.toBe(
      'logged-in',
    );
  });
});
