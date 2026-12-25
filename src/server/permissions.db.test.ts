// The permissions table of the spec, row by row: each action is tried on the
// server as each of the four, in a Group of its own. A ticket that builds an
// action adds its row to `rows`.
import { beforeEach, describe, expect, it } from 'vitest';
import { everyone, flat, seen } from '../../test/flat.ts';
import { goalRows, withGoal } from '../../test/goal-rows.ts';
import { monthRows, withCategory, type Row } from '../../test/month-rows.ts';
import { recordRows, withRecords } from '../../test/record-rows.ts';
import { stored } from '../../test/stored.ts';
import { database } from '../database/database.ts';
import { attempts } from '../database/schema.ts';
import { deleteGroup, myGroups, openGroup } from './groups.ts';
import { invite, listInvitations, removeInvitation, resendInvitation } from './invitations.ts';
import {
  changeOwner,
  departureBalances,
  leaveGroup,
  membersPage,
  removeMember,
  renameGroup,
} from './members.ts';
import { listGoals } from './savings.ts';

/**
 * A Group of the four, with one unanswered Invitation, one category and its
 * records, and one Savings Goal.
 */
async function invitedFlat() {
  const group = await flat();
  const email = `${crypto.randomUUID()}@example.com`;
  await invite(group.people.Owner.headers, { groupId: group.groupId, email });
  const [invitation] = (await listInvitations(group.people.Owner.headers, group.groupId)) ?? [];
  const made = await withGoal(await withRecords(await withCategory(group)));
  return { ...made, invitationId: invitation?.id ?? '' };
}

type Flat = Awaited<ReturnType<typeof invitedFlat>>;

const rows: Row<Flat>[] = [
  ...monthRows,
  ...recordRows,
  ...goalRows,
  {
    action: 'see the Savings Goals',
    allowed: ['Owner', 'Member'],
    attempt: async ({ groupId, people }, who) =>
      seen(await listGoals(people[who].headers, groupId)),
  },
  {
    action: 'see the Members page',
    allowed: ['Owner', 'Member'],
    attempt: async ({ groupId, people }, who) =>
      seen(await membersPage(people[who].headers, groupId)),
  },
  {
    action: 'rename the Group',
    allowed: ['Owner'],
    attempt: async ({ groupId, people }, who) =>
      (await renameGroup(people[who].headers, { groupId, name: 'New name' })).outcome,
  },
  {
    action: 'change the Owner',
    allowed: ['Owner'],
    attempt: async ({ groupId, people }, who) => {
      const { memberId } = people.Member;
      return (await changeOwner(people[who].headers, { groupId, memberId })).outcome;
    },
  },
  {
    action: 'see Invitations',
    allowed: ['Owner'],
    attempt: async ({ groupId, people }, who) =>
      seen(await listInvitations(people[who].headers, groupId)),
  },
  {
    action: 'invite someone',
    allowed: ['Owner'],
    done: 'sent',
    attempt: async ({ groupId, people }, who) => {
      const email = `${crypto.randomUUID()}@example.com`;
      return (await invite(people[who].headers, { groupId, email })).outcome;
    },
  },
  {
    action: 'resend an Invitation',
    allowed: ['Owner'],
    done: 'sent',
    attempt: async ({ groupId, invitationId, people }, who) =>
      (await resendInvitation(people[who].headers, { groupId, invitationId })).outcome,
  },
  {
    action: 'cancel or remove an Invitation',
    allowed: ['Owner'],
    attempt: async ({ groupId, invitationId, people }, who) =>
      (await removeInvitation(people[who].headers, { groupId, invitationId })).outcome,
  },
  {
    action: 'delete the Group',
    allowed: ['Owner'],
    attempt: async ({ groupId, people }, who) =>
      (await deleteGroup(people[who].headers, { groupId })).outcome,
  },
  {
    action: 'leave the Group',
    allowed: ['Owner', 'Member'],
    attempt: async ({ groupId, month, people }, who) => {
      // Only the Owner has to say who takes over.
      const nextOwnerId = people.Member.memberId;
      return (await leaveGroup(people[who].headers, { groupId, month, nextOwnerId })).outcome;
    },
  },
  {
    action: 'remove another Member',
    allowed: ['Owner'],
    attempt: async ({ groupId, month, people }, who) => {
      const { memberId } = who === 'Member' ? people.Owner : people.Member;
      return (await removeMember(people[who].headers, { groupId, month, memberId })).outcome;
    },
  },
  {
    action: 'see their own balances before leaving',
    allowed: ['Owner', 'Member'],
    attempt: async ({ groupId, people }, who) => {
      const { headers, memberId } = people[who];
      return seen(await departureBalances(headers, { groupId, memberId }));
    },
  },
  {
    action: 'see another Member’s balances before removing them',
    allowed: ['Owner'],
    attempt: async ({ groupId, people }, who) => {
      const { memberId } = who === 'Member' ? people.Owner : people.Member;
      return seen(await departureBalances(people[who].headers, { groupId, memberId }));
    },
  },
  {
    action: 'open the Group',
    allowed: ['Owner', 'Member'],
    attempt: async ({ groupId, people }, who) =>
      seen(await openGroup(people[who].headers, groupId)),
  },
  {
    action: 'see the Group on My Groups',
    allowed: ['Owner', 'Member'],
    attempt: async ({ groupId, people }, who) => {
      const listed = await myGroups(people[who].headers);
      return seen(listed.find((group) => group.id === groupId) ?? null);
    },
  },
];

