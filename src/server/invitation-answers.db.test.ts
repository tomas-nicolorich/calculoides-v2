// The link page and the answers to an Invitation: what each visitor is shown, and
// who can join or decline.
import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { forgetAttempts, incomesOf, invitedAgain, invitee, linkFor } from '../../test/answers.ts';
import { periodOf } from '../../test/groups.ts';
import { answered, invited, listed, newAddress, tokenSentTo } from '../../test/invitations.ts';
import { signedIn } from '../../test/users.ts';
import { createGroup, openGroup } from './groups.ts';
import {
  acceptInvitation,
  declineInvitation,
  openInvitationLink,
  openReceivedInvitation,
  receivedInvitations,
} from './invitation-answers.ts';
import { invite, resendInvitation } from './invitations.ts';
import { changeOwner } from './members.ts';

const loggedOut = new Headers();
const dead = { state: 'dead' };
const gone = { outcome: 'gone' };

/** What the link shows someone logged out, and then each of `visitors`. */
function shownFor(token: string, ...visitors: Headers[]) {
  return Promise.all([loggedOut, ...visitors].map((headers) => openInvitationLink(headers, token)));
}

/** A User who joined, and who then gets a second Invitation. */
async function memberInvited() {
  const { headers, token, group, address } = await invitee();
  await acceptInvitation(headers, { token, incomeCents: 100 });
  return { headers, groupId: group.groupId, second: await invitedAgain(address, group) };
}

beforeEach(forgetAttempts);

afterEach(() => {
  vi.useRealTimers();
});

describe('opening a link', () => {
  it('shows someone logged out the Group, the sender and the invited email', async () => {
    const { email } = await invited();

    await expect(openInvitationLink(loggedOut, await tokenSentTo(email))).resolves.toStrictEqual({
      state: 'logged-out',
      groupName: 'Flat',
      inviter: 'Olga Owner',
      email,
    });
  });

  it('names whoever sent the Invitation last', async () => {
    const { groupId, invitationId, email, people } = await invited();
    const { memberId, headers } = people.Member;
    await changeOwner(people.Owner.headers, { groupId, memberId });

    await resendInvitation(headers, { groupId, invitationId });

    await expect(openInvitationLink(loggedOut, await tokenSentTo(email))).resolves.toMatchObject({
      inviter: 'Mel Member',
    });
  });

  it('shows the invited User the Invitation, whatever capitals were typed', async () => {
    const address = newAddress();
    const headers = await signedIn('Ida Invited', address);
    const { invitationId } = await invited(address.toUpperCase());

    await expect(openInvitationLink(headers, await tokenSentTo(address))).resolves.toStrictEqual({
      state: 'open',
      invitationId,
      groupName: 'Flat',
      inviter: 'Olga Owner',
      email: address,
    });
  });

  it('names both emails to someone logged in with another one', async () => {
    const { email, people } = await invited();

    await expect(
      openInvitationLink(people.outsider.headers, await tokenSentTo(email)),
    ).resolves.toStrictEqual({
      state: 'other-email',
      groupName: 'Flat',
      inviter: 'Olga Owner',
      email,
      loggedInAs: people.outsider.email,
    });
  });

  it('answers nothing', async () => {
    const { headers, token, group } = await invitee();

    await shownFor(token, headers);

    await expect(listed(group)).resolves.toMatchObject([{ status: 'invited' }]);
    await expect(openGroup(headers, group.groupId)).resolves.toBeNull();
  });
});

