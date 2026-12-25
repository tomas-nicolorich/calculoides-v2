// The permissions table of the spec, row by row: each action is tried on the
// server as each of the four, in a Group of its own. A ticket that builds an
// action adds its row to `rows`.
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { everyone, flat } from '../../test/flat.ts';
import { goalRows, withGoal } from '../../test/goal-rows.ts';
import { monthRows, withCategory, type Row } from '../../test/month-rows.ts';
import { recordRows, withRecords } from '../../test/record-rows.ts';
import { database } from '../database/database.ts';
import {
  archivedAmountsOwed,
  archivedQuotas,
  attempts,
  customContributions,
  expenses,
  groups,
  invitations,
  members,
  periodCategories,
  periodMembers,
  periods,
  savingsGoals,
  settlements,
  transfers,
} from '../database/schema.ts';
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
      (await listGoals(people[who].headers, groupId)) !== null,
  },
  {
    action: 'see the Members page',
    allowed: ['Owner', 'Member'],
    attempt: async ({ groupId, people }, who) =>
      (await membersPage(people[who].headers, groupId)) !== null,
  },
  {
    action: 'rename the Group',
    allowed: ['Owner'],
    attempt: async ({ groupId, people }, who) => {
      const { outcome } = await renameGroup(people[who].headers, { groupId, name: 'New name' });
      return outcome === 'done';
    },
  },
  {
    action: 'change the Owner',
    allowed: ['Owner'],
    attempt: async ({ groupId, people }, who) => {
      const { memberId } = people.Member;
      const { outcome } = await changeOwner(people[who].headers, { groupId, memberId });
      return outcome === 'done';
    },
  },
  {
    action: 'see Invitations',
    allowed: ['Owner'],
    attempt: async ({ groupId, people }, who) =>
      (await listInvitations(people[who].headers, groupId)) !== null,
  },
  {
    action: 'invite someone',
    allowed: ['Owner'],
    attempt: async ({ groupId, people }, who) => {
      const email = `${crypto.randomUUID()}@example.com`;
      const { outcome } = await invite(people[who].headers, { groupId, email });
      return outcome === 'sent';
    },
  },
  {
    action: 'resend an Invitation',
    allowed: ['Owner'],
    attempt: async ({ groupId, invitationId, people }, who) => {
      const { outcome } = await resendInvitation(people[who].headers, { groupId, invitationId });
      return outcome === 'sent';
    },
  },
  {
    action: 'cancel or remove an Invitation',
    allowed: ['Owner'],
    attempt: async ({ groupId, invitationId, people }, who) => {
      const { outcome } = await removeInvitation(people[who].headers, { groupId, invitationId });
      return outcome === 'done';
    },
  },
  {
    action: 'delete the Group',
    allowed: ['Owner'],
    attempt: async ({ groupId, people }, who) =>
      (await deleteGroup(people[who].headers, { groupId })).outcome === 'done',
  },
  {
    action: 'leave the Group',
    allowed: ['Owner', 'Member'],
    attempt: async ({ groupId, month, people }, who) => {
      // Only the Owner has to say who takes over.
      const nextOwnerId = people.Member.memberId;
      const { outcome } = await leaveGroup(people[who].headers, { groupId, month, nextOwnerId });
      return outcome === 'done';
    },
  },
  {
    action: 'remove another Member',
    allowed: ['Owner'],
    attempt: async ({ groupId, month, people }, who) => {
      const { memberId } = people.Member;
      const { outcome } = await removeMember(people[who].headers, { groupId, month, memberId });
      return outcome === 'done';
    },
  },
  {
    action: 'see their own balances before leaving',
    allowed: ['Owner', 'Member'],
    attempt: async ({ groupId, people }, who) => {
      const { headers, memberId } = people[who];
      return (await departureBalances(headers, { groupId, memberId })) !== null;
    },
  },
  {
    action: 'see another Member’s balances before removing them',
    allowed: ['Owner'],
    attempt: async ({ groupId, people }, who) => {
      const { memberId } = who === 'Member' ? people.Owner : people.Member;
      return (await departureBalances(people[who].headers, { groupId, memberId })) !== null;
    },
  },
  {
    action: 'open the Group',
    allowed: ['Owner', 'Member'],
    attempt: async ({ groupId, people }, who) =>
      (await openGroup(people[who].headers, groupId)) !== null,
  },
  {
    action: 'see the Group on My Groups',
    allowed: ['Owner', 'Member'],
    attempt: async ({ groupId, people }, who) =>
      (await myGroups(people[who].headers)).some((group) => group.id === groupId),
  },
];

