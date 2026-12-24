// What a logged-in User changes about their own account. Every function here
// checks the login itself.
import { APIError } from 'better-auth';
import { createEmailVerificationToken } from 'better-auth/api';
import { EmailNotSentError, sendNewEmailLink } from '../email/send.tsx';
import { endLinks, holdingAccount, saveEmailChange } from './account-links.ts';
import { atLeast, currentUser } from './accounts.ts';
import { clearAttempts, countAttempt } from './attempts.ts';
import type { Count, Refusal } from './attempts.ts';
import { afterEmailChange, auth } from './auth.ts';

/**
 * A request for a new email answers no sooner than this, as Better Auth holds
 * its own confirmation emails, so that a taken address, which gets no email,
 * doesn't answer sooner than a free one.
 */
const QUICKEST_ANSWER_MS = 500;
/** How long Better Auth gives a link whose `expiresIn` is left out. */
const HOUR = 60 * 60;
const emailAddress = /^[^\s@,;<>()"]+@[^\s@,;<>()"]+\.[^\s@,;<>()"]+$/u;

async function loggedInUser(headers: Headers): Promise<{ id: string; email: string }> {
  const user = await currentUser(headers);
  if (user === null) {
    throw new Error('Not logged in.');
  }
  return user;
}

export async function changeName(headers: Headers, name: string): Promise<void> {
  await loggedInUser(headers);
  const trimmed = name.trim();
  if (trimmed === '') {
    throw new Error('A User needs a name.');
  }
  await auth.api.updateUser({ body: { name: trimmed }, headers });
}

/**
 * Emails a link to the new address, which becomes the User's email only when the
 * link is opened. An address that has an account gets nothing, and the answer
 * is the same.
 */
async function sendChangeLink(
  headers: Headers,
  user: { id: string; email: string },
  newEmail: string,
): Promise<'check-email' | 'email-not-sent'> {
  const context = await auth.$context;
  const expiresIn = context.options.emailVerification?.expiresIn ?? HOUR;
  // Better Auth's own link for this, made here: its "change email" endpoint only
  // logs a failed send, and the screen has to say it.
  const token = await createEmailVerificationToken(
    context.secret,
    user.email,
    newEmail,
    expiresIn,
    { userId: user.id, requestType: 'change-email-verification' },
  );
  // A taken address does all of this but the saving, so that neither is slower
  // while the account is busy.
  const saved = await holdingAccount(user.id, async () => {
    // A password reset may have logged this device out since the request came.
    // The answer stays the same, which a taken address would give too.
    const loggedOut = (await currentUser(headers)) === null;
    const taken = (await context.internalAdapter.findUserByEmail(newEmail)) !== null;
    if (loggedOut || taken) {
      return false;
    }
    await saveEmailChange(user.id, token, expiresIn);
    return true;
  });
  if (!saved) {
    return 'check-email';
  }
  const landing = encodeURIComponent(afterEmailChange);
  const link = `${context.baseURL}/verify-email?token=${token}&callbackURL=${landing}`;
  try {
    await sendNewEmailLink({ to: newEmail, link });
  } catch (error) {
    if (error instanceof EmailNotSentError) {
      return 'email-not-sent';
    }
    throw error;
  }
  return 'check-email';
}

export async function changeEmail(
  headers: Headers,
  email: string,
): Promise<'check-email' | 'email-not-sent' | 'same-email' | Refusal> {
  const user = await loggedInUser(headers);
  const newEmail = email.trim().toLowerCase();
  if (!emailAddress.test(newEmail)) {
    throw new Error('That is not an email address.');
  }
  if (newEmail === user.email) {
    return 'same-email';
  }
  // Counted before looking whether the address is taken, so that both answer
  // alike. The address has a count of its own, so that nobody can flood a
  // stranger's inbox from many accounts.
  const attempt = await countAttempt(
    { limit: 'emailChangesByUser', of: [user.id] },
    { limit: 'emailChangesToAddress', of: [newEmail] },
  );
  if (typeof attempt === 'string') {
    return attempt;
  }
  return atLeast(QUICKEST_ANSWER_MS, sendChangeLink(headers, user, newEmail));
}

/** Logs out every other device, and gives this one a new login. */
export async function changePassword(
  headers: Headers,
  input: { currentPassword: string; newPassword: string },
): Promise<'changed' | 'wrong-password' | Refusal> {
  const user = await loggedInUser(headers);
  const count: Count = { limit: 'wrongCurrentPasswordsFromUser', of: [user.id] };
  // Counted as a wrong password until it turns out to be right.
  const attempt = await countAttempt(count);
  if (typeof attempt === 'string') {
    return attempt;
  }
  const changed = await holdingAccount(user.id, async () => {
    try {
      await auth.api.changePassword({ body: { ...input, revokeOtherSessions: true }, headers });
    } catch (error) {
      if (error instanceof APIError && error.body?.code === 'INVALID_PASSWORD') {
        return false;
      }
      throw error;
    }
    await endLinks(user.id);
    return true;
  });
  if (!changed) {
    return 'wrong-password';
  }
  await attempt.takeBack();
  await clearAttempts(count);
  return 'changed';
}
