import { drizzleAdapter } from '@better-auth/drizzle-adapter/relations-v2';
import { betterAuth } from 'better-auth';
import { tanstackStartCookies } from 'better-auth/tanstack-start';
import { authTables, database } from '../database/database.ts';
import { sendConfirmationEmail } from '../email/send.tsx';
import { readSettings } from '../settings/settings.ts';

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
  emailAndPassword: { enabled: true, requireEmailVerification: true },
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
