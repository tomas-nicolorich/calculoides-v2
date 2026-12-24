import { setTimeout as sleep } from 'node:timers/promises';
import { APIError } from 'better-auth';
import { and, eq, sql } from 'drizzle-orm';
import { database } from '../database/database.ts';
import { users } from '../database/schema.ts';
import { EmailNotSentError, sendAccountExistsEmail } from '../email/send.tsx';
import { readSettings } from '../settings/settings.ts';
import { clearAttempts, countAttempt, visitorAddress } from './attempts.ts';
import type { Count, Refusal } from './attempts.ts';
import { auth } from './auth.ts';
import { inBackground } from './background.ts';

/** Where the confirmation link lands: on to Groups, or a link that no longer works. */
const afterConfirming = '/confirmation';

/** Better Auth holds the answer for a confirmation email at least this long. */
const SIGNUP_ANSWER_MS = 500;

type EmailOutcome = 'check-email' | 'email-not-sent';
type LoginOutcome = 'logged-in' | 'wrong-credentials' | Refusal;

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

/** The sender logs a failed send, the one failure that is an outcome here. */
async function outcomeOf(sending: Promise<unknown>): Promise<EmailOutcome> {
  try {
    await sending;
    return 'check-email';
  } catch (error) {
    if (error instanceof EmailNotSentError) {
      return 'email-not-sent';
    }
    throw error;
  }
}

/**
 * Sends a new confirmation link, and nothing at all to an email without an
 * account or with a confirmed one.
 */
function sendConfirmation(email: string): Promise<EmailOutcome> {
  // Without headers there is no session, and Better Auth then waits for the sender.
  return outcomeOf(
    auth.api.sendVerificationEmail({ body: { email, callbackURL: afterConfirming } }),
  );
}

/**
 * A new confirmation link, asked for by hand. Only an unconfirmed account gets
 * one, so the answer neither waits for the email nor says whether it was sent.
 */
export async function resendConfirmation(email: string): Promise<'check-email' | Refusal> {
  const attempt = await countAttempt(confirmationsTo(email));
  if (typeof attempt === 'string') {
    return attempt;
  }
  inBackground(sendConfirmation(email));
  return 'check-email';
}

async function sendConfirmationAfterLogin(email: string): Promise<void> {
  const attempt = await countAttempt({ limit: 'confirmationsAfterLoginToEmail', of: [email] });
  if (typeof attempt !== 'string') {
    await sendConfirmation(email);
  }
}

/**
 * Removes the User of a signup that was never confirmed, so that a new signup
 * takes its place. The User goes rather than changes: a confirmation link names
 * its User, so the earlier links stop working. True when there was one.
 */
async function removeUnconfirmedSignup(email: string): Promise<boolean> {
  const removed = await database
    .delete(users)
    .where(and(eq(users.email, email), eq(users.emailVerified, false)))
    .returning({ id: users.id });
  return removed.length > 0;
}

/**
 * Signs up with Better Auth, which saves no User for a taken email and answers
 * all the same. Returns the ID of the User that this signup saved, if it did.
 */
async function register(body: {
  name: string;
  email: string;
  password: string;
}): Promise<string | null> {
  const { internalAdapter } = await auth.$context;
  try {
    const { user } = await auth.api.signUpEmail({ body });
    return (await internalAdapter.findUserById(user.id)) === null ? null : user.id;
  } catch (error) {
    // Two signups at once both find the email free, and one saves its User
    // first. A confirmed account never fails so, so neither may this.
    const code = error instanceof APIError ? error.body?.code : undefined;
    if (
      code === 'FAILED_TO_CREATE_USER' &&
      (await internalAdapter.findUserByEmail(body.email)) !== null
    ) {
      return null;
    }
    throw error;
  }
}

async function isConfirmed(email: string): Promise<boolean> {
  const confirmed = and(eq(users.email, email), eq(users.emailVerified, true));
  return (await database.$count(users, confirmed)) > 0;
}

/** Tells the owner of a confirmed account that someone signed up with its email. */
function sendAccountExists(email: string): Promise<EmailOutcome> {
  const { authUrl } = readSettings();
  return outcomeOf(
    sendAccountExistsEmail({
      to: email,
      loginLink: new URL('/login', authUrl).href,
      resetLink: new URL('/forgot-password', authUrl).href,
    }),
  );
}

/** Waits for the work, and at least this long. */
export async function atLeast<Result>(
  milliseconds: number,
  work: Promise<Result>,
): Promise<Result> {
  const [result] = await Promise.all([work, sleep(milliseconds)]);
  return result;
}

/**
 * A new email, a taken one and an unconfirmed one are answered alike: the same
 * outcome, after about the same time. `again` is the "Try again" for an email
 * that could not be sent, which is refused once no more may be sent.
 */
