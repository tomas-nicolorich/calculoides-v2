import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flat } from '../../test/flat.ts';
import {
  answered,
  breakTheSender,
  fixTheSender,
  invitationEmails,
  invited,
  listed,
  newAddress,
  newestLink,
  sha256,
  tokenSentTo,
  works,
} from '../../test/invitations.ts';
import { allAtOnce } from '../../test/locks.ts';
import { database } from '../database/database.ts';
import { attempts, invitations } from '../database/schema.ts';
import { invite, listInvitations, removeInvitation, resendInvitation } from './invitations.ts';
import { changeOwner } from './members.ts';

type Invited = Awaited<ReturnType<typeof invited>>;

const DAY = 24 * 60 * 60;

function at(time: string): void {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(time) });
}

/** Moves the clock on from where it is. */
function later(seconds: number): void {
  vi.setSystemTime(Date.now() + seconds * 1000);
}

/** Resends or removes the Group's one Invitation, as the Owner. */
function ownerDoes(
  action: typeof resendInvitation | typeof removeInvitation,
  { groupId, invitationId, people }: Invited,
) {
  return action(people.Owner.headers, { groupId, invitationId });
}

/** Invites one address to as many new Groups, one after another. */
async function invitedToGroups(times: number, email: string) {
  const answers: string[] = [];
  for (let sent = 0; sent < times; sent += 1) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- one after another is the point
    const group = await flat();
    // oxlint-disable-next-line eslint/no-await-in-loop -- one after another is the point
    const { outcome } = await invite(group.people.Owner.headers, {
      groupId: group.groupId,
      email,
    });
    answers.push(outcome);
  }
  return answers;
}

/** The answers to inviting that many new addresses to the Group. */
async function invitingNewAddresses(times: number, group: Awaited<ReturnType<typeof flat>>) {
  const answers: string[] = [];
  for (let sent = 0; sent < times; sent += 1) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- one after another is the point
    const { outcome } = await invite(group.people.Owner.headers, {
      groupId: group.groupId,
      email: newAddress(),
    });
    answers.push(outcome);
  }
  return answers;
}

function sentTimes(times: number): string[] {
  return Array.from({ length: times }, () => 'sent');
}

// The tests of a file share their Users, and so what each may still send.
beforeEach(async () => {
  await database.delete(attempts);
});

afterEach(() => {
  vi.useRealTimers();
  fixTheSender();
});

describe('inviting by email', () => {
  it('sends a link that names the Group and the sender, and lists the Invitation', async () => {
    const { groupId, people } = await flat();
    const email = newAddress();

    await expect(invite(people.Owner.headers, { groupId, email })).resolves.toStrictEqual({
      outcome: 'sent',
    });

    const sent = await invitationEmails(email);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toContain('Flat');
    expect(sent[0]).toContain('Olga Owner');
    await expect(newestLink(email)).resolves.toMatch(
      /^http:\/\/localhost:3000\/invitations\/[\w-]{43}$/u,
    );
    await expect(listInvitations(people.Owner.headers, groupId)).resolves.toMatchObject([
      { email, status: 'invited' },
    ]);
  });

  it('stores only a hash of the token in the link', async () => {
    const { email } = await invited();
    const token = await tokenSentTo(email);

    const rows = await database.select().from(invitations);

    expect(rows.map((row) => row.tokenHash)).toContain(sha256(token));
    expect(JSON.stringify(rows)).not.toContain(token);
  });
});

