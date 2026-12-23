import { APIError } from 'better-auth';
import { EmailNotSentError } from '../email/send.tsx';
import { clearAttempts, countAttempt, visitorAddress } from './attempts.ts';
import type { Count, Refusal } from './attempts.ts';
import { auth } from './auth.ts';

/** Where the confirmation link lands, logged in. */
const afterConfirming = '/groups';

type EmailOutcome = 'check-email' | 'email-not-sent';
type LoginOutcome =
  | 'logged-in'
  | 'wrong-credentials'
  | 'unconfirmed'
  | 'unconfirmed-email-not-sent'
  | Refusal;

interface CurrentUser {
  id: string;
  name: string;
  email: string;
}

/**
 * How many confirmation emails an address has had. It is counted for every
 * request, account or not, so that reaching the limit reveals nothing. A failed
 * send stays counted too, because only an email with an account can fail.
 */
function confirmationsTo(email: string): Count {
  return { limit: 'confirmationsToEmail', of: [email.toLowerCase()] };
}

/**
 * Sends a new confirmation link, and nothing at all to an email without an
 * account or with a confirmed one. The sender logs a failed send, the one
 * failure that is an outcome here.
 */
async function sendConfirmation(email: string): Promise<EmailOutcome> {
  try {
    // Without headers there is no session, and Better Auth then waits for the sender.
    await auth.api.sendVerificationEmail({ body: { email, callbackURL: afterConfirming } });
    return 'check-email';
  } catch (error) {
    if (error instanceof EmailNotSentError) {
      return 'email-not-sent';
    }
    throw error;
  }
}

/** The "Try again" for a confirmation link. */
export async function resendConfirmation(email: string): Promise<EmailOutcome | Refusal> {
  const attempt = await countAttempt(confirmationsTo(email));
  return typeof attempt === 'string' ? attempt : sendConfirmation(email);
}

export async function signUp(
  input: { name: string; email: string; password: string },
  headers: Headers,
): Promise<EmailOutcome | Refusal> {
  const attempt = await countAttempt({
    limit: 'signupsFromAddress',
    of: [visitorAddress(headers)],
  });
  if (typeof attempt === 'string') {
    return attempt;
  }
  // The signup's email is counted before the account exists, so that "Try again"
  // can't get in first. A full count doesn't refuse a signup: an address without
  // an account has had no email, and this is its first.
  await countAttempt(confirmationsTo(input.email));
  const { user } = await auth.api.signUpEmail({ body: input });
  // For a taken email Better Auth answers with a User it has not saved, so that
  // signup reveals nothing. Only a new User gets the link.
  const context = await auth.$context;
  const created = await context.internalAdapter.findUserById(user.id);
  return created === null ? 'check-email' : sendConfirmation(created.email);
}

export async function logIn(
  input: { email: string; password: string },
  headers: Headers,
): Promise<LoginOutcome> {
  const address = visitorAddress(headers);
  const forThisEmail: Count = {
    limit: 'wrongPasswordsForEmailFromAddress',
    of: [input.email.toLowerCase(), address],
  };
  // Counted as a wrong password until it turns out to be right.
  const attempt = await countAttempt(forThisEmail, {
    limit: 'wrongPasswordsFromAddress',
    of: [address],
  });
  if (typeof attempt === 'string') {
    return attempt;
  }
  try {
    await auth.api.signInEmail({ body: input, headers });
  } catch (error) {
    const code = error instanceof APIError ? error.body?.code : undefined;
    if (code === 'INVALID_EMAIL_OR_PASSWORD' || code === 'INVALID_EMAIL') {
      return 'wrong-credentials';
    }
    // Better Auth checks the password first, so this reveals nothing to a stranger.
    if (code !== 'EMAIL_NOT_VERIFIED') {
      throw error;
    }
    await attempt.takeBack();
    const sent = await resendConfirmation(input.email.toLowerCase());
    if (sent === 'check-email') {
      return 'unconfirmed';
    }
    return sent === 'email-not-sent' ? 'unconfirmed-email-not-sent' : sent;
  }
  await attempt.takeBack();
  await clearAttempts(forThisEmail);
  return 'logged-in';
}

export async function logOut(headers: Headers): Promise<void> {
  await auth.api.signOut({ headers });
}

/** Who is logged in, if anyone. Asking renews a login older than a day. */
export async function currentUser(headers: Headers): Promise<CurrentUser | null> {
  const session = await auth.api.getSession({ headers });
  if (session === null) {
    return null;
  }
  const { id, name, email } = session.user;
  return { id, name, email };
}
