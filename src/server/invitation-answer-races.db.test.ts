// Answering an Invitation while something else happens to it or to its Group.
import { beforeEach, describe, expect, it } from 'vitest';
import { forgetAttempts, invitee, recordsOf } from '../../test/answers.ts';
import { tablesOf } from '../../test/full-group.ts';
import { invitationEmails, listed } from '../../test/invitations.ts';
import { blockWrites, untilWaiting } from '../../test/locks.ts';
import { deleteGroup, openGroup } from './groups.ts';
import { acceptInvitation, declineInvitation } from './invitation-answers.ts';
import { invite } from './invitations.ts';

/** An invited User and their Owner, and what each can do. */
async function bothSides() {
  const made = await invitee();
  const { address, headers, token, group } = made;
  const { groupId, invitationId, people } = group;
  return {
    ...made,
    accept: () => acceptInvitation(headers, { token, incomeCents: 100 }),
    acceptFromMyGroups: () => acceptInvitation(headers, { invitationId, incomeCents: 100 }),
    decline: () => declineInvitation(headers, { token }),
    inviteAgain: () => invite(people.Owner.headers, { groupId, email: address }),
    remove: () => deleteGroup(people.Owner.headers, { groupId }),
  };
}

/**
 * Holds `first` at its write to `table`, then starts `second`, which has to wait
 * for it, and lets both go on.
 */
async function oneThenTheOther<First, Second>(
  table: string,
  first: () => Promise<First>,
  second: () => Promise<Second>,
): Promise<[First, Second]> {
  const release = await blockWrites(table);
  try {
    const one = first();
    await untilWaiting(1);
    const other = second();
    await untilWaiting(2);
    await release();
    return await Promise.all([one, other]);
  } finally {
    // Again does nothing: only a failure leaves the table blocked here.
    await release();
  }
}

/** The usual four have three Member records and one month each. */
const notJoined = { members: 2, months: 3 };
const joinedOnce = { members: 3, months: 4 };

beforeEach(forgetAttempts);

describe('two answers at once', () => {
  it('join once when both accept', async () => {
    const { accept, acceptFromMyGroups, group } = await bothSides();
    const { groupId } = group;

    await expect(oneThenTheOther('members', accept, acceptFromMyGroups)).resolves.toStrictEqual([
      { outcome: 'joined', groupId },
      { outcome: 'joined', groupId },
    ]);

    await expect(recordsOf(groupId)).resolves.toStrictEqual(joinedOnce);
  });

  it('refuse the decline that comes after an accept', async () => {
    const { accept, decline, group } = await bothSides();

    const [, declined] = await oneThenTheOther('members', accept, decline);

    expect(declined).toStrictEqual({ outcome: 'gone' });
    await expect(recordsOf(group.groupId)).resolves.toStrictEqual(joinedOnce);
  });

  it('refuse the accept that comes after a decline', async () => {
    const { accept, decline, group } = await bothSides();

    await expect(oneThenTheOther('invitations', decline, accept)).resolves.toStrictEqual([
      { outcome: 'declined' },
      { outcome: 'gone' },
    ]);

    await expect(recordsOf(group.groupId)).resolves.toStrictEqual(notJoined);
  });
});

describe('an accept against a cancel', () => {
  it('leaves the Member when the accept is first', async () => {
    const { accept, cancel, group } = await bothSides();

    const [, cancelled] = await oneThenTheOther('members', accept, cancel);

    expect(cancelled).toStrictEqual({ outcome: 'gone' });
    await expect(recordsOf(group.groupId)).resolves.toStrictEqual(joinedOnce);
  });

  it('is refused when the cancel is first', async () => {
    const { accept, cancel, group, headers } = await bothSides();

    await expect(oneThenTheOther('invitations', cancel, accept)).resolves.toStrictEqual([
      { outcome: 'done' },
      { outcome: 'gone' },
    ]);

    await expect(recordsOf(group.groupId)).resolves.toStrictEqual(notJoined);
    await expect(openGroup(headers, group.groupId)).resolves.toBeNull();
  });
});

describe('an accept against a resend', () => {
  it('sends no new link when the accept is first', async () => {
    const { accept, resend, address, group } = await bothSides();
    const before = await invitationEmails(address);

    const [, resent] = await oneThenTheOther('members', accept, resend);

    expect(resent).toStrictEqual({ outcome: 'gone' });
    await expect(invitationEmails(address)).resolves.toStrictEqual(before);
    await expect(recordsOf(group.groupId)).resolves.toStrictEqual(joinedOnce);
  });

  it('refuses the old link when the resend is first', async () => {
    const { accept, resend, group } = await bothSides();

    await expect(oneThenTheOther('invitations', resend, accept)).resolves.toStrictEqual([
      { outcome: 'sent' },
      { outcome: 'gone' },
    ]);

    await expect(recordsOf(group.groupId)).resolves.toStrictEqual(notJoined);
    await expect(listed(group)).resolves.toMatchObject([{ status: 'invited' }]);
  });

  // My Groups names the Invitation, which a resend keeps.
  it('still joins from My Groups when the resend is first', async () => {
    const { acceptFromMyGroups, resend, group } = await bothSides();

    const [, accepted] = await oneThenTheOther('invitations', resend, acceptFromMyGroups);

    expect(accepted).toStrictEqual({ outcome: 'joined', groupId: group.groupId });
    await expect(recordsOf(group.groupId)).resolves.toStrictEqual(joinedOnce);
  });

  it('tells an Owner who invites again that they are a Member', async () => {
    const { accept, inviteAgain } = await bothSides();

    const [, again] = await oneThenTheOther('members', accept, inviteAgain);

    expect(again).toStrictEqual({ outcome: 'already-member', name: 'Ida Invited' });
  });
});

describe('an accept against deleting the Group', () => {
  it('is deleted with the Group when the accept is first', async () => {
    const { accept, remove, group } = await bothSides();

    const [joined, deleted] = await oneThenTheOther('members', accept, remove);

    expect([joined.outcome, deleted.outcome]).toStrictEqual(['joined', 'done']);
    await expect(tablesOf(group.groupId, 'something')).resolves.toStrictEqual([]);
  });

  it('is refused when the delete is first', async () => {
    const { accept, remove, group } = await bothSides();

    await expect(oneThenTheOther('expenses', remove, accept)).resolves.toStrictEqual([
      { outcome: 'done' },
      { outcome: 'gone' },
    ]);

    await expect(tablesOf(group.groupId, 'something')).resolves.toStrictEqual([]);
  });

  it('refuses a decline too', async () => {
    const { decline, remove } = await bothSides();

    await expect(oneThenTheOther('expenses', remove, decline)).resolves.toStrictEqual([
      { outcome: 'done' },
      { outcome: 'gone' },
    ]);
  });
});
