// Passwords that the import brought over from Supabase are bcrypt hashes. Each
// one becomes scrypt, Better Auth's own, at its User's next login. Once no
// `accounts.password` starts with `$2`, this file and `bcryptjs` can go.
import { createAuthMiddleware } from 'better-auth/api';
import { verifyPassword } from 'better-auth/crypto';
import { compare } from 'bcryptjs';
import { and, eq } from 'drizzle-orm';
import { currentInstant } from '../calendar/today.ts';
import { database } from '../database/database.ts';
import { accounts } from '../database/schema.ts';
import { textField } from './input.ts';

const isBcrypt = (hash: string) => hash.startsWith('$2');

/** Better Auth's password check, which takes a bcrypt hash too. */
export function verifyAnyPassword({
  hash,
  password,
}: {
  hash: string;
  password: string;
}): Promise<boolean> {
  return isBcrypt(hash) ? compare(password, hash) : verifyPassword({ hash, password });
}

/** Saves a bcrypt hash as scrypt once its User has logged in with the password. */
export const rehashAfterLogin = createAuthMiddleware(async (context) => {
  // Only a login that worked has a new session.
  const session = context.context.newSession;
  if (context.path !== '/sign-in/email' || !session) {
    return;
  }
  const [account] = await database
    .select({ id: accounts.id, password: accounts.password })
    .from(accounts)
    .where(and(eq(accounts.userId, session.user.id), eq(accounts.providerId, 'credential')));
  if (account?.password == null || !isBcrypt(account.password)) {
    return;
  }
  const password = await context.context.password.hash(textField(context.body, 'password'));
  // Only over the hash that was read, so that a password changed meanwhile stays.
  await database
    .update(accounts)
    .set({ password, updatedAt: currentInstant() })
    .where(and(eq(accounts.id, account.id), eq(accounts.password, account.password)));
});