describe('accepting', () => {
  it('makes the User a Member with their income, and the link then leads them there', async () => {
    const { headers, token, group } = await invitee();
    const { groupId } = group;

    await expect(acceptInvitation(headers, { token, incomeCents: 250_000 })).resolves.toStrictEqual(
      { outcome: 'joined', groupId },
    );

    await expect(incomesOf(groupId)).resolves.toStrictEqual([250_000]);
    await expect(openInvitationLink(headers, token)).resolves.toStrictEqual({
      state: 'joined',
      groupId,
    });
    await expect(listed(group)).resolves.toStrictEqual([]);
    // To anyone else it is a link that was answered.
    await expect(shownFor(token, group.people.outsider.headers)).resolves.toStrictEqual([
      dead,
      dead,
    ]);
  });

  it('takes an income of 0 that was entered', async () => {
    const { headers, group } = await invitee();

    await acceptInvitation(headers, { invitationId: group.invitationId, incomeCents: 0 });

    await expect(incomesOf(group.groupId)).resolves.toStrictEqual([0]);
  });

  it('refuses an income that is not a whole number of cents', async () => {
    const { headers, token, group } = await invitee();

    for (const incomeCents of [-1, 0.5, Number.NaN, 2 ** 31]) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- one after another
      await expect(acceptInvitation(headers, { token, incomeCents })).rejects.toThrow('income');
    }
    await expect(openGroup(headers, group.groupId)).resolves.toBeNull();
  });

  it('counts the new Member from the current month, and not in a past one', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-01-30T12:00:00Z') });
    const address = newAddress();
    const owner = await signedIn('Olga Owner', newAddress());
    const headers = await signedIn('Ida Invited', address);
    const groupId = randomUUID();
    await createGroup(owner, { id: groupId, name: 'Flat' });
    await invite(owner, { groupId, email: address });
    vi.setSystemTime(new Date('2026-02-02T12:00:00Z'));

    await acceptInvitation(headers, { token: await tokenSentTo(address), incomeCents: 100 });

    await expect(periodOf(groupId, '2026-01-01')).resolves.toMatchObject({
      members: [{ name: 'Olga Owner' }],
    });
    await expect(periodOf(groupId, '2026-02-01')).resolves.toMatchObject({
      members: [{ name: 'Ida Invited' }, { name: 'Olga Owner' }],
    });
  });

  it('answers the same when tried again, and keeps the first income', async () => {
    const { headers, token, group } = await invitee();
    await acceptInvitation(headers, { token, incomeCents: 100 });

    await expect(acceptInvitation(headers, { token, incomeCents: 200 })).resolves.toStrictEqual({
      outcome: 'joined',
      groupId: group.groupId,
    });

    await expect(incomesOf(group.groupId)).resolves.toStrictEqual([100]);
  });
});

describe('declining', () => {
  it('tells the Owner, and ends the link', async () => {
    const { headers, token, group } = await invitee();

    await expect(declineInvitation(headers, { token })).resolves.toStrictEqual({
      outcome: 'declined',
    });

    await expect(listed(group)).resolves.toMatchObject([{ status: 'declined' }]);
    await expect(openInvitationLink(headers, token)).resolves.toStrictEqual(dead);
    await expect(openGroup(headers, group.groupId)).resolves.toBeNull();
    await expect(acceptInvitation(headers, { token, incomeCents: 1 })).resolves.toStrictEqual(gone);
  });

  it('is refused for an accepted Invitation', async () => {
    const { headers, token, group } = await invitee();
    await acceptInvitation(headers, { token, incomeCents: 100 });

    await expect(declineInvitation(headers, { token })).resolves.toStrictEqual(gone);

    await expect(openGroup(headers, group.groupId)).resolves.not.toBeNull();
    await expect(incomesOf(group.groupId)).resolves.toStrictEqual([100]);
  });
});

describe('who can answer', () => {
  it('is nobody logged in with another email', async () => {
    const { token, group } = await invitee();
    const { headers } = group.people.outsider;
    const chosen = [{ token }, { invitationId: group.invitationId }];

    for (const choice of chosen) {
      const answer = { ...choice, incomeCents: 1 };
      // oxlint-disable-next-line eslint/no-await-in-loop -- one after another
      await expect(acceptInvitation(headers, answer)).resolves.toStrictEqual(gone);
      // oxlint-disable-next-line eslint/no-await-in-loop -- one after another
      await expect(declineInvitation(headers, choice)).resolves.toStrictEqual(gone);
    }

    await expect(listed(group)).resolves.toMatchObject([{ status: 'invited' }]);
    await expect(openGroup(headers, group.groupId)).resolves.toBeNull();
  });

  it('is nobody who is logged out', async () => {
    const { token } = await invitee();

    await expect(acceptInvitation(loggedOut, { token, incomeCents: 1 })).rejects.toThrow(
      'Not logged in.',
    );
    await expect(declineInvitation(loggedOut, { token })).rejects.toThrow('Not logged in.');
  });

  it('is nobody, once the Invitation was cancelled, replaced or has expired', async () => {
    const cancelled = await invitee();
    await cancelled.cancel();
    const replaced = await invitee();
    await replaced.resend();
    const expired = await invitee();
    await expired.expire();

    for (const { headers, token, group } of [cancelled, replaced, expired]) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- one after another
      await expect(acceptInvitation(headers, { token, incomeCents: 1 })).resolves.toStrictEqual(
        gone,
      );
      // oxlint-disable-next-line eslint/no-await-in-loop -- one after another
      await expect(declineInvitation(headers, { token })).resolves.toStrictEqual(gone);
      // oxlint-disable-next-line eslint/no-await-in-loop -- one after another
      await expect(openGroup(headers, group.groupId)).resolves.toBeNull();
    }
  });
});