describe('inviting an email again, or a Member', () => {
  it('ignores capital letters and spaces, and stores the email in lowercase', async () => {
    const { groupId, people } = await flat();
    const email = newAddress();
    const invitation = { groupId, email: `  ${email.toUpperCase()} ` };

    await expect(invite(people.Owner.headers, invitation)).resolves.toStrictEqual({
      outcome: 'sent',
    });

    await expect(listInvitations(people.Owner.headers, groupId)).resolves.toMatchObject([
      { email },
    ]);
    await expect(invitationEmails(email)).resolves.toHaveLength(1);
  });

  it('offers to resend an unanswered Invitation, and sends nothing', async () => {
    const group = await invited();
    const { groupId, email, invitationId, people } = group;
    const before = await listed(group);

    await expect(
      invite(people.Owner.headers, { groupId, email: email.toUpperCase() }),
    ).resolves.toStrictEqual({ outcome: 'already-invited', invitationId });

    await expect(listed(group)).resolves.toStrictEqual(before);
    await expect(invitationEmails(email)).resolves.toHaveLength(1);
  });

  it("says who it is for a Member's email, and sends nothing", async () => {
    const { groupId, people } = await flat();
    const { email } = people.Member;
    const before = await invitationEmails(email);

    await expect(
      invite(people.Owner.headers, { groupId, email: email.toUpperCase() }),
    ).resolves.toStrictEqual({ outcome: 'already-member', name: 'Mel Member' });

    await expect(listInvitations(people.Owner.headers, groupId)).resolves.toStrictEqual([]);
    await expect(invitationEmails(email)).resolves.toStrictEqual(before);
  });

  it('invites a Former Member like anyone else', async () => {
    const { groupId, people } = await flat();

    await expect(
      invite(people.Owner.headers, { groupId, email: people['Former Member'].email }),
    ).resolves.toStrictEqual({ outcome: 'sent' });
  });

  it('refuses text that is not one email address', async () => {
    const { groupId, people } = await flat();

    for (const email of ['', 'nobody', 'a@b', 'a@b.com,c@d.com', 'Ada <ada@example.com>']) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- one after another
      await expect(invite(people.Owner.headers, { groupId, email })).resolves.toStrictEqual({
        outcome: 'invalid-email',
      });
    }

    await expect(listInvitations(people.Owner.headers, groupId)).resolves.toStrictEqual([]);
  });

  it('resends an expired Invitation, with a new link', async () => {
    at('2026-03-01T10:00:00Z');
    const group = await invited();
    const { groupId, email, invitationId, people } = group;
    const oldToken = await tokenSentTo(email);
    later(8 * DAY);

    await expect(invite(people.Owner.headers, { groupId, email })).resolves.toStrictEqual({
      outcome: 'sent',
    });

    await expect(listed(group)).resolves.toMatchObject([{ id: invitationId, status: 'invited' }]);
    await expect(tokenSentTo(email)).resolves.not.toBe(oldToken);
    await expect(works(oldToken)).resolves.toBe(false);
  });

  it('replaces a declined Invitation with a new one', async () => {
    const group = await invited();
    const { groupId, email, invitationId, people } = group;
    await answered(email, 'declined');

    await expect(invite(people.Owner.headers, { groupId, email })).resolves.toStrictEqual({
      outcome: 'sent',
    });

    const after = await listed(group);
    expect(after).toMatchObject([{ email, status: 'invited' }]);
    expect(after[0]?.id).not.toBe(invitationId);
  });

  it('creates one Invitation when it is sent twice at once', async () => {
    const group = await flat();
    const email = newAddress();
    const send = () => invite(group.people.Owner.headers, { groupId: group.groupId, email });

    const outcomes = await allAtOnce('invitations', [send, send]);

    const [only, ...others] = await listed(group);
    expect(others).toStrictEqual([]);
    expect(outcomes).toContainEqual({ outcome: 'sent' });
    expect(outcomes).toContainEqual({ outcome: 'already-invited', invitationId: only?.id });
    await expect(invitationEmails(email)).resolves.toHaveLength(1);
  });
});

