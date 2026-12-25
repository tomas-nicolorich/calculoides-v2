import type { ReactElement } from 'react';
import { render } from 'react-email';
import { deliver } from './deliver.ts';
import type { Envelope } from './deliver.ts';
import AccountExists from './templates/account-exists.tsx';
import ConfirmEmail from './templates/confirm-email.tsx';
import ConfirmNewEmail from './templates/confirm-new-email.tsx';
import EmailChanged from './templates/email-changed.tsx';
import Invitation from './templates/invitation.tsx';
import ResetPassword from './templates/reset-password.tsx';

interface Email extends Envelope {
  content: ReactElement;
}

/** `deliver` failed on an email. The reason is in the log. */
class EmailNotSentError extends Error {
  override name = 'EmailNotSentError';
}

/**
 * Waits for an email, and says whether it left. "Left" means that `deliver` did
 * what this environment does with an email, so it is also true for one that only
 * went to the folder or the log: the app then behaves as if it had been sent. A
 * failure is logged by then, and is an outcome. Anything else that goes wrong is
 * thrown.
 */
export async function emailLeft(sending: Promise<unknown>): Promise<boolean> {
  try {
    await sending;
    return true;
  } catch (error) {
    if (error instanceof EmailNotSentError) {
      return false;
    }
    throw error;
  }
}

/** Sends one email the way this environment does, and logs a failure before passing it on. */
async function send(email: Email): Promise<void> {
  try {
    await deliver(email, await render(email.content));
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    process.stderr.write(`Could not send the "${email.subject}" email: ${reason}\n`);
    throw new EmailNotSentError(reason, { cause: error });
  }
}

export function sendConfirmationEmail({ to, link }: { to: string; link: string }): Promise<void> {
  return send({ to, link, subject: 'Confirm your email', content: <ConfirmEmail link={link} /> });
}

export function sendNewEmailLink({ to, link }: { to: string; link: string }): Promise<void> {
  const content = <ConfirmNewEmail link={link} />;
  return send({ to, link, subject: 'Confirm your new email', content });
}

export function sendEmailChangedNotice({
  to,
  newEmail,
}: {
  to: string;
  newEmail: string;
}): Promise<void> {
  const content = <EmailChanged newEmail={newEmail} />;
  return send({ to, subject: 'Your email was changed', content });
}

export function sendAccountExistsEmail({
  to,
  loginLink,
  resetLink,
}: {
  to: string;
  loginLink: string;
  resetLink: string;
}): Promise<void> {
  return send({
    to,
    link: loginLink,
    subject: 'You already have an account',
    content: <AccountExists loginLink={loginLink} resetLink={resetLink} />,
  });
}

export function sendResetPasswordEmail({ to, link }: { to: string; link: string }): Promise<void> {
  return send({ to, link, subject: 'Reset your password', content: <ResetPassword link={link} /> });
}

export function sendInvitationEmail({
  to,
  link,
  groupName,
  inviter,
}: {
  to: string;
  link: string;
  groupName: string;
  inviter: string;
}): Promise<void> {
  // The subject is logged when sending fails, so it holds no names.
  return send({
    to,
    link,
    subject: 'Your Invitation to a Calculoides Group',
    content: <Invitation link={link} groupName={groupName} inviter={inviter} />,
  });
}
