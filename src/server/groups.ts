// Every function here checks the login itself, and shows a User only the
// Groups they are a current Member of.
import { and, asc, eq, exists, isNull, lte } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import { currentInstant, currentMonth } from '../calendar/today.ts';
import { database, isUuid } from '../database/database.ts';
import {
  expenses,
  groups,
  members,
  periodMembers,
  periods,
  transfers,
  users,
} from '../database/schema.ts';
import { createMissingPeriods } from '../periods/create.ts';
import { changeGroup, type Refusal } from '../permissions/change-group.ts';
import type { Role } from '../permissions/permissions.ts';
import { loggedInUser } from './accounts.ts';

/** A card on My Groups. */
interface GroupSummary {
  id: string;
  name: string;
  role: 'owner' | 'member';
  /** Current Members, in the order they joined. */
  members: { id: string; name: string }[];
  /** Their incomes in the Current Period. */
  totalIncomeCents: number;
}

export async function signedInUserId(headers: Headers): Promise<string> {
  const { id } = await loggedInUser(headers);
  return id;
}

/** The rows of the Member a User currently is in a Group. */
function currentMembership(table: { userId: AnyPgColumn; leftAt: AnyPgColumn }, userId: string) {
  return and(eq(table.userId, userId), isNull(table.leftAt));
}

/**
 * Creates a Group with the User as its Owner and first Member, and its Period
 * for the current month. The browser chooses the ID, so trying again after a
 * failure saves the same Group. Another User's ID is refused.
 */
export async function createGroup(
  headers: Headers,
  input: { id: string; name: string },
): Promise<'created' | 'refused'> {
  const userId = await signedInUserId(headers);
  const name = input.name.trim();
  if (!isUuid(input.id) || name === '') {
    throw new Error('A Group needs a UUID and a name.');
  }
  const groupId = input.id;

  return database.transaction(async (transaction) => {
    const added = await transaction
      .insert(groups)
      .values({ id: groupId, name })
      .onConflictDoNothing()
      .returning({ id: groups.id });

    if (added.length === 0) {
      // A retry of a creation that was saved. The name may have changed since.
      const ownedByUser = transaction
        .select({ id: members.id })
        .from(members)
        .where(
          and(
            eq(members.groupId, groups.id),
            eq(members.isOwner, true),
            currentMembership(members, userId),
          ),
        );
      const saved = await transaction
        .update(groups)
        .set({ name })
        .where(and(eq(groups.id, groupId), exists(ownedByUser)))
        .returning({ id: groups.id });
      return saved.length === 0 ? 'refused' : 'created';
    }

    const [owner] = await transaction
      .insert(members)
      .values({ groupId, userId, isOwner: true, joinedAt: currentInstant() })
      .returning({ id: members.id });
    if (owner === undefined) {
      throw new Error('The new Member was not saved.');
    }
    const month = currentMonth();
    await transaction.insert(periods).values({ groupId, month });
    await transaction
      .insert(periodMembers)
      .values({ groupId, month, memberId: owner.id, incomeCents: 0 });
    return 'created';
  });
}

/** Deletes the Group and everything in it, archived months included. */
export async function deleteGroup(
  headers: Headers,
  { groupId }: { groupId: string },
): Promise<{ outcome: 'done' } | Refusal> {
  const userId = await signedInUserId(headers);
  // The Group is held "for update" before anything else, so that the delete can't
  // deadlock with a write or with month creation, and nothing is added meanwhile.
  const change = { groupId, userId, action: 'delete-group', lock: 'update' } as const;
  return changeGroup(change, async (transaction) => {
    // In this order, because a single delete of the Group fails. The rest goes
    // with the Periods and the Group. User accounts stay.
    await transaction.delete(expenses).where(eq(expenses.groupId, groupId));
    await transaction.delete(transfers).where(eq(transfers.groupId, groupId));
    await transaction.delete(periods).where(eq(periods.groupId, groupId));
    await transaction.delete(groups).where(eq(groups.id, groupId));
    return { outcome: 'done' } as const;
  });
}

