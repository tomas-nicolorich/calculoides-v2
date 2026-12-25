// The categories, Expenses and Transfers of a seeded Group, in the current month
// and in the ones before it.
import { randomUUID } from 'node:crypto';
import { and, eq, inArray } from 'drizzle-orm';
import { monthAfter } from '../src/calendar/months.ts';
import { currentMonth, today } from '../src/calendar/today.ts';
import { database } from '../src/database/database.ts';
import * as schema from '../src/database/schema.ts';
import { archiveMonth } from '../src/server/archives.ts';
import { createCategory } from '../src/server/categories.ts';
import { createExpense } from '../src/server/expenses.ts';
import { createTransfer } from '../src/server/transfers.ts';
import { check } from './seed-check.ts';
import * as data from './seed-spending.ts';

type Ids = Record<data.Spending['payer'], string>;

/** The seeded Members of the Group, by their first names. */
async function memberIds(groupId: string): Promise<Ids> {
  const rows = await database
    .select({ id: schema.members.id, email: schema.users.email })
    .from(schema.members)
    .innerJoin(schema.users, eq(schema.users.id, schema.members.userId))
    .where(eq(schema.members.groupId, groupId));
  const idOf = (person: string) => {
    const id = rows.find((row) => row.email === `${person}@example.com`)?.id;
    if (id === undefined) {
      throw new Error(`${person} is not in the Group.`);
    }
    return id;
  };
  return { ada: idOf('ada'), grace: idOf('grace'), alan: idOf('alan') };
}

async function addCategories(headers: Headers, groupId: string, ids: Ids): Promise<void> {
  const month = currentMonth();
  for (const { id, selection, ...fields } of Object.values(data.seededCategories)) {
    const picked = selection === 'everyone' ? selection : selection.map((person) => ids[person]);
    const category = { ...fields, groupId, month, categoryId: id, selection: picked };
    // oxlint-disable-next-line eslint/no-await-in-loop -- each write holds the Group's months
    check(fields.name, await createCategory(headers, category));
  }
}

/**
 * Counts the seeded Members in the month, with the incomes they have now. A
 * month that was there before keeps the ones it has.
 */
async function copyMembers(groupId: string, month: string, ids: Ids): Promise<void> {
  const table = schema.periodMembers;
  const now = and(
    eq(table.groupId, groupId),
    eq(table.month, currentMonth()),
    inArray(table.memberId, Object.values(ids)),
  );
  const counted = await database.select().from(table).where(now);
  await database
    .insert(table)
    .values(counted.map((row) => Object.assign(row, { month })))
    .onConflictDoNothing();
}

/**
 * No screen can make a past month, so this copies the seeded categories of the
 * current one into an earlier month, which it makes if the Group doesn't have it.
 */
async function copyToMonth(groupId: string, month: string, members: Ids): Promise<void> {
  await database.insert(schema.periods).values({ groupId, month }).onConflictDoNothing();
  await copyMembers(groupId, month, members);
  const ids = Object.values(data.seededCategories).map((category) => category.id);
  for (const table of [schema.periodCategories, schema.periodCategoryMembers]) {
    const seeded = and(
      eq(table.groupId, groupId),
      eq(table.month, currentMonth()),
      inArray(table.categoryId, ids),
    );
    // oxlint-disable-next-line eslint/no-await-in-loop -- the selections point at the categories
    const rows = await database.select().from(table).where(seeded);
    // oxlint-disable-next-line eslint/no-await-in-loop -- the selections point at the categories
    await database
      .insert(table)
      .values(rows.map((row) => Object.assign(row, { month })))
      .onConflictDoNothing();
  }
}

/** Records each Expense on the day that `dayOf` gives it. */
async function addExpenses(
  headers: Headers,
  { groupId, ids }: { groupId: string; ids: Ids },
  { spending, dayOf }: { spending: data.Spending[]; dayOf: (index: number) => string },
): Promise<void> {
  for (const [index, { payer, category, ...fields }] of spending.entries()) {
    const expense = {
      ...fields,
      groupId,
      expenseId: randomUUID(),
      categoryId: data.seededCategories[category].id,
      payerId: ids[payer],
      date: dayOf(index),
    };
    // oxlint-disable-next-line eslint/no-await-in-loop -- listed in the order they were recorded
    check(fields.description, await createExpense(headers, expense));
  }
}

/** A day of a month, from 1: `2026-03-01` and 15 give `2026-03-15`. */
const dayIn = (month: string, day: number) => `${month.slice(0, 8)}${String(day).padStart(2, '0')}`;

async function addRecords(headers: Headers, groupId: string, ids: Ids): Promise<void> {
  const group = { groupId, ids };
  const lastMonth = monthAfter(currentMonth(), -1);
  await addExpenses(headers, group, {
    spending: data.lastMonthSpending,
    dayOf: (index) => dayIn(lastMonth, index + 1),
  });
  // Never after today, which on the 1st of a month leaves only that day.
  const dayNow = Number(today().slice(8));
  await addExpenses(headers, group, {
    spending: data.thisMonthSpending,
    dayOf: (index) => dayIn(currentMonth(), Math.max(1, dayNow - index)),
  });
  await addTransfer(headers, group, today());
}

/** From Grace to Alan in Groceries. */
async function addTransfer(
  headers: Headers,
  { groupId, ids }: { groupId: string; ids: Ids },
  date: string,
): Promise<void> {
  const transfer = {
    groupId,
    transferId: randomUUID(),
    categoryId: data.seededCategories.groceries.id,
    giverId: ids.grace,
    receiverId: ids.alan,
    amountCents: data.seededTransferCents,
    date,
  };
  check('The Transfer', await createTransfer(headers, transfer));
}

/**
 * The month before last gets records and is archived, and the one before that
 * stays without any. A Group that has the month before last is left as it is.
 */
async function addOlderMonths(headers: Headers, groupId: string): Promise<void> {
  const month = monthAfter(currentMonth(), -2);
  const { periods } = schema;
  const thatMonth = and(eq(periods.groupId, groupId), eq(periods.month, month));
  if ((await database.$count(periods, thatMonth)) > 0) {
    return;
  }
  const ids = await memberIds(groupId);
  await copyToMonth(groupId, month, ids);
  await copyToMonth(groupId, monthAfter(month, -1), ids);
  const group = { groupId, ids };
  await addExpenses(headers, group, {
    spending: data.archivedSpending,
    dayOf: (index) => dayIn(month, index + 1),
  });
  await addTransfer(headers, group, dayIn(month, data.archivedSpending.length));
  check('The Archive', await archiveMonth(headers, { groupId, month }));
}

/** Categories, Expenses in this month and the last, and a Transfer. */
async function addRecentMonths(headers: Headers, groupId: string): Promise<void> {
  const { categories } = schema;
  const mine = and(
    eq(categories.groupId, groupId),
    eq(categories.id, data.seededCategories.rent.id),
  );
  if ((await database.$count(categories, mine)) > 0) {
    return;
  }
  const ids = await memberIds(groupId);
  await addCategories(headers, groupId, ids);
  await copyToMonth(groupId, monthAfter(currentMonth(), -1), ids);
  await addRecords(headers, groupId, ids);
}

/**
 * Gives the Group something to look at: a month without records, an archived
 * one, one to archive and the current one. `headers` are the Owner's. What a
 * Group already has is left as it is, so changes made since are kept.
 */
export async function seedRecords(headers: Headers, groupId: string): Promise<void> {
  await addRecentMonths(headers, groupId);
  await addOlderMonths(headers, groupId);
}
