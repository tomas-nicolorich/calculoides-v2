// Every Group has a Period for each month up to the current one. The first request
// that needs one in a new month copies the month before.
import { and, desc, eq, getColumns, inArray, isNull, lt, max } from 'drizzle-orm';
import { monthsAfter } from '../calendar/months.ts';
import { currentMonth } from '../calendar/today.ts';
import { database } from '../database/database.ts';
import {
  groups,
  members,
  periodCategories,
  periodCategoryMembers,
  periodMembers,
  periods,
} from '../database/schema.ts';

export type Transaction = Parameters<Parameters<typeof database.transaction>[0]>[0];

/**
 * What a new month takes from the one before: everyone but Former Members, with
 * their incomes, and every category but Ending Categories.
 */
async function carriedOver(transaction: Transaction, groupId: string, month: string) {
  const stays = and(eq(members.id, periodMembers.memberId), isNull(members.leftAt));
  const incomes = await transaction
    .select(getColumns(periodMembers))
    .from(periodMembers)
    .innerJoin(members, stays)
    .where(and(eq(periodMembers.groupId, groupId), eq(periodMembers.month, month)));
  const categories = await transaction
    .select()
    .from(periodCategories)
    .where(
      and(
        eq(periodCategories.groupId, groupId),
        eq(periodCategories.month, month),
        eq(periodCategories.isEnding, false),
      ),
    );
  const subsets = await transaction
    .select()
    .from(periodCategoryMembers)
    .where(and(eq(periodCategoryMembers.groupId, groupId), eq(periodCategoryMembers.month, month)));
  const memberStays = new Set(incomes.map((row) => row.memberId));
  const categoryStays = new Set(categories.map((row) => row.categoryId));
  const selections = subsets.filter(
    (row) => memberStays.has(row.memberId) && categoryStays.has(row.categoryId),
  );
  return { incomes, categories, selections };
}

/** The same rows, once for each of the months. */
function inEach<Row extends { month: string }>(months: string[], rows: Row[]): Row[] {
  return months.flatMap((month) => rows.map((row) => ({ ...row, month })));
}

async function createUpTo(transaction: Transaction, groupId: string, last: string): Promise<void> {
  // One request at a time creates a Group's months. The next one waits here, and
  // then finds them. So does a creation during a write (write.ts). "No key" lets
  // rows that point at the Group be added.
  await transaction
    .select({ id: groups.id })
    .from(groups)
    .where(eq(groups.id, groupId))
    .for('no key update');
  const [latest] = await transaction
    .select({ month: periods.month })
    .from(periods)
    .where(eq(periods.groupId, groupId))
    .orderBy(desc(periods.month))
    .limit(1)
    // Waits for a write to the month about to be copied.
    .for('share');
  if (latest === undefined || latest.month >= last) {
    return;
  }
  const months = monthsAfter(latest.month, last);
  // Each of them is the same copy, because nothing changed in between.
  const { incomes, categories, selections } = await carriedOver(transaction, groupId, latest.month);

  await transaction.insert(periods).values(months.map((month) => ({ groupId, month })));
  if (incomes.length > 0) {
    await transaction.insert(periodMembers).values(inEach(months, incomes));
  }
  if (categories.length > 0) {
    await transaction.insert(periodCategories).values(inEach(months, categories));
  }
  if (selections.length > 0) {
    await transaction.insert(periodCategoryMembers).values(inEach(months, selections));
  }
}

/**
 * Gives each of these Groups its missing Periods. Call it before reading the
 * current month or changing the Group. Returns the current month.
 */
export async function createMissingPeriods(groupIds: string[]): Promise<string> {
  const month = currentMonth();
  const behind = await database
    .select({ groupId: periods.groupId })
    .from(periods)
    .where(inArray(periods.groupId, groupIds))
    .groupBy(periods.groupId)
    .having(lt(max(periods.month), month));
  await Promise.all(
    behind.map(({ groupId }) =>
      database.transaction((transaction) => createUpTo(transaction, groupId, month)),
    ),
  );
  return month;
}
