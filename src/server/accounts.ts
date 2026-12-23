import { APIError } from 'better-auth';
import { EmailNotSentError } from '../email/send.tsx';
import { auth } from './auth.ts';

/** Where the confirmation link lands, logged in. */
const afterConfirming = '/groups';

type EmailOutcome = 'check-email' | 'email-not-sent';
type LoginOutcome =
  | 'logged-in'
  | 'wrong-credentials'
  | 'unconfirmed'
  | 'unconfirmed-email-not-sent';

interface CurrentUser {
  id: string;
  name: string;
  email: string;
}

/**
 * Sends a new confirmation link, and nothing at all to an email without an
 * account or with a confirmed one. The sender logs a failed send, the one
 * failure that is an outcome here.
 */
export async function resendConfirmation(email: string): Promise<EmailOutcome> {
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

export async function signUp(input: {
  name: string;
  email: string;
  password: string;
}): Promise<EmailOutcome> {
  const { user } = await auth.api.signUpEmail({ body: input });
  // For a taken email Better Auth answers with a User it has not saved, so that
  // signup reveals nothing. Only a new User gets the link.
  const context = await auth.$context;
  const created = await context.internalAdapter.findUserById(user.id);
  return created === null ? 'check-email' : resendConfirmation(created.email);
}

export async function logIn(
  input: { email: string; password: string },
  headers = new Headers(),
): Promise<LoginOutcome> {
  try {
    await auth.api.signInEmail({ body: input, headers });
    return 'logged-in';
  } catch (error) {
    const code = error instanceof APIError ? error.body?.code : undefined;
    if (code === 'INVALID_EMAIL_OR_PASSWORD' || code === 'INVALID_EMAIL') {
      return 'wrong-credentials';
    }
    // Better Auth checks the password first, so this reveals nothing to a stranger.
    if (code !== 'EMAIL_NOT_VERIFIED') {
      throw error;
    }
    const sent = await resendConfirmation(input.email.toLowerCase());
    return sent === 'check-email' ? 'unconfirmed' : 'unconfirmed-email-not-sent';
  }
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
