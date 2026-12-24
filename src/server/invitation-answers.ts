// What an invited person sees and does: the page behind a link, and the answer.
// Opening a link never answers it.
import { and, asc, eq, gt, gte, isNull, notInArray, sql, type SQL } from 'drizzle-orm';
import { monthOf } from '../calendar/months.ts';
import { currentInstant, today } from '../calendar/today.ts';
import { database, type Transaction } from '../database/database.ts';
import { groups, invitations, members, periodMembers, periods, users } from '../database/schema.ts';
import { isStorableCents } from '../money/money.ts';
import { writeToPeriods } from '../periods/write.ts';
import { currentUser, signUpWithProvenEmail } from './accounts.ts';
import { isUuid } from './input.ts';
import { hashOf } from './invitation-emails.ts';

/** What a page shows of an Invitation that waits for an answer. */
interface Offer {
  groupName: string;
  /** Who sent the Invitation last. */
  inviter: string;
  /** The invited email. */
  email: string;
}

type Shown =
  /** Expired, cancelled, replaced or answered. It names nothing. */
  | { state: 'dead' }
  /** The visitor is a Member already. */
  | { state: 'joined'; groupId: string }
  | (Offer & { state: 'logged-out' })
  | (Offer & { state: 'other-email'; loggedInAs: string })
  | (Offer & { state: 'open'; invitationId: string });

/** Which Invitation: the one behind a link, or one the User saw on My Groups. */
export type Chosen = { token: string } | { invitationId: string };

const dead = { state: 'dead' } as const;
const gone = { outcome: 'gone' } as const;

/** Nothing for an ID that can't be one of the database's. */
function matching(chosen: Chosen): SQL | null {
  if ('token' in chosen) {
    return eq(invitations.tokenHash, hashOf(chosen.token));
  }
  return isUuid(chosen.invitationId) ? eq(invitations.id, chosen.invitationId) : null;
}

async function findInvitation(chosen: Chosen, reader: Transaction | typeof database = database) {
  const condition = matching(chosen);
  if (condition === null) {
    return null;
  }
  const [found] = await reader
    .select({
      id: invitations.id,
      groupId: invitations.groupId,
      groupName: groups.name,
      inviter: users.name,
      email: invitations.email,
      status: invitations.status,
      expiresAt: invitations.expiresAt,
    })
    .from(invitations)
    .innerJoin(groups, eq(groups.id, invitations.groupId))
    .innerJoin(users, eq(users.id, invitations.sentBy))
    .where(condition);
  return found ?? null;
}

function isWaiting(invitation: { status: string; expiresAt: Date }): boolean {
  return invitation.status === 'unanswered' && invitation.expiresAt > currentInstant();
}

async function isMember(
  groupId: string,
  userId: string,
  reader: Transaction | typeof database = database,
): Promise<boolean> {
  const current = and(
    eq(members.groupId, groupId),
    eq(members.userId, userId),
    isNull(members.leftAt),
  );
  return (await reader.$count(members, current)) > 0;
}

/** Who answers. Only a confirmed email can log in. */
async function answering(headers: Headers): Promise<{ id: string; email: string }> {
  const user = await currentUser(headers);
  if (user === null) {
    throw new Error('Not logged in.');
  }
  return user;
}

/** What an Invitation that was found shows to this visitor. */
async function shownTo(
  visitor: { id: string; email: string } | null,
  invitation: NonNullable<Awaited<ReturnType<typeof findInvitation>>>,
): Promise<Shown> {
  // Both emails are stored in lowercase, so capitals make no difference.
  const member = visitor !== null && (await isMember(invitation.groupId, visitor.id));
  const { id, groupId, groupName, inviter, email, status } = invitation;
  if (status === 'accepted') {
    return member ? { state: 'joined', groupId } : dead;
  }
  if (!isWaiting(invitation)) {
    return dead;
  }
  const offer = { groupName, inviter, email };
  if (visitor === null) {
    return { state: 'logged-out', ...offer };
  }
  if (visitor.email !== email) {
    return { state: 'other-email', loggedInAs: visitor.email, ...offer };
  }
  return member ? { state: 'joined', groupId } : { state: 'open', invitationId: id, ...offer };
}

/** What the page behind a link shows to this visitor. */
export async function openInvitationLink(headers: Headers, token: string): Promise<Shown> {
  const invitation = await findInvitation({ token });
  return invitation === null ? dead : shownTo(await currentUser(headers), invitation);
}

/**
 * The same for an Invitation from My Groups, which only its own User is shown.
 * To anyone else it is as dead as one that doesn't exist.
 */
export async function openReceivedInvitation(
  headers: Headers,
  invitationId: string,
): Promise<Shown> {
  const user = await answering(headers);
  const invitation = await findInvitation({ invitationId });
  return invitation?.email === user.email ? shownTo(user, invitation) : dead;
}

