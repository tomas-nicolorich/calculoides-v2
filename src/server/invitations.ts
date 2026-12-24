// The Owner's Invitations: who was invited by email, and where each one stands.
// Every function checks the login itself, and asks the permissions module what
// the User may do.
import { and, desc, eq, isNull, ne } from 'drizzle-orm';
import { currentInstant } from '../calendar/today.ts';
import { database, type Transaction } from '../database/database.ts';
import { groups, invitations, members, users } from '../database/schema.ts';
import { changeGroup, type Refusal } from '../permissions/change-group.ts';
import { may, type Actor } from '../permissions/permissions.ts';
import { signedInUserId } from './groups.ts';
import { isUuid } from './input.ts';
import {
  newLink,
  saveAndSend,
  type Letter,
  type Saved,
  type SendOutcome,
} from './invitation-emails.ts';

interface ListedInvitation {
  id: string;
  email: string;
  /** `not-sent`: the newest email failed, so nobody has a link that works. */
  status: 'invited' | 'not-sent' | 'expired' | 'declined';
  expiresAt: Date;
}

// One address, without the characters that would make it several, or a name too.
const oneAddress = /^[^\s@,;:<>()[\]"\\]+@[^\s@,;:<>()[\]"\\]+\.[^\s@,;:<>()[\]"\\]+$/u;
const longestAddress = 254;

async function letterFor(
  transaction: Transaction,
  { groupId, userId, to, token }: { groupId: string; userId: string; to: string; token: string },
): Promise<Letter> {
  const [names] = await transaction
    .select({ groupName: groups.name, inviter: users.name })
    .from(groups)
    .innerJoin(users, eq(users.id, userId))
    .where(eq(groups.id, groupId));
  return { to, token, groupName: names?.groupName ?? '', inviter: names?.inviter ?? '' };
}

/** The name of the current Member with this email, if there is one. */
async function memberNamed(
  transaction: Transaction,
  groupId: string,
  email: string,
): Promise<string | null> {
  const [member] = await transaction
    .select({ name: users.name })
    .from(members)
    .innerJoin(users, eq(users.id, members.userId))
    .where(and(eq(members.groupId, groupId), eq(users.email, email), isNull(members.leftAt)));
  return member?.name ?? null;
}

type NotInvited =
  | { outcome: 'already-member'; name: string }
  | { outcome: 'already-invited'; invitationId: string };

/** Saves what inviting an email changes, and says what is left to send. */
async function saveInvitation(
  transaction: Transaction,
  { groupId, userId, email }: { groupId: string; userId: string; email: string },
): Promise<Saved | NotInvited> {
  const name = await memberNamed(transaction, groupId, email);
  if (name !== null) {
    return { outcome: 'already-member', name };
  }
  // Accepted Invitations stay, so that their links lead to the Group.
  const [existing] = await transaction
    .select()
    .from(invitations)
    .where(
      and(
        eq(invitations.groupId, groupId),
        eq(invitations.email, email),
        ne(invitations.status, 'accepted'),
      ),
    );
  const unanswered = existing?.status === 'unanswered';
  if (unanswered && existing.expiresAt > currentInstant()) {
    return { outcome: 'already-invited', invitationId: existing.id };
  }
  const { token, saved } = newLink(userId);
  if (unanswered) {
    await transaction.update(invitations).set(saved).where(eq(invitations.id, existing.id));
  } else {
    // A declined one makes way for the new one.
    if (existing !== undefined) {
      await transaction.delete(invitations).where(eq(invitations.id, existing.id));
    }
    await transaction.insert(invitations).values({ ...saved, groupId, email });
  }
  const letter = await letterFor(transaction, { groupId, userId, to: email, token });
  return { outcome: 'saved', letter };
}

/**
 * Invites someone to the Group by email, with a link that lasts 7 days. An
 * expired Invitation to that email is resent, and a declined one replaced.
 */
export async function invite(
  headers: Headers,
  input: { groupId: string; email: string },
): Promise<{ outcome: SendOutcome | 'invalid-email' } | NotInvited | Refusal> {
  const userId = await signedInUserId(headers);
  const { groupId } = input;
  const email = input.email.trim().toLowerCase();
  if (!isUuid(groupId)) {
    return { outcome: 'refused', role: null };
  }
  if (email.length > longestAddress || !oneAddress.test(email)) {
    return { outcome: 'invalid-email' };
  }
  return saveAndSend({ userId, to: email }, () =>
    changeGroup({ groupId, userId, action: 'manage-invitations' }, (transaction) =>
      saveInvitation(transaction, { groupId, userId, email }),
    ),
  );
}

/** Gives an unanswered Invitation a new link, and says what is left to send. */
async function renewInvitation(
  transaction: Transaction,
  { groupId, userId, invitationId }: { groupId: string; userId: string; invitationId: string },
): Promise<Saved | { outcome: 'gone' }> {
  const { token, saved } = newLink(userId);
  const [renewed] = await transaction
    .update(invitations)
    .set(saved)
    .where(
      and(
        eq(invitations.id, invitationId),
        eq(invitations.groupId, groupId),
        eq(invitations.status, 'unanswered'),
      ),
    )
    .returning({ email: invitations.email });
  if (renewed === undefined) {
    return { outcome: 'gone' };
  }
  const letter = await letterFor(transaction, { groupId, userId, to: renewed.email, token });
  return { outcome: 'saved', letter };
}

/** Sends an unanswered or expired Invitation again, with a new link and 7 more days. */
export async function resendInvitation(
  headers: Headers,
  { groupId, invitationId }: { groupId: string; invitationId: string },
): Promise<{ outcome: SendOutcome | 'gone' } | Refusal> {
  const userId = await signedInUserId(headers);
  if (!isUuid(groupId)) {
    return { outcome: 'refused', role: null };
  }
  const forManager = { groupId, userId, action: 'manage-invitations' } as const;
  // The address has to be known to count the email. It never changes.
  const [invitation] = isUuid(invitationId)
    ? await database
        .select({ to: invitations.email })
        .from(invitations)
        .where(and(eq(invitations.id, invitationId), eq(invitations.groupId, groupId)))
    : [];
  if (invitation === undefined) {
    return changeGroup(forManager, () => Promise.resolve({ outcome: 'gone' } as const));
  }
  return saveAndSend({ userId, to: invitation.to }, () =>
    changeGroup(forManager, (transaction) =>
      renewInvitation(transaction, { groupId, userId, invitationId }),
    ),
  );
}

/**
 * Cancels an unanswered Invitation, or takes an expired or declined one off the
 * list. Either way its link stops working at once, and nobody is emailed.
 */
export async function removeInvitation(
  headers: Headers,
  { groupId, invitationId }: { groupId: string; invitationId: string },
): Promise<{ outcome: 'done' | 'gone' } | Refusal> {
  const userId = await signedInUserId(headers);
  if (!isUuid(groupId)) {
    return { outcome: 'refused', role: null };
  }
  if (!isUuid(invitationId)) {
    return { outcome: 'gone' };
  }
  return changeGroup({ groupId, userId, action: 'manage-invitations' }, async (transaction) => {
    const removed = await transaction
      .delete(invitations)
      .where(
        and(
          eq(invitations.id, invitationId),
          eq(invitations.groupId, groupId),
          ne(invitations.status, 'accepted'),
        ),
      )
      .returning({ id: invitations.id });
    return { outcome: removed.length === 0 ? 'gone' : 'done' } as const;
  });
}

function statusOf(invitation: {
  status: 'unanswered' | 'accepted' | 'declined';
  expiresAt: Date;
  emailFailed: boolean;
}): ListedInvitation['status'] {
  if (invitation.status === 'declined') {
    return 'declined';
  }
  if (invitation.expiresAt <= currentInstant()) {
    return 'expired';
  }
  return invitation.emailFailed ? 'not-sent' : 'invited';
}

/** The Group's Invitations, newest first, or nothing if the User may not see them. */
export async function listInvitations(
  headers: Headers,
  groupId: string,
): Promise<ListedInvitation[] | null> {
  const userId = await signedInUserId(headers);
  if (!isUuid(groupId)) {
    return null;
  }
  const [self] = await database
    .select({ memberId: members.id, isOwner: members.isOwner })
    .from(members)
    .where(and(eq(members.groupId, groupId), eq(members.userId, userId), isNull(members.leftAt)));
  const actor: Actor | null =
    self === undefined
      ? null
      : { memberId: self.memberId, role: self.isOwner ? 'owner' : 'member' };
  if (!may(actor, 'manage-invitations')) {
    return null;
  }
  const rows = await database
    .select()
    .from(invitations)
    // Accepted ones stay in the database, but not in the list.
    .where(and(eq(invitations.groupId, groupId), ne(invitations.status, 'accepted')))
    .orderBy(desc(invitations.createdAt), desc(invitations.id));
  return rows.map((row) => ({
    id: row.id,
    email: row.email,
    status: statusOf(row),
    expiresAt: row.expiresAt,
  }));
}
