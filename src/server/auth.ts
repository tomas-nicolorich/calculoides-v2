import { drizzleAdapter } from '@better-auth/drizzle-adapter/relations-v2';
import { betterAuth } from 'better-auth';
import { tanstackStartCookies } from 'better-auth/tanstack-start';
import { eq } from 'drizzle-orm';
import { currentInstant } from '../calendar/today.ts';
import { authTables, database } from '../database/database.ts';
import { users } from '../database/schema.ts';
import { sendConfirmationEmail, sendResetPasswordEmail } from '../email/send.tsx';
import { readSettings } from '../settings/settings.ts';
import { logFailure } from './errors.ts';

const HOUR = 60 * 60;
const DAY = 24 * HOUR;

const settings = readSettings();

export const auth = betterAuth({
  baseURL: settings.authUrl,
  secret: settings.authSecret,
  database: drizzleAdapter(database, {
    provider: 'pg',
    schema: authTables,
    usePlural: true,
    transaction: true,
  }),
  advanced: { database: { generateId: 'uuid' } },
  // Better Auth logs the errors it meets, values and all. Its other details are dropped.
  logger: {
    log: (level, message, ...details) => {
      const errors = details.filter((detail) => detail instanceof Error);
      logFailure(`Better Auth ${level}: ${message}`, ...errors);
    },
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    // A reset link lasts 1 hour, and using it logs every device out.
    resetPasswordTokenExpiresIn: HOUR,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: ({ user, url }) => sendResetPasswordEmail({ to: user.email, link: url }),
    // Opening the link proved access to the inbox, so the email is confirmed.
    onPasswordReset: async ({ user }) => {
      await database
        .update(users)
        .set({ emailVerified: true, updatedAt: currentInstant() })
        .where(eq(users.id, user.id));
    },
  },
  emailVerification: {
    // Better Auth only logs a failure of the emails it sends by itself, so the
    // server functions ask for each one and wait for it (see accounts.ts).
    sendOnSignUp: false,
    sendOnSignIn: false,
    autoSignInAfterVerification: true,
    expiresIn: DAY,
    sendVerificationEmail: ({ user, url }) => sendConfirmationEmail({ to: user.email, link: url }),
  },
  // A login lasts 30 days, and using it after a day starts them again.
  session: { expiresIn: 30 * DAY, updateAge: DAY },
  plugins: [tanstackStartCookies()], // Must stay last.
});

/** Answers the links that emails point to. */
export function handleAuthRequest(request: Request): Promise<Response> {
  return auth.handler(request);
}