/** The User's Groups, oldest first. */
export async function myGroups(headers: Headers): Promise<GroupSummary[]> {
  const userId = await signedInUserId(headers);
  const memberships = await database
    .select({ groupId: members.groupId })
    .from(members)
    .where(currentMembership(members, userId));
  const month = await createMissingPeriods(memberships.map((membership) => membership.groupId));
  const mine = alias(members, 'mine');
  const rows = await database
    .select({
      id: groups.id,
      name: groups.name,
      isOwner: mine.isOwner,
      memberId: members.id,
      memberName: users.name,
      incomeCents: periodMembers.incomeCents,
    })
    .from(mine)
    .innerJoin(groups, eq(groups.id, mine.groupId))
    .innerJoin(members, and(eq(members.groupId, groups.id), isNull(members.leftAt)))
    .innerJoin(users, eq(users.id, members.userId))
    .leftJoin(
      periodMembers,
      and(
        eq(periodMembers.groupId, groups.id),
        eq(periodMembers.memberId, members.id),
        eq(periodMembers.month, month),
      ),
    )
    .where(currentMembership(mine, userId))
    .orderBy(asc(groups.createdAt), asc(groups.id), asc(members.joinedAt), asc(members.id));

  const summaries = new Map<string, GroupSummary>();
  for (const row of rows) {
    const summary = summaries.get(row.id) ?? {
      id: row.id,
      name: row.name,
      role: row.isOwner ? 'owner' : 'member',
      members: [],
      totalIncomeCents: 0,
    };
    summary.members.push({ id: row.memberId, name: row.memberName });
    summary.totalIncomeCents += row.incomeCents ?? 0;
    summaries.set(row.id, summary);
  }
  return [...summaries.values()];
}

/** A Group as its pages open it. */
interface OpenedGroup {
  id: string;
  name: string;
  /** Of the User who is asking. */
  role: Role;
  currentMonth: string;
  /** Every month it has a Period for, oldest first. */
  months: {
    month: string;
    isArchived: boolean;
    /** It has an Expense or a Transfer. */
    hasRecords: boolean;
  }[];
}

/** The months of the Group that have an Expense or a Transfer. */
async function monthsWithRecords(groupId: string): Promise<Set<string>> {
  const rows = await database
    .select({ month: expenses.month })
    .from(expenses)
    .where(eq(expenses.groupId, groupId))
    .union(
      database
        .select({ month: transfers.month })
        .from(transfers)
        .where(eq(transfers.groupId, groupId)),
    );
  return new Set(rows.map((row) => row.month));
}

/** The Group, or nothing if it doesn't exist or the User isn't a Member of it. */
export async function openGroup(headers: Headers, groupId: string): Promise<OpenedGroup | null> {
  const userId = await signedInUserId(headers);
  if (!isUuid(groupId)) {
    return null;
  }
  const [group] = await database
    .select({ id: groups.id, name: groups.name, isOwner: members.isOwner })
    .from(groups)
    .innerJoin(members, eq(members.groupId, groups.id))
    .where(and(eq(groups.id, groupId), currentMembership(members, userId)));
  if (group === undefined) {
    return null;
  }
  const month = await createMissingPeriods([group.id]);
  const kept = await database
    .select({ month: periods.month, archivedAt: periods.archivedAt })
    .from(periods)
    .where(and(eq(periods.groupId, group.id), lte(periods.month, month)))
    .orderBy(asc(periods.month));
  const withRecords = await monthsWithRecords(group.id);
  return {
    id: group.id,
    name: group.name,
    role: group.isOwner ? 'owner' : 'member',
    currentMonth: month,
    months: kept.map((row) => ({
      month: row.month,
      isArchived: row.archivedAt !== null,
      hasRecords: withRecords.has(row.month),
    })),
  };
}