describe('an Invitation', () => {
  it('expires 7 days after it was last sent', async () => {
    at('2026-03-01T10:00:00Z');
    const group = await invited();

    later(7 * DAY - 1);
    await expect(listed(group)).resolves.toMatchObject([
      { status: 'invited', expiresAt: new Date('2026-03-08T10:00:00Z') },
    ]);
    later(1);
    await expect(listed(group)).resolves.toMatchObject([{ status: 'expired' }]);
  });

  it('gets a new link and 7 more days when resent, and the old link is useless', async () => {
    at('2026-03-01T10:00:00Z');
    const group = await invited();
    const oldToken = await tokenSentTo(group.email);
    later(3 * DAY);

    await expect(ownerDoes(resendInvitation, group)).resolves.toStrictEqual({ outcome: 'sent' });

    const newToken = await tokenSentTo(group.email);
    await expect(works(oldToken)).resolves.toBe(false);
    await expect(works(newToken)).resolves.toBe(true);
    await expect(listed(group)).resolves.toMatchObject([
      { id: group.invitationId, status: 'invited', expiresAt: new Date('2026-03-11T10:00:00Z') },
    ]);
  });

  it('disappears when cancelled, and its link is useless at once', async () => {
    const group = await invited();
    const token = await tokenSentTo(group.email);

    await expect(ownerDoes(removeInvitation, group)).resolves.toStrictEqual({ outcome: 'done' });

    await expect(listed(group)).resolves.toStrictEqual([]);
    await expect(works(token)).resolves.toBe(false);
    await expect(invitationEmails(group.email)).resolves.toHaveLength(1);
  });

  it('can be resent or removed once expired', async () => {
    at('2026-03-01T10:00:00Z');
    const group = await invited();
    later(8 * DAY);

    await expect(ownerDoes(resendInvitation, group)).resolves.toStrictEqual({ outcome: 'sent' });
    later(8 * DAY);
    await expect(ownerDoes(removeInvitation, group)).resolves.toStrictEqual({ outcome: 'done' });
    await expect(listed(group)).resolves.toStrictEqual([]);
  });

  it('can only be removed once declined', async () => {
    const group = await invited();
    await answered(group.email, 'declined');

    await expect(listed(group)).resolves.toMatchObject([{ status: 'declined' }]);
    await expect(ownerDoes(resendInvitation, group)).resolves.toStrictEqual({ outcome: 'gone' });
    await expect(invitationEmails(group.email)).resolves.toHaveLength(1);
    await expect(ownerDoes(removeInvitation, group)).resolves.toStrictEqual({ outcome: 'done' });
    await expect(listed(group)).resolves.toStrictEqual([]);
  });

  it('leaves the list once accepted, and keeps its link', async () => {
    const group = await invited();
    const token = await tokenSentTo(group.email);
    await answered(group.email, 'accepted');

    await expect(listed(group)).resolves.toStrictEqual([]);
    await expect(ownerDoes(resendInvitation, group)).resolves.toStrictEqual({ outcome: 'gone' });
    await expect(ownerDoes(removeInvitation, group)).resolves.toStrictEqual({ outcome: 'gone' });
    await expect(works(token)).resolves.toBe(true);
  });

  it('can only be resent or removed in its own Group', async () => {
    const group = await invited();
    const elsewhere = await invited();
    const there = { ...elsewhere, invitationId: group.invitationId };

    await expect(ownerDoes(resendInvitation, there)).resolves.toStrictEqual({ outcome: 'gone' });
    await expect(ownerDoes(removeInvitation, there)).resolves.toStrictEqual({ outcome: 'gone' });
    await expect(
      ownerDoes(removeInvitation, { ...group, invitationId: 'not-a-uuid' }),
    ).resolves.toStrictEqual({ outcome: 'gone' });
    await expect(listed(group)).resolves.toHaveLength(1);
  });

  it('stays, marked as not sent, when its email fails', async () => {
    await breakTheSender();
    const group = await invited();

    await expect(listed(group)).resolves.toMatchObject([
      { email: group.email, status: 'not-sent' },
    ]);
    await expect(ownerDoes(resendInvitation, group)).resolves.toStrictEqual({
      outcome: 'email-not-sent',
    });

    fixTheSender();
    await expect(ownerDoes(resendInvitation, group)).resolves.toStrictEqual({ outcome: 'sent' });
    await expect(listed(group)).resolves.toMatchObject([{ status: 'invited' }]);
  });

  it('tells the sender that the email failed', async () => {
    const { groupId, people } = await flat();
    await breakTheSender();

    await expect(
      invite(people.Owner.headers, { groupId, email: newAddress() }),
    ).resolves.toStrictEqual({ outcome: 'email-not-sent' });
  });

  it('can be managed by a new Owner, who is then named as the sender', async () => {
    const { groupId, email, invitationId, people } = await invited();
    await changeOwner(people.Owner.headers, { groupId, memberId: people.Member.memberId });
    const chosen = { groupId, invitationId };

    await expect(listInvitations(people.Member.headers, groupId)).resolves.toHaveLength(1);
    await expect(resendInvitation(people.Member.headers, chosen)).resolves.toStrictEqual({
      outcome: 'sent',
    });

    const sent = await invitationEmails(email);
    expect(sent.at(-1)).toContain('Mel Member');
    await expect(
      database.select().from(invitations).where(eq(invitations.id, invitationId)),
    ).resolves.toMatchObject([{ sentBy: people.Member.userId }]);
    await expect(removeInvitation(people.Member.headers, chosen)).resolves.toStrictEqual({
      outcome: 'done',
    });
  });

  it('is not listed for a Member who is not the Owner', async () => {
    const { groupId, people } = await invited();

    await expect(listInvitations(people.Member.headers, groupId)).resolves.toBeNull();
  });
});

