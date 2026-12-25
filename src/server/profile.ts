// What a logged-in User changes about their own account. Every function here
// checks the login itself.
import { APIError } from 'better-auth';
import { createEmailVerificationToken } from 'better-auth/api';
import { emailLeft, sendNewEmailLink } from '../email/send.tsx';
import { endLinks, holdingAccount, saveEmailChange } from './account-links.ts';
import { currentUser, loggedInUser } from './accounts.ts';
import { clearAttempts, countAttempt } from './attempts.ts';
import type { Count, TooMany } from './attempts.ts';
import { afterEmailChange, auth } from './auth.ts';
import { heldAnswer } from './background.ts';
import { keepsItsEmail } from './confirmed.ts';
import { isEmailAddress } from './input.ts';

/** How long Better Auth gives a link whose `expiresIn` is left out. */
const HOUR = 60 * 60;

export async function changeName(headers: Headers, name: string): Promise<void> {
  await loggedInUser(headers);
  const trimmed = name.trim();
  if (trimmed === '') {
    throw new Error('A User needs a name.');
  }
  await auth.api.updateUser({ body: { name: trimmed }, headers });
}

/**
 * Runs `work`, in which Better Auth checks the User's current password, and
 * limits how many wrong ones can be tried.
 */
async function withCurrentPassword(
  userId: string,
  work: () => Promise<void>,
): Promise<'right-password' | 'wrong-password' | TooMany> {
  const count: Count = { limit: 'wrongCurrentPasswordsFromUser', of: [userId] };
  // Counted as a wrong password until it turns out to be right.
  const attempt = await countAttempt(count);
  if (typeof attempt === 'string') {
    return attempt;
  }
  try {
    await work();
  } catch (error) {
    if (error instanceof APIError && error.body?.code === 'INVALID_PASSWORD') {
      return 'wrong-password';
    }
    throw error;
  }
  await attempt.takeBack();
  await clearAttempts(count);
  return 'right-password';
}

/**
 * Emails a link to the new address, which becomes the User's email only when the
 * link is opened. An address that has a confirmed account, or an unconfirmed
 * Member's, gets nothing, and the answer is the same. One that another
 * unconfirmed signup holds gets the link, which replaces that signup (see
 * auth.ts).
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
    const taken = await keepsItsEmail(newEmail);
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
  const left = await emailLeft(sendNewEmailLink({ to: newEmail, link }));
  return left ? 'check-email' : 'email-not-sent';
}

export async function changeEmail(
  headers: Headers,
  input: { email: string; currentPassword: string },
): Promise<'check-email' | 'email-not-sent' | 'same-email' | 'wrong-password' | TooMany> {
  const user = await loggedInUser(headers);
  const newEmail = input.email.trim().toLowerCase();
  if (!isEmailAddress(newEmail)) {
    throw new Error('That is not an email address.');
  }
  if (newEmail === user.email) {
    return 'same-email';
  }
  const { currentPassword } = input;
  const checked = await withCurrentPassword(user.id, async () => {
    await auth.api.verifyPassword({ body: { password: currentPassword }, headers });
  });
  if (checked !== 'right-password') {
    return checked;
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
  // Held, so that a taken address, which gets no email, doesn't answer sooner.
  return heldAnswer(sendChangeLink(headers, user, newEmail));
}

/** Logs out every other device, and gives this one a new login. */
export async function changePassword(
  headers: Headers,
  input: { currentPassword: string; newPassword: string },
): Promise<'changed' | 'wrong-password' | TooMany> {
  const user = await loggedInUser(headers);
  const checked = await withCurrentPassword(user.id, () =>
    holdingAccount(user.id, async () => {
      await auth.api.changePassword({ body: { ...input, revokeOtherSessions: true }, headers });
      await endLinks(user.id);
    }),
  );
  return checked === 'right-password' ? 'changed' : checked;
}
