// What this environment does with a rendered email: it sends it through Resend,
// saves it into a local folder, or writes it to the log. Nothing else in the app
// sends email.
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Resend } from 'resend';
import { readSettings } from '../settings/settings.ts';

const from = 'Calculoides <no-reply@calculoides.com>';

export interface Envelope {
  to: string;
  subject: string;
  /** The link the email exists for, if it has one, printed where the email isn't sent. */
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

/**
 * The rehearsal's email to anyone but the one address: it goes to the log, with
 * the link it exists for, and nowhere else.
 */
function writeToLog(email: Envelope): void {
  const link = email.link === undefined ? '' : ` | Link: ${email.link}`;
  process.stdout.write(
    `Email not sent, because only one address gets email here. To: ${email.to} | Subject: ${email.subject}${link}\n`,
  );
}

export async function deliver(email: Envelope, html: string): Promise<void> {
  const settings = readSettings().email;
  if (!('resendApiKey' in settings)) {
    await saveToOutbox(settings.outbox, email, html);
    return;
  }
  const { resendApiKey, recipients } = settings;
  if (recipients !== 'everyone' && email.to.toLowerCase() !== recipients.only) {
    writeToLog(email);
    return;
  }
  await sendThroughResend(resendApiKey, email, html);
}