describe('on My Groups', () => {
  it('lists the Invitations that wait for this User, oldest first', async () => {
    const address = newAddress();
    const headers = await signedIn('Ida', address);
    const first = await invited(address);
    const second = await invited(address);
    // None of these waits for Ida.
    const declined = await invited(address);
    await declineInvitation(headers, { invitationId: declined.invitationId });
    const expired = await linkFor(address);
    await expired.expire();
    await invited();

    await expect(receivedInvitations(headers)).resolves.toStrictEqual(
      [first, second].map(({ invitationId }) => ({
        id: invitationId,
        groupName: 'Flat',
        inviter: 'Olga Owner',
      })),
    );
  });

  it('opens the joining card for one of them, and nobody else can', async () => {
    const { headers, address, group, token } = await invitee();
    const { invitationId, people } = group;

    await expect(openReceivedInvitation(headers, invitationId)).resolves.toStrictEqual({
      state: 'open',
      invitationId,
      groupName: 'Flat',
      inviter: 'Olga Owner',
      email: address,
    });
    for (const nobody of [people.outsider.headers, people.Owner.headers]) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- one after another
      await expect(openReceivedInvitation(nobody, invitationId)).resolves.toStrictEqual(dead);
    }
    await expect(openReceivedInvitation(headers, 'nonsense')).resolves.toStrictEqual(dead);
    await acceptInvitation(headers, { token, incomeCents: 1 });
    await expect(openReceivedInvitation(headers, invitationId)).resolves.toStrictEqual({
      state: 'joined',
      groupId: group.groupId,
    });
    await expect(receivedInvitations(headers)).resolves.toStrictEqual([]);
  });
});

// A User who changes their email can be invited at the new one to a Group they
// are in already.
describe('a Member with an Invitation of their own', () => {
  it('goes to the Group, which the list leaves out', async () => {
    const { headers, groupId, second } = await memberInvited();

    await expect(openInvitationLink(headers, second)).resolves.toStrictEqual({
      state: 'joined',
      groupId,
    });
    await expect(receivedInvitations(headers)).resolves.toStrictEqual([]);
  });

  it('keeps their income when they accept it', async () => {
    const { headers, groupId, second } = await memberInvited();

    await expect(
      acceptInvitation(headers, { token: second, incomeCents: 999 }),
    ).resolves.toStrictEqual({ outcome: 'joined', groupId });

    await expect(incomesOf(groupId)).resolves.toStrictEqual([100]);
  });
});

describe('a link that no longer works', () => {
  it('is one that has expired', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-04-01T12:00:00Z') });
    const { token, group } = await linkFor();

    vi.setSystemTime(new Date('2026-04-08T12:00:00Z'));

    await expect(shownFor(token, group.people.outsider.headers)).resolves.toStrictEqual([
      dead,
      dead,
    ]);
  });

  it('is one that was cancelled', async () => {
    const { token, group, cancel } = await linkFor();

    await cancel();

    await expect(shownFor(token, group.people.outsider.headers)).resolves.toStrictEqual([
      dead,
      dead,
    ]);
  });

  it('is one that a resend replaced', async () => {
    const { token, group, resend } = await linkFor();

    await resend();

    await expect(shownFor(token, group.people.outsider.headers)).resolves.toStrictEqual([
      dead,
      dead,
    ]);
  });

  it('is one that was declined', async () => {
    const { headers, token, address } = await invitee();

    await answered(address, 'declined');

    await expect(shownFor(token, headers)).resolves.toStrictEqual([dead, dead]);
  });

  it('is one that was never sent', async () => {
    await expect(shownFor('not-a-token')).resolves.toStrictEqual([dead]);
  });
});
