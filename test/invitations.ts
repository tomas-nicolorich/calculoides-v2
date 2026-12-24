// What database tests of Invitations share. Import it only from them: it loads
// the app, which reads its settings on import.
import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { eq } from 'drizzle-orm';
import { vi } from 'vitest';
import { database } from '../src/database/database.ts';
import { invitations } from '../src/database/schema.ts';
import { invite, listInvitations } from '../src/server/invitations.ts';
import { readSettings } from '../src/settings/settings.ts';
import { flat } from './flat.ts';
import { emailsTo, invitationLinkSentTo } from './outbox.ts';

/** The folder that test/database-setup.ts set up for this file. */
function outboxFolder(): string {
  const { email } = readSettings();
  if (!('outbox' in email)) {
    throw new Error('Tests save their emails to a folder.');
  }
  return email.outbox;
}

export const outbox = outboxFolder();

let addresses = 0;

/** An address that no other test of the file invites. */
export function newAddress(): string {
  addresses += 1;
  return `guest-${addresses}@example.com`;
}

export function invitationEmails(address: string): Promise<string[]> {
  return emailsTo(outbox, address);
}

export function newestLink(address: string): Promise<string> {
  return invitationLinkSentTo(outbox, address);
}

/** The secret part of the newest link sent to an address. */
export async function tokenSentTo(address: string): Promise<string> {
  const link = await newestLink(address);
  return new URL(link).pathname.split('/').at(-1) ?? '';
}

/** What a column would hold that hashes the token, worked out here by hand. */
export function sha256(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** Whether the link with this token still has an Invitation behind it. */
export async function works(token: string): Promise<boolean> {
  const found = await database
    .select()
    .from(invitations)
    .where(eq(invitations.tokenHash, sha256(token)));
  return found.length === 1;
}

/** What the Owner's list holds. */
export async function listed({ groupId, people }: Awaited<ReturnType<typeof flat>>) {
  return (await listInvitations(people.Owner.headers, groupId)) ?? [];
}

/** A Group of the usual four, with one address invited to it. */
export async function invited(email = newAddress()) {
  const group = await flat();
  await invite(group.people.Owner.headers, { groupId: group.groupId, email });
  const [only] = await listed(group);
  return { ...group, email, invitationId: only?.id ?? '' };
}

/**
 * Answers the Invitations to an email without its User, for tests of what the
 * Owner sees. `server/invitation-answers.ts` is what answers in the app.
 */
export async function answered(email: string, status: 'accepted' | 'declined'): Promise<void> {
  await database.update(invitations).set({ status }).where(eq(invitations.email, email));
}

/** Makes the local sender fail: a folder can't be made inside a file. */
export async function breakTheSender(): Promise<void> {
  vi.spyOn(process.stderr, 'write').mockReturnValue(true);
  const file = `${outbox}/not-a-folder`;
  await writeFile(file, '');
  vi.stubEnv('EMAIL_OUTBOX', `${file}/emails`);
}

export function fixTheSender(): void {
  vi.stubEnv('EMAIL_OUTBOX', outbox);
}
