// How a rendered email leaves in this environment: through Resend, or into a
// local folder.
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Resend } from 'resend';
import { readSettings } from '../settings/settings.ts';

const from = 'Calculoides <no-reply@calculoides.com>';

export interface Envelope {
  to: string;
  subject: string;
  /** The link the email exists for, if it has one, printed in the terminal locally. */
  link?: string;
}

async function sendThroughResend(apiKey: string, email: Envelope, html: string): Promise<void> {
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

async function saveToOutbox(outbox: string, email: Envelope, html: string): Promise<void> {
  await mkdir(outbox, { recursive: true });
  const recipient = email.to.replaceAll(/[^a-z0-9@._+-]/giu, '_');
  const file = resolve(outbox, `${recipient}-${randomUUID()}.html`);
  await writeFile(file, html);
  const link = email.link === undefined ? '' : `  Link: ${email.link}\n`;
  process.stdout.write(`\nEmail to ${email.to}: ${email.subject}\n${link}  Saved: ${file}\n\n`);
}

export async function deliver(email: Envelope, html: string): Promise<void> {
  const settings = readSettings().email;
  await ('resendApiKey' in settings
    ? sendThroughResend(settings.resendApiKey, email, html)
    : saveToOutbox(settings.outbox, email, html));
}
