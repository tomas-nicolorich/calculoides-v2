// Every function here checks the login itself, and shows a User only the
// Groups they are a current Member of.
import { and, asc, eq, exists, isNull } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import { currentMonth } from '../calendar/today.ts';
import { database } from '../database/database.ts';
import { groups, members, periodMembers, periods, users } from '../database/schema.ts';
import { createMissingPeriods } from '../periods/create.ts';
import { currentUser } from './accounts.ts';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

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

async function signedInUserId(headers: Headers): Promise<string> {
  const user = await currentUser(headers);
  if (user === null) {
    throw new Error('Not logged in.');
  }
  return user.id;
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
  if (!uuid.test(input.id) || name === '') {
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
      .values({ groupId, userId, isOwner: true })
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

/** The Group, or nothing if it doesn't exist or the User isn't a Member of it. */
export async function openGroup(
  headers: Headers,
  groupId: string,
): Promise<{ id: string; name: string } | null> {
  const userId = await signedInUserId(headers);
  if (!uuid.test(groupId)) {
    return null;
  }
  const [group] = await database
    .select({ id: groups.id, name: groups.name })
    .from(groups)
    .innerJoin(members, eq(members.groupId, groups.id))
    .where(and(eq(groups.id, groupId), currentMembership(members, userId)));
  if (group === undefined) {
    return null;
  }
  await createMissingPeriods([group.id]);
  return group;
}