export async function signUp(
  input: { name: string; email: string; password: string; again?: boolean },
  headers: Headers,
): Promise<EmailOutcome | Refusal> {
  const attempt = await countAttempt({
    limit: 'signupsFromAddress',
    of: [visitorAddress(headers)],
  });
  if (typeof attempt === 'string') {
    return attempt;
  }
  const { name, password, again = false } = input;
  const email = input.email.toLowerCase();
  // Counted before the account exists, so that "Try again" can't get in first.
  const counted = await countAttempt(confirmationsTo(email));
  if (again && typeof counted === 'string') {
    return counted;
  }
  // Also when no new link may be sent: the earlier links would otherwise keep
  // working for an account that may have someone else's password.
  const replaced = await removeUnconfirmedSignup(email);
  const saved = (await register({ name, email, password })) !== null;
  if (typeof counted !== 'string') {
    const sending = (await isConfirmed(email)) ? sendAccountExists : sendConfirmation;
    return atLeast(SIGNUP_ANSWER_MS, sending(email));
  }
  // The count is full. Only an email that had no User still gets a link, its
  // first. No answer waits for it, so that every email is answered alike.
  if (saved && !replaced) {
    inBackground(sendConfirmation(email));
  }
  return atLeast(SIGNUP_ANSWER_MS, Promise.resolve('check-email'));
}

/** Confirms the User of one signup, unless another has taken its place. */
async function confirmSignup(userId: string, email: string): Promise<boolean> {
  const confirmed = await database
    .update(users)
    .set({ emailVerified: true, updatedAt: sql`now()` })
    .where(and(eq(users.id, userId), eq(users.email, email)))
    .returning({ id: users.id });
  return confirmed.length > 0;
}

/**
 * Signs up someone who opened a link that was emailed to `email`: the email is
 * confirmed at once, and they are logged in. Take `email` from what the link was
 * sent for, never from the browser. A confirmed account's email is answered as
 * any signup with a taken one is. `try-again` when another signup for the email
 * got in between, which is never confirmed.
 */
export async function signUpWithProvenEmail(
  { name, email, password }: { name: string; email: string; password: string },
  headers: Headers,
): Promise<'logged-in' | 'try-again' | EmailOutcome | Refusal> {
  const attempt = await countAttempt({
    limit: 'signupsFromAddress',
    of: [visitorAddress(headers)],
  });
  if (typeof attempt === 'string') {
    return attempt;
  }
  await removeUnconfirmedSignup(email);
  const userId = await register({ name, email, password });
  // By the ID: whoever replaced this signup chose another password.
  if (userId !== null && (await confirmSignup(userId, email))) {
    await auth.api.signInEmail({ body: { email, password }, headers });
    return 'logged-in';
  }
  if (!(await isConfirmed(email))) {
    return 'try-again';
  }
  const counted = await countAttempt(confirmationsTo(email));
  return typeof counted === 'string' ? 'check-email' : sendAccountExists(email);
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
    // An unconfirmed email with the right password is answered and counted as a
    // wrong password. Otherwise, signing up with someone's email and then
    // logging in would show whether that email has a confirmed account.
    if (code === 'EMAIL_NOT_VERIFIED') {
      inBackground(sendConfirmationAfterLogin(input.email.toLowerCase()));
    } else if (code !== 'INVALID_EMAIL_OR_PASSWORD' && code !== 'INVALID_EMAIL') {
      throw error;
    }
    return 'wrong-credentials';
  }
  await attempt.takeBack();
  await clearAttempts(forThisEmail);
  return 'logged-in';
}

/**
 * Emails a reset link to an account, and nothing to an email without one. The
 * answer waits for neither, and is counted and given the same for both.
 */
export async function requestPasswordReset(email: string): Promise<'check-email' | Refusal> {
  const attempt = await countAttempt({ limit: 'resetsToEmail', of: [email.toLowerCase()] });
  if (typeof attempt === 'string') {
    return attempt;
  }
  inBackground(auth.api.requestPasswordReset({ body: { email, redirectTo: '/reset-password' } }));
  return 'check-email';
}

/** `link-invalid` when the link has expired, was used, or its signup was replaced. */
export async function resetPassword({
  token,
  password,
}: {
  token: string;
  password: string;
}): Promise<'password-reset' | 'link-invalid'> {
  try {
    await auth.api.resetPassword({ body: { token, newPassword: password } });
  } catch (error) {
    const code = error instanceof APIError ? error.body?.code : undefined;
    if (code === 'INVALID_TOKEN' || code === 'USER_NOT_FOUND') {
      return 'link-invalid';
    }
    throw error;
  }
  return 'password-reset';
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