/** What the actions of the table can change. */
async function stored(groupId: string) {
  return {
    name: (await database.select().from(groups).where(eq(groups.id, groupId)))[0]?.name,
    members: await database
      .select()
      .from(members)
      .where(eq(members.groupId, groupId))
      .orderBy(members.id),
    invitations: await database
      .select()
      .from(invitations)
      .where(eq(invitations.groupId, groupId))
      .orderBy(invitations.id),
    months: await database
      .select()
      .from(periods)
      .where(eq(periods.groupId, groupId))
      .orderBy(periods.month),
    settlements: await database
      .select()
      .from(settlements)
      .where(eq(settlements.groupId, groupId))
      .orderBy(settlements.month, settlements.memberId),
    archivedQuotas: await database
      .select()
      .from(archivedQuotas)
      .where(eq(archivedQuotas.groupId, groupId))
      .orderBy(archivedQuotas.month, archivedQuotas.categoryId, archivedQuotas.memberId),
    amountsOwed: await database
      .select()
      .from(archivedAmountsOwed)
      .where(eq(archivedAmountsOwed.groupId, groupId))
      .orderBy(archivedAmountsOwed.fromMemberId, archivedAmountsOwed.toMemberId),
    incomes: await database
      .select()
      .from(periodMembers)
      .where(eq(periodMembers.groupId, groupId))
      .orderBy(periodMembers.month, periodMembers.memberId),
    categories: await database
      .select()
      .from(periodCategories)
      .where(eq(periodCategories.groupId, groupId))
      .orderBy(periodCategories.month, periodCategories.categoryId),
    expenses: await database
      .select()
      .from(expenses)
      .where(eq(expenses.groupId, groupId))
      .orderBy(expenses.id),
    transfers: await database
      .select()
      .from(transfers)
      .where(eq(transfers.groupId, groupId))
      .orderBy(transfers.id),
    goals: await database
      .select()
      .from(savingsGoals)
      .where(eq(savingsGoals.groupId, groupId))
      .orderBy(savingsGoals.id),
    contributions: await database
      .select()
      .from(customContributions)
      .where(eq(customContributions.groupId, groupId))
      .orderBy(customContributions.goalId, customContributions.memberId),
  };
}

// The Groups of this file share their Owner, and so what they may still send.
beforeEach(async () => {
  await database.delete(attempts);
});

const table = rows.map((row) =>
  Object.assign(row, { refused: everyone.filter((who) => !row.allowed.includes(who)) }),
);

/** The flat, ready for one action of the table. */
async function flatFor({ prepare }: Row<Flat>): Promise<Flat> {
  const group = await invitedFlat();
  await prepare?.(group);
  return group;
}

describe.each(table)('to $action', (row) => {
  const { allowed, refused, attempt } = row;

  it.each(allowed)('is allowed as %s', async (who) => {
    await expect(attempt(await flatFor(row), who)).resolves.toBe(true);
  });

  it.each(refused)('is refused as %s, and changes nothing', async (who) => {
    const group = await flatFor(row);
    const before = await stored(group.groupId);

    await expect(attempt(group, who)).resolves.toBe(false);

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
  it.each(table)('is refused to $action from then on', async (row) => {
    const { attempt } = row;
    const group = await flatFor(row);
    await expect(depart(group)).resolves.toStrictEqual({ outcome: 'done' });
    const before = await stored(group.groupId);

    await expect(attempt(group, 'Member')).resolves.toBe(false);

    await expect(stored(group.groupId)).resolves.toStrictEqual(before);
  });
});
