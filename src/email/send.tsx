import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { ReactElement } from 'react';
import { render } from 'react-email';
import { Resend } from 'resend';
import { readSettings } from '../settings/settings.ts';
import ConfirmEmail from './templates/confirm-email.tsx';
import ConfirmNewEmail from './templates/confirm-new-email.tsx';
import EmailChanged from './templates/email-changed.tsx';

const from = 'Calculoides <no-reply@calculoides.com>';

interface Email {
  to: string;
  subject: string;
  /** The link the email exists for, if it has one, printed in the terminal locally. */
  link?: string;
  content: ReactElement;
}

async function sendThroughResend(apiKey: string, email: Email, html: string): Promise<void> {
  const { error } = await new Resend(apiKey).emails.send({
    from,
    to: email.to,
    subject: email.subject,
    html,
  });
  // The client reports a refusal in its result instead of throwing.
  if (error !== null) {
    throw new Error(`Resend refused it: ${error.message}`);
  }
}

async function saveToOutbox(outbox: string, email: Email, html: string): Promise<void> {
  await mkdir(outbox, { recursive: true });
  const recipient = email.to.replaceAll(/[^a-z0-9@._+-]/giu, '_');
  const file = resolve(outbox, `${recipient}-${randomUUID()}.html`);
  await writeFile(file, html);
  const link = email.link === undefined ? '' : `  Link: ${email.link}\n`;
  process.stdout.write(`\nEmail to ${email.to}: ${email.subject}\n${link}  Saved: ${file}\n\n`);
}

/** An email that did not leave. The reason is in the log. */
export class EmailNotSentError extends Error {
  override name = 'EmailNotSentError';
}

/** Sends one email the way this environment does, and logs a failure before passing it on. */
async function send(email: Email): Promise<void> {
  try {
    const settings = readSettings().email;
    const html = await render(email.content);
    await ('resendApiKey' in settings
      ? sendThroughResend(settings.resendApiKey, email, html)
      : saveToOutbox(settings.outbox, email, html));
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
