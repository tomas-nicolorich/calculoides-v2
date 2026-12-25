import { drizzleAdapter } from '@better-auth/drizzle-adapter/relations-v2';
import { betterAuth } from 'better-auth';
import { tanstackStartCookies } from 'better-auth/tanstack-start';
import { authTables, database } from '../database/database.ts';
import {
  emailLeft,
  sendConfirmationEmail,
  sendEmailChangedNotice,
  sendResetPasswordEmail,
} from '../email/send.tsx';
import { readSettings } from '../settings/settings.ts';
import {
  afterReset,
  endLinks,
  holdingAccount,
  resetLinkStillGood,
  userWaitingFor,
} from './account-links.ts';
import { removeUnconfirmedSignup } from './confirmed.ts';
import { logFailure } from './errors.ts';
import { rehashAfterLogin, verifyAnyPassword } from './imported-passwords.ts';
import { textField } from './input.ts';

const HOUR = 60 * 60;
const DAY = 24 * HOUR;

/** Where the link for a new email lands. */
export const afterEmailChange = '/profile';

const settings = readSettings();

function tokenOf(request: Request): string {
  return new URL(request.url).searchParams.get('token') ?? '';
}

/**
 * What the token of an email link says, and nothing when it can't be read.
 * Better Auth is what checks its signature.
 */
function claimsOf(token: string): object {
  const [, payload = ''] = token.split('.');
  try {
    const claims: unknown = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return typeof claims === 'object' && claims !== null ? claims : {};
  } catch {
    return {};
  }
}

/**
 * Tells the old address that the email has changed, which only the link still
 * knows. The change is saved by now, so a notice that can't be sent is only
 * logged. It waits until here, so that asking for a change never emails anyone
 * but the new address, and so reveals nothing about that address.
 */
async function tellOldAddress(oldEmail: string, newEmail: string): Promise<void> {
  await emailLeft(sendEmailChangedNotice({ to: oldEmail, newEmail }));
}

/** Runs after a confirmation, which changes no email, and after a change of one. */
async function afterVerifying(
  user: { id: string; email: string },
  request: Request | undefined,
): Promise<void> {
  // The address the link was made for.
  const oldEmail =
    request === undefined ? user.email : textField(claimsOf(tokenOf(request)), 'email');
  if (oldEmail !== user.email) {
    await endLinks(user.id);
    await tellOldAddress(oldEmail, user.email);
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
    password: { verify: verifyAnyPassword },
    // A reset link lasts 1 hour, and using it logs every device out.
    resetPasswordTokenExpiresIn: HOUR,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url, token }) => {
      if (await resetLinkStillGood(user, token)) {
        await sendResetPasswordEmail({ to: user.email, link: url });
      }
    },
    // Runs while `resetPassword` (password-reset.ts) holds the account.
    onPasswordReset: ({ user }) => afterReset(user.id),
  },
  emailVerification: {
    // Better Auth only logs a failure of the emails it sends by itself, so the
    // server functions ask for each one and wait for it (see accounts.ts).
    sendOnSignUp: false,
    sendOnSignIn: false,
    autoSignInAfterVerification: true,
    expiresIn: DAY,
    sendVerificationEmail: ({ user, url }) => sendConfirmationEmail({ to: user.email, link: url }),
    // Also after a change of email (see profile.ts).
    afterEmailVerification: afterVerifying,
  },
  databaseHooks: {
    user: {
      update: {
        // Only the link for a new email changes an email, and opening it proves
        // access to that inbox. So a signup there that nobody confirmed gives
        // way, unless it has a Member row. It runs once Better Auth has
        // accepted the link.
        before: async ({ email }) => {
          if (typeof email === 'string') {
            await removeUnconfirmedSignup(email);
          }
        },
      },
    },
  },
  hooks: { after: rehashAfterLogin },
  // A login lasts 30 days, and using it after a day starts them again.
  session: { expiresIn: 30 * DAY, updateAge: DAY },
  // Left to itself, the handler prints a database error with the values in it.
  onAPIError: { throw: true },
  plugins: [tanstackStartCookies()], // Must stay last.
});

/** Where a link for a new email goes when it changes nothing, with why. */
function unchanged(error: 'INVALID_TOKEN' | 'EMAIL_NOT_CHANGED'): Response {
  const location = `${afterEmailChange}?error=${error}`;
  return new Response(null, { status: 302, headers: { location } });
}

/** A link for a new email is followed only while the account still waits for it. */
async function followLink(request: Request): Promise<Response> {
  const token = tokenOf(request);
  if (!('updateTo' in claimsOf(token))) {
    return auth.handler(request);
  }
  const userId = await userWaitingFor(token);
  if (userId === null) {
    return unchanged('INVALID_TOKEN');
  }
  // Looked up again, now that no change of password or email can be under way.
  return holdingAccount(userId, async () =>
    (await userWaitingFor(token)) === null ? unchanged('INVALID_TOKEN') : auth.handler(request),
  );
}

/** Answers the links that emails point to. */
export async function handleAuthRequest(request: Request): Promise<Response> {
  try {
    return await followLink(request);
  } catch (error) {
    logFailure('An email link failed.', error);
    // A new email can get an account of its own while its link waits.
    if (new URL(request.url).searchParams.get('callbackURL') === afterEmailChange) {
      return unchanged('EMAIL_NOT_CHANGED');
    }
    return new Response(null, { status: 500 });
  }
}