/** The Invitations that wait for this User's email, oldest first. */
export async function receivedInvitations(
  headers: Headers,
): Promise<{ id: string; groupName: string; inviter: string }[]> {
  const user = await answering(headers);
  const alreadyIn = database
    .select({ groupId: members.groupId })
    .from(members)
    .where(and(eq(members.userId, user.id), isNull(members.leftAt)));
  return database
    .select({ id: invitations.id, groupName: groups.name, inviter: users.name })
    .from(invitations)
    .innerJoin(groups, eq(groups.id, invitations.groupId))
    .innerJoin(users, eq(users.id, invitations.sentBy))
    .where(
      and(
        eq(invitations.email, user.email),
        eq(invitations.status, 'unanswered'),
        gt(invitations.expiresAt, currentInstant()),
        notInArray(invitations.groupId, alreadyIn),
      ),
    )
    .orderBy(asc(invitations.createdAt), asc(invitations.id));
}

/**
 * Signs up through a link, which proves that the invited inbox is theirs: the
 * account is for the Invitation's email and no other.
 */
export async function signUpByInvitation(
  headers: Headers,
  { token, name, password }: { token: string; name: string; password: string },
): Promise<Awaited<ReturnType<typeof signUpWithProvenEmail>> | 'link-dead'> {
  const invitation = await findInvitation({ token });
  if (invitation === null || !isWaiting(invitation)) {
    return 'link-dead';
  }
  return signUpWithProvenEmail({ name, email: invitation.email, password }, headers);
}

/**
 * A new Member, or a Former Member who continues their old record and restarts
 * their Tenure, with their income in every month from `month` on. The months
 * they were away stay without them.
 */
async function joinAsMember(
  transaction: Transaction,
  {
    groupId,
    userId,
    month,
    incomeCents,
  }: { groupId: string; userId: string; month: string; incomeCents: number },
): Promise<void> {
  // A User has one row per Group, so the one a Former Member left behind is theirs.
  const [member] = await transaction
    .insert(members)
    .values({ groupId, userId })
    .onConflictDoUpdate({
      target: [members.groupId, members.userId],
      set: { leftAt: null, joinedAt: sql`now()` },
    })
    .returning({ id: members.id });
  if (member === undefined) {
    throw new Error('The new Member was not saved.');
  }
  const counted = await transaction
    .select({ month: periods.month })
    .from(periods)
    .where(
      and(eq(periods.groupId, groupId), gte(periods.month, month), isNull(periods.archivedAt)),
    );
  await transaction
    .insert(periodMembers)
    .values(
      counted.map((period) => ({ groupId, month: period.month, memberId: member.id, incomeCents })),
    )
    // Rejoining in the month they left: it counts them already, and a different
    // income is a change like any other.
    .onConflictDoUpdate({
      target: [periodMembers.groupId, periodMembers.month, periodMembers.memberId],
      set: { incomeCents },
    });
}

/**
 * Joins the Group with a monthly income. `gone` when the Invitation isn't this
 * User's to answer, or no longer waits. Trying again after joining answers the
 * same, without touching the income.
 */
export async function acceptInvitation(
  headers: Headers,
  { incomeCents, ...chosen }: Chosen & { incomeCents: number },
): Promise<{ outcome: 'joined'; groupId: string } | typeof gone> {
  const user = await answering(headers);
  if (!isStorableCents(incomeCents)) {
    throw new Error('An income is a whole number of cents, 0 or more.');
  }
  // The email of an Invitation never changes, so it is safe to check it first.
  const invitation = await findInvitation(chosen);
  if (invitation?.email !== user.email) {
    return gone;
  }
  const { groupId } = invitation;
  const day = today();
  const joined = { outcome: 'joined', groupId } as const;
  const written = await writeToPeriods(groupId, [day], async (transaction) => {
    // Read again: it may have been answered, cancelled or resent meanwhile.
    const held = await findInvitation(chosen, transaction);
    if (held === null) {
      return gone;
    }
    const member = await isMember(groupId, user.id, transaction);
    if (held.status === 'accepted') {
      return member ? joined : gone;
    }
    if (!isWaiting(held)) {
      return gone;
    }
    if (!member) {
      const month = monthOf(day);
      await joinAsMember(transaction, { groupId, userId: user.id, month, incomeCents });
    }
    await transaction
      .update(invitations)
      .set({ status: 'accepted' })
      .where(eq(invitations.id, held.id));
    return joined;
  });
  // A Group without the current month has been deleted.
  if (written.outcome === 'missing') {
    return gone;
  }
  if (written.outcome !== 'written') {
    throw new Error(`No Member can join a month that is ${written.outcome}.`);
  }
  return written.result;
}

/** Declines an Invitation. An accepted one can't be declined. */
export async function declineInvitation(
  headers: Headers,
  chosen: Chosen,
): Promise<{ outcome: 'declined' } | typeof gone> {
  const user = await answering(headers);
  const invitation = await findInvitation(chosen);
  if (invitation?.email !== user.email) {
    return gone;
  }
  return database.transaction(async (transaction) => {
    // As every change to a Group does (see change-group.ts), but by someone who
    // isn't a Member. A statement of its own, so that the next one sees what was
    // changed while it waited.
    await transaction
      .select({ id: groups.id })
      .from(groups)
      .where(eq(groups.id, invitation.groupId))
      .for('no key update');
    const held = await findInvitation(chosen, transaction);
    // Trying again after declining answers the same.
    if (held?.status !== 'declined') {
      if (held === null || !isWaiting(held)) {
        return gone;
      }
      await transaction
        .update(invitations)
        .set({ status: 'declined' })
        .where(eq(invitations.id, held.id));
    }
    return { outcome: 'declined' } as const;
  });
}
