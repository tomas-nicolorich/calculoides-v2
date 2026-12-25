// Puts Groups straight into the database, for what no screen can create yet, and
// reads back what one month holds. Import it only from database tests: it loads
// the app, which reads its settings on import.
import { randomUUID } from 'node:crypto';
import { and, asc, eq } from 'drizzle-orm';
import { secondsFromNow } from '../src/calendar/today.ts';
import { database } from '../src/database/database.ts';
import {
  categories,
  groups,
  members,
  periodCategories,
  periodCategoryMembers,
  periodMembers,
  periods,
  users,
} from '../src/database/schema.ts';

interface NewMember {
  name: string;
  incomeCents: number;
  /** A User who already exists, so that they can log in. */
  userId?: string;
  leftAt?: Date;
}

interface NewCategory {
  name: string;
  amountCents: number;
  icon?: string;
  showsAmountsOwed?: boolean;
  isEnding?: boolean;
  /** The names of the Member Subset. Left out: the category applies to everyone. */
  selected?: string[];
}

interface NewGroup {
  /** The month of its one Period. */
  month: string;
  /** The first one is the Owner. */
  members: NewMember[];
  categories?: NewCategory[];
}

interface MadeGroup {
  groupId: string;
  /** IDs by name. */
  memberIds: Record<string, string>;
  categoryIds: Record<string, string>;
}

async function userFor({ name, userId }: NewMember): Promise<string> {
  if (userId !== undefined) {
    return userId;
  }
  const id = randomUUID();
  await database.insert(users).values({ id, name, email: `${id}@example.com` });
  return id;
}

/** A Group with one Period. */
export async function makeGroup(input: NewGroup): Promise<MadeGroup> {
  const groupId = randomUUID();
  const { month } = input;
  await database.insert(groups).values({ id: groupId, name: 'Flat' });
  await database.insert(periods).values({ groupId, month });

  const memberIds: Record<string, string> = {};
  for (const [position, member] of input.members.entries()) {
    const id = randomUUID();
    memberIds[member.name] = id;
    // oxlint-disable-next-line eslint/no-await-in-loop -- one after another, in the order given
    const userId = await userFor(member);
    // By the test's date, as the app writes it, and apart, so that they keep their order.
    const joinedAt = secondsFromNow((position - input.members.length) / 1000);
    // oxlint-disable-next-line eslint/no-await-in-loop -- it needs the User just added
    await database
      .insert(members)
      .values({ id, groupId, userId, isOwner: position === 0, joinedAt, leftAt: member.leftAt });
    // oxlint-disable-next-line eslint/no-await-in-loop -- it points at the Member just added
    await database
      .insert(periodMembers)
      .values({ groupId, month, memberId: id, incomeCents: member.incomeCents });
  }

  const categoryIds = await addCategories(groupId, month, input.categories ?? [], memberIds);
  return { groupId, memberIds, categoryIds };
}

/** Adds the categories to the month. Returns their IDs by name. */
async function addCategories(
  groupId: string,
  month: string,
  added: NewCategory[],
  memberIds: Record<string, string>,
): Promise<Record<string, string>> {
  if (added.length === 0) {
    return {};
  }
  const rows = added.map(({ selected, ...category }) => ({
    ...category,
    groupId,
    month,
    categoryId: randomUUID(),
    appliesToEveryone: selected === undefined,
    selected: selected ?? [],
  }));
  await database.insert(categories).values(rows.map((row) => ({ id: row.categoryId, groupId })));
  await database.insert(periodCategories).values(rows);
  const selections = rows.flatMap(({ categoryId, selected }) =>
    selected.map((name) => ({ groupId, month, categoryId, memberId: memberIds[name] ?? '' })),
  );
  if (selections.length > 0) {
    await database.insert(periodCategoryMembers).values(selections);
  }
  return Object.fromEntries(rows.map((row) => [row.name, row.categoryId]));
}

/** The months the Group has a Period for, oldest first. */
export async function monthsOf(groupId: string): Promise<string[]> {
  const rows = await database
    .select({ month: periods.month })
    .from(periods)
    .where(eq(periods.groupId, groupId))
    .orderBy(asc(periods.month));
  return rows.map((row) => row.month);
}

/** What one month of a Group holds, by name. */
export async function periodOf(groupId: string, month: string) {
  const incomes = await database
    .select({ name: users.name, incomeCents: periodMembers.incomeCents })
    .from(periodMembers)
    .innerJoin(members, eq(members.id, periodMembers.memberId))
    .innerJoin(users, eq(users.id, members.userId))
    .where(and(eq(periodMembers.groupId, groupId), eq(periodMembers.month, month)))
    .orderBy(asc(users.name));
  const kept = await database
    .select({
      categoryId: periodCategories.categoryId,
      name: periodCategories.name,
      icon: periodCategories.icon,
      amountCents: periodCategories.amountCents,
      appliesToEveryone: periodCategories.appliesToEveryone,
      showsAmountsOwed: periodCategories.showsAmountsOwed,
      isEnding: periodCategories.isEnding,
    })
    .from(periodCategories)
    .where(and(eq(periodCategories.groupId, groupId), eq(periodCategories.month, month)))
    .orderBy(asc(periodCategories.name));
  const selections = await database
    .select({ categoryId: periodCategoryMembers.categoryId, name: users.name })
    .from(periodCategoryMembers)
    .innerJoin(members, eq(members.id, periodCategoryMembers.memberId))
    .innerJoin(users, eq(users.id, members.userId))
    .where(and(eq(periodCategoryMembers.groupId, groupId), eq(periodCategoryMembers.month, month)))
    .orderBy(asc(users.name));

  return {
    members: incomes,
    categories: kept.map((category) =>
      Object.assign(category, {
        selected: selections
          .filter((selection) => selection.categoryId === category.categoryId)
          .map((selection) => selection.name),
      }),
    ),
  };
}