describe('Invitation emails', () => {
  it('are refused after 20 in an hour from one User, in all their Groups', async () => {
    at('2026-03-01T10:00:00Z');
    const first = await flat();
    const second = await flat();
    await expect(invitingNewAddresses(10, first)).resolves.toStrictEqual(sentTimes(10));
    await expect(invitingNewAddresses(10, second)).resolves.toStrictEqual(sentTimes(10));
    const email = newAddress();
    const oneMore = () => invite(second.people.Owner.headers, { groupId: second.groupId, email });

    await expect(oneMore()).resolves.toStrictEqual({ outcome: 'too-many-for-an-hour' });

    await expect(listed(second)).resolves.toHaveLength(10);
    await expect(invitationEmails(email)).resolves.toHaveLength(0);
    later(60 * 60);
    await expect(oneMore()).resolves.toStrictEqual({ outcome: 'sent' });
  });

  it('are refused after 5 in an hour to one address, from all Groups and senders', async () => {
    const group = await invited();
    const { groupId, email, people } = group;
    await expect(invitedToGroups(3, email)).resolves.toStrictEqual(sentTimes(3));
    // The fifth comes from another User.
    const other = await flat();
    await changeOwner(other.people.Owner.headers, {
      groupId: other.groupId,
      memberId: other.people.Member.memberId,
    });
    await expect(
      invite(other.people.Member.headers, { groupId: other.groupId, email }),
    ).resolves.toStrictEqual({ outcome: 'sent' });
    const token = await tokenSentTo(email);
    const before = await listInvitations(people.Owner.headers, groupId);

    // Resending counts like sending.
    await expect(ownerDoes(resendInvitation, group)).resolves.toStrictEqual({
      outcome: 'too-many-for-an-hour',
    });
    await expect(invitedToGroups(1, email)).resolves.toStrictEqual(['too-many-for-an-hour']);

    await expect(listInvitations(people.Owner.headers, groupId)).resolves.toStrictEqual(before);
    await expect(invitationEmails(email)).resolves.toHaveLength(5);
    await expect(works(token)).resolves.toBe(true);
  });

  it('count when they fail', async () => {
    await breakTheSender();

    await expect(invitedToGroups(6, newAddress())).resolves.toStrictEqual([
      ...Array.from({ length: 5 }, () => 'email-not-sent'),
      'too-many-for-an-hour',
    ]);
  });

  it('count only when one is sent', async () => {
    const { groupId, email, invitationId, people } = await invited();
    for (let tried = 0; tried < 6; tried += 1) {
      // Nothing to send: already invited, already a Member, and not the Owner.
      // oxlint-disable-next-line eslint/no-await-in-loop -- one after another is the point
      await invite(people.Owner.headers, { groupId, email });
      // oxlint-disable-next-line eslint/no-await-in-loop -- one after another is the point
      await invite(people.Owner.headers, { groupId, email: people.Member.email });
      // oxlint-disable-next-line eslint/no-await-in-loop -- one after another is the point
      await resendInvitation(people.Member.headers, { groupId, invitationId });
    }

    await expect(invitedToGroups(4, email)).resolves.toStrictEqual(sentTimes(4));
  });

  it('stay within the limit when they are sent at the same time', async () => {
    const email = newAddress();
    const groups = await Promise.all(Array.from({ length: 8 }, () => flat()));

    const answers = await Promise.all(
      groups.map(({ groupId, people }) => invite(people.Owner.headers, { groupId, email })),
    );

    expect(answers.filter(({ outcome }) => outcome === 'sent')).toHaveLength(5);
    await expect(invitationEmails(email)).resolves.toHaveLength(5);
  });
});
