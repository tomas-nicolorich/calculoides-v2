// What the Member and category filters of a list of records offer: those of the
// month on screen, or, for a search across months, everyone and every category
// of the Group.
import { and, asc, desc, eq } from 'drizzle-orm';
import { isMonth } from '../calendar/months.ts';
import type { Transaction } from '../database/database.ts';
import { members, periodCategories, users } from '../database/schema.ts';
import { membersIn } from '../periods/read.ts';
import { readAsMember } from './month-access.ts';

interface Choice {
  id: string;
  name: string;
}

interface RecordChoices {
  /** In the order they joined. */
  members: Choice[];
  /** By name. */
  categories: Choice[];
}

function everyMember(transaction: Transaction, groupId: string): Promise<Choice[]> {
  return transaction
    .select({ id: members.id, name: users.name })
    .from(members)
    .innerJoin(users, eq(users.id, members.userId))
    .where(eq(members.groupId, groupId))
    .orderBy(asc(members.joinedAt), asc(members.id));
}

/** Each category once, under the name of the newest month that has it. */
async function categoriesOf(
  transaction: Transaction,
  groupId: string,
  month: string | null,
): Promise<Choice[]> {
  const found = await transaction
    .selectDistinctOn([periodCategories.categoryId], {
      id: periodCategories.categoryId,
      name: periodCategories.name,
    })
    .from(periodCategories)
    .where(
      and(
        eq(periodCategories.groupId, groupId),
        month === null ? undefined : eq(periodCategories.month, month),
      ),
    )
    .orderBy(asc(periodCategories.categoryId), desc(periodCategories.month));
  return found.toSorted((first, second) => first.name.localeCompare(second.name, 'en'));
}

/** `month` is `null` for a search across months. */
export function recordChoices(
  headers: Headers,
  { groupId, month }: { groupId: string; month: string | null },
): Promise<RecordChoices | null> {
  return readAsMember(headers, groupId, async (transaction) => {
    if (month !== null && !isMonth(month)) {
      return null;
    }
    const counted =
      month === null
        ? await everyMember(transaction, groupId)
        : await membersIn(transaction, groupId, month);
    return {
      members: counted.map(({ id, name }) => ({ id, name })),
      categories: await categoriesOf(transaction, groupId, month),
    };
  });
}