// The Groups of this file share their Owner, and so what they may still send.
beforeEach(async () => {
  await database.delete(attempts);
});

/** Who the row refuses, each with the outcome the server has to answer. */
const refusedBy = ({ allowed, refusals = {} }: Row<Flat>) =>
  everyone
    .filter((who) => !allowed.includes(who))
    .map((who) => [who, refusals[who] ?? 'refused'] as const);

// Each row beside its action, because a title cuts a long `$action` short, and
// not a `%s`.
const table = rows.map(
  (row) => [row.action, Object.assign(row, { refused: refusedBy(row) })] as const,
);

/** The flat, ready for one action of the table. */
async function flatFor({ prepare }: Row<Flat>): Promise<Flat> {
  const group = await invitedFlat();
  await prepare?.(group);
  return group;
}

describe.each(table)('to %s', (_action, row) => {
  const { allowed, refused, attempt, done = 'done' } = row;

  it.each(allowed)('is allowed as %s', async (who) => {
    await expect(attempt(await flatFor(row), who)).resolves.toBe(done);
  });

  it.each(refused)('is refused as %s, and changes nothing', async (who, outcome) => {
    const group = await flatFor(row);
    const before = await stored(group.groupId);

    await expect(attempt(group, who)).resolves.toBe(outcome);

    await expect(stored(group.groupId)).resolves.toStrictEqual(before);
  });

  it('is refused to someone who is not logged in', async () => {
    const group = await flatFor(row);
    const loggedOut = { ...group.people.Owner, headers: new Headers() };
    const before = await stored(group.groupId);

    await expect(
      attempt({ ...group, people: { ...group.people, Owner: loggedOut } }, 'Owner'),
    ).rejects.toThrow('Not logged in.');

    await expect(stored(group.groupId)).resolves.toStrictEqual(before);
  });
});

/** The two ways a Member becomes a Former Member. */
const departures = [
  {
    how: 'leaves',
    depart: ({ groupId, month, people }: Flat) =>
      leaveGroup(people.Member.headers, { groupId, month }),
  },
  {
    how: 'is removed',
    depart: ({ groupId, month, people }: Flat) =>
      removeMember(people.Owner.headers, { groupId, month, memberId: people.Member.memberId }),
  },
];

describe.each(departures)('a Member who $how', ({ depart }) => {
  it.each(table)('is refused to %s from then on', async (_action, row) => {
    const { attempt } = row;
    const group = await flatFor(row);
    await expect(depart(group)).resolves.toStrictEqual({ outcome: 'done' });
    const before = await stored(group.groupId);

    await expect(attempt(group, 'Member')).resolves.toBe('refused');

    await expect(stored(group.groupId)).resolves.toStrictEqual(before);
  });
});
