import { drizzleAdapter } from '@better-auth/drizzle-adapter/relations-v2';
import { betterAuth } from 'better-auth';
import { tanstackStartCookies } from 'better-auth/tanstack-start';
import { eq } from 'drizzle-orm';
import { currentInstant } from '../calendar/today.ts';
import { authTables, database } from '../database/database.ts';
import {
  EmailNotSentError,
  sendConfirmationEmail,
  sendEmailChangedNotice,
  sendResetPasswordEmail,
} from '../email/send.tsx';
import { readSettings } from '../settings/settings.ts';
import { logFailure } from './errors.ts';
import { textField } from './input.ts';

const HOUR = 60 * 60;
const DAY = 24 * HOUR;

/** Where the link for a new email lands. */
export const afterEmailChange = '/profile';

const settings = readSettings();

/** The address an email link was made for. Better Auth has checked the link by now. */
function addressBehind(request: Request): string {
  const [, payload = ''] = (new URL(request.url).searchParams.get('token') ?? '').split('.');
  const claims: unknown = JSON.parse(Buffer.from(payload, 'base64url').toString());
  return textField(claims, 'email');
}

/**
 * Tells the old address that the email has changed, which only the link still
 * knows. The change is saved by now, so a notice that can't be sent is only
 * logged. It waits until here, so that asking for a change never emails anyone
 * but the new address, and so reveals nothing about that address.
 */
async function tellOldAddress(newEmail: string, request: Request | undefined): Promise<void> {
  const oldEmail = request === undefined ? newEmail : addressBehind(request);
  if (oldEmail === newEmail) {
    return;
  }
  try {
    await sendEmailChangedNotice({ to: oldEmail, newEmail });
  } catch (error) {
    if (!(error instanceof EmailNotSentError)) {
      throw error;
    }
  }
}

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
        .update(authTables.users)
        .set({ emailVerified: true, updatedAt: currentInstant() })
        .where(eq(authTables.users.id, user.id));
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
    // Runs after a confirmation, and after a change of email (see profile.ts).
    afterEmailVerification: (user, request) => tellOldAddress(user.email, request),
  },
  // A login lasts 30 days, and using it after a day starts them again.
  session: { expiresIn: 30 * DAY, updateAge: DAY },
  // Left to itself, the handler prints a database error with the values in it.
  onAPIError: { throw: true },
  plugins: [tanstackStartCookies()], // Must stay last.
});

/** Answers the links that emails point to. */
export async function handleAuthRequest(request: Request): Promise<Response> {
  try {
    return await auth.handler(request);
  } catch (error) {
    logFailure('An email link failed.', error);
    // A new email can get an account of its own while its link waits.
    if (new URL(request.url).searchParams.get('callbackURL') === afterEmailChange) {
      const location = `${afterEmailChange}?error=EMAIL_NOT_CHANGED`;
      return new Response(null, { status: 302, headers: { location } });
    }
    return new Response(null, { status: 500 });
  }
}
