// The figures an Archive saves of a month, in the three tables that hold them.
// The month's incomes, names, amounts and records stay where they are, frozen
// with it.
import { and, asc, eq } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import { settlementOf } from '../calculations/period.ts';
import type { MonthResults } from '../calculations/results.ts';
import type { Transaction } from '../database/database.ts';
import {
  archivedAmountsOwed,
  archivedQuotas,
  members,
  settlements,
  users,
} from '../database/schema.ts';

const ofMonth = (
  table: { groupId: AnyPgColumn; month: AnyPgColumn },
  groupId: string,
  month: string,
) => and(eq(table.groupId, groupId), eq(table.month, month));

/** A Member's saved Settlement in one month. */
export interface SavedSettlement {
  memberId: string;
  name: string;
  /** Their position among the month's Members, which gives their colour. */
  colorIndex: number;
  /** What they paid minus their Budget Quotas. */
  cents: number;
}

/** Each archived month's Settlements, by month, in the order it counts its Members. */
export async function savedSettlements(
  transaction: Transaction,
  groupId: string,
): Promise<Map<string, SavedSettlement[]>> {
  const rows = await transaction
    .select({
      month: settlements.month,
      memberId: settlements.memberId,
      name: users.name,
      paid: settlements.paidCents,
      quota: settlements.quotaCents,
    })
    .from(settlements)
    .innerJoin(members, eq(members.id, settlements.memberId))
    .innerJoin(users, eq(users.id, members.userId))
    .where(eq(settlements.groupId, groupId))
    .orderBy(asc(members.joinedAt), asc(members.id));
  return new Map(
    [...Map.groupBy(rows, (row) => row.month)].map(([month, ofMonthRows]) => [
      month,
      ofMonthRows.map(({ memberId, name, paid, quota }, colorIndex) => ({
        memberId,
        name,
        colorIndex,
        cents: settlementOf({ paid, quota }),
      })),
    ]),
  );
}

/** Saves the results of a month that has none saved. */
export async function saveResults(
  transaction: Transaction,
  groupId: string,
  month: string,
  results: MonthResults,
): Promise<void> {
  const at = { groupId, month };
  const saved = results.members.map(({ id, incomePercentage, paid, quota }) => ({
    ...at,
    memberId: id,
    paidCents: paid,
    quotaCents: quota,
    incomePercentage: String(incomePercentage),
  }));
  const quotas = results.quotas.map(({ categoryId, memberId, quota }) => ({
    ...at,
    categoryId,
    memberId,
    quotaCents: quota,
  }));
  const owed = results.amountsOwed.map(({ senderId, receiverId, amount }) => ({
    ...at,
    fromMemberId: senderId,
    toMemberId: receiverId,
    amountCents: amount,
  }));
  // An insert takes at least one row.
  if (saved.length > 0) {
    await transaction.insert(settlements).values(saved);
  }
  if (quotas.length > 0) {
    await transaction.insert(archivedQuotas).values(quotas);
  }
  if (owed.length > 0) {
    await transaction.insert(archivedAmountsOwed).values(owed);
  }
}

/** Deletes what was saved of a month. */
export async function deleteResults(
  transaction: Transaction,
  groupId: string,
  month: string,
): Promise<void> {
  for (const table of [settlements, archivedQuotas, archivedAmountsOwed]) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- one connection runs one query at a time
    await transaction.delete(table).where(ofMonth(table, groupId, month));
  }
}

/** An archived month's results as they were saved. */
export async function savedResults(
  transaction: Transaction,
  groupId: string,
  month: string,
): Promise<MonthResults> {
  const saved = await transaction
    .select({
      id: settlements.memberId,
      incomePercentage: settlements.incomePercentage,
      paid: settlements.paidCents,
      quota: settlements.quotaCents,
    })
    .from(settlements)
    // In the order the month counts its Members.
    .innerJoin(members, eq(members.id, settlements.memberId))
    .where(ofMonth(settlements, groupId, month))
    .orderBy(asc(members.joinedAt), asc(members.id));
  const quotas = await transaction
    .select({
      categoryId: archivedQuotas.categoryId,
      memberId: archivedQuotas.memberId,
      quota: archivedQuotas.quotaCents,
    })
    .from(archivedQuotas)
    .where(ofMonth(archivedQuotas, groupId, month));
  const amountsOwed = await transaction
    .select({
      senderId: archivedAmountsOwed.fromMemberId,
      receiverId: archivedAmountsOwed.toMemberId,
      amount: archivedAmountsOwed.amountCents,
    })
    .from(archivedAmountsOwed)
    .where(ofMonth(archivedAmountsOwed, groupId, month))
    .orderBy(asc(archivedAmountsOwed.fromMemberId), asc(archivedAmountsOwed.toMemberId));
  return {
    members: saved.map(({ id, incomePercentage, paid, quota }) => ({
      id,
      incomePercentage: Number(incomePercentage),
      paid,
      quota,
    })),
    quotas: quotas.map(({ categoryId, memberId, quota }) => ({
      categoryId,
      memberId,
      percentage: null,
      quota,
    })),
    amountsOwed,
  };
}
