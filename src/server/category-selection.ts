// Who a Budget Category applies to: everyone, which includes people who join
// later, or a Member Subset, which never grows. Only server/categories.ts uses
// it, inside its write.
import { and, eq, gte, inArray } from 'drizzle-orm';
import type { Transaction } from '../database/database.ts';
import {
  members,
  periodCategories,
  periodCategoryMembers,
  periodMembers,
} from '../database/schema.ts';
import type { CategoryInMonth } from './month-access.ts';

/** `'everyone'`, or the IDs of the current Members picked. */
export type Selection = 'everyone' | string[];

type Refused = { outcome: 'not-a-member' } | { outcome: 'nobody-selected' };

/** The IDs of the Member Subset the category has in the month. */
async function subsetIn(transaction: Transaction, { groupId, month, categoryId }: CategoryInMonth) {
  const rows = await transaction
    .select({ memberId: periodCategoryMembers.memberId })
    .from(periodCategoryMembers)
    .where(
      and(
        eq(periodCategoryMembers.groupId, groupId),
        eq(periodCategoryMembers.month, month),
        eq(periodCategoryMembers.categoryId, categoryId),
      ),
    );
  return new Set(rows.map((row) => row.memberId));
}

/** Who the month counts: those still in the Group, and those who left in it. */
async function countedIn(transaction: Transaction, { groupId, month }: CategoryInMonth) {
  const counted = await transaction
    .select({ id: members.id, leftAt: members.leftAt })
    .from(periodMembers)
    .innerJoin(members, eq(members.id, periodMembers.memberId))
    .where(and(eq(periodMembers.groupId, groupId), eq(periodMembers.month, month)));
  return {
    current: counted.filter((member) => member.leftAt === null).map((member) => member.id),
    former: counted.filter((member) => member.leftAt !== null).map((member) => member.id),
  };
}

/** A category the form left as saved, which still needs someone in it. */
export async function savedSelection(
  transaction: Transaction,
  target: CategoryInMonth,
  { appliesToEveryone }: { appliesToEveryone: boolean },
): Promise<{ outcome: 'resolved'; selection: null } | Refused> {
  const hasSomeone = appliesToEveryone || (await subsetIn(transaction, target)).size > 0;
  return hasSomeone ? { outcome: 'resolved', selection: null } : { outcome: 'nobody-selected' };
}

/**
 * Who to save for who the form picked. `kept` is the category as the month has
 * it now, or `null` for a new one. A Former Member who is in it stays in it for
 * the month they left, whatever is picked.
 */
export async function pickedSelection(
  transaction: Transaction,
  target: CategoryInMonth,
  { kept, selection }: { kept: { appliesToEveryone: boolean } | null; selection: Selection },
): Promise<{ outcome: 'resolved'; selection: Selection } | Refused> {
  if (selection === 'everyone') {
    return { outcome: 'resolved', selection };
  }
  const picked = new Set(selection);
  if (picked.size === 0) {
    return { outcome: 'nobody-selected' };
  }
  const { current, former } = await countedIn(transaction, target);
  if (![...picked].every((id) => current.includes(id))) {
    return { outcome: 'not-a-member' };
  }
  // A list stays a Member Subset even when it names every current Member: the
  // form may have been opened while someone else was still in the Group.
  const subset = await subsetIn(transaction, target);
  const staying =
    kept === null ? [] : former.filter((id) => kept.appliesToEveryone || subset.has(id));
  return { outcome: 'resolved', selection: [...picked, ...staying] };
}

/** Saves it in the month and every later one, each with the Members it counts. */
export async function writeSelection(
  transaction: Transaction,
  { groupId, month, categoryId }: CategoryInMonth,
  selection: Selection,
): Promise<void> {
  await transaction
    .update(periodCategories)
    .set({ appliesToEveryone: selection === 'everyone' })
    .where(
      and(
        eq(periodCategories.groupId, groupId),
        eq(periodCategories.categoryId, categoryId),
        gte(periodCategories.month, month),
      ),
    );
  await transaction
    .delete(periodCategoryMembers)
    .where(
      and(
        eq(periodCategoryMembers.groupId, groupId),
        eq(periodCategoryMembers.categoryId, categoryId),
        gte(periodCategoryMembers.month, month),
      ),
    );
  if (selection === 'everyone') {
    return;
  }
  // An Ending Category isn't in a later month, so only the months that have it.
  const rows = await transaction
    .select({ month: periodMembers.month, memberId: periodMembers.memberId })
    .from(periodMembers)
    .innerJoin(
      periodCategories,
      and(
        eq(periodCategories.groupId, periodMembers.groupId),
        eq(periodCategories.month, periodMembers.month),
        eq(periodCategories.categoryId, categoryId),
      ),
    )
    .where(
      and(
        eq(periodMembers.groupId, groupId),
        gte(periodMembers.month, month),
        inArray(periodMembers.memberId, selection),
      ),
    );
  if (rows.length > 0) {
    await transaction
      .insert(periodCategoryMembers)
      .values(rows.map((row) => Object.assign(row, { groupId, categoryId })));
  }
}
