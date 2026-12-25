// The Expenses a current Member sees: those of one month, or those between two
// dates across months, a page at a time, with the count and total of every match.
import { and, count, desc, eq, gte, lte, sum } from 'drizzle-orm';
import { isMonth, isRealDay } from '../calendar/months.ts';
import type { Transaction } from '../database/database.ts';
import { expenses, periodCategories, periods } from '../database/schema.ts';
import { may, type Actor, type Role } from '../permissions/permissions.ts';
import { readAsMember } from './month-access.ts';
import { idOrNone, readAll, readPage, recordsPerPage } from './record-pages.ts';
import type { RecordMember } from './record-people.ts';

export interface ExpenseQuery {
  groupId: string;
  /** The month on screen, which counts only without dates. */
  month: string;
  memberId: string | null;
  categoryId: string | null;
  /** The first and the last day wanted. Either one searches across months. */
  from: string | null;
  to: string | null;
  /** From 1. */
  page: number;
}

interface ListedExpense {
  id: string;
  description: string;
  amountCents: number;
  date: string;
  category: { id: string; name: string; icon: string | null };
  payer: RecordMember;
  /** Whether the User may change and delete it. */
  canChange: boolean;
}

interface ExpensePage {
  /** Of the User who is asking. */
  role: Role;
  /** Newest first. */
  expenses: ListedExpense[];
  /** The one shown, which is the last one for a number past it. */
  page: number;
  pageSize: number;
  /** Every match, on whatever page. */
  count: number;
  totalCents: number;
}

/** The text if it can be a day, or `null`: a filter that isn't one is no filter. */
const dayOrNone = (text: string | null) => (text !== null && isRealDay(text) ? text : null);

/** Which Expenses the query asks for, or `null` if it names neither a month nor a date. */
function matching(query: ExpenseQuery) {
  const from = dayOrNone(query.from);
  const to = dayOrNone(query.to);
  const dated = from !== null || to !== null;
  if (!dated && !isMonth(query.month)) {
    return null;
  }
  const memberId = idOrNone(query.memberId);
  const categoryId = idOrNone(query.categoryId);
  return and(
    eq(expenses.groupId, query.groupId),
    dated ? undefined : eq(expenses.month, query.month),
    from === null ? undefined : gte(expenses.date, from),
    to === null ? undefined : lte(expenses.date, to),
    memberId === null ? undefined : eq(expenses.payerId, memberId),
    categoryId === null ? undefined : eq(expenses.categoryId, categoryId),
  );
}

type Wanted = Exclude<ReturnType<typeof matching>, null>;

/** The rows, newest first, each with what its own month says about it. */
function rowsOf(transaction: Transaction, wanted: Wanted) {
  return transaction
    .select({
      id: expenses.id,
      description: expenses.description,
      amountCents: expenses.amountCents,
      date: expenses.date,
      month: expenses.month,
      categoryId: expenses.categoryId,
      categoryName: periodCategories.name,
      icon: periodCategories.icon,
      payerId: expenses.payerId,
      archivedAt: periods.archivedAt,
    })
    .from(expenses)
    .innerJoin(
      periodCategories,
      and(
        eq(periodCategories.groupId, expenses.groupId),
        eq(periodCategories.month, expenses.month),
        eq(periodCategories.categoryId, expenses.categoryId),
      ),
    )
    .innerJoin(
      periods,
      and(eq(periods.groupId, expenses.groupId), eq(periods.month, expenses.month)),
    )
    .where(wanted)
    .orderBy(desc(expenses.date), desc(expenses.createdAt), desc(expenses.id));
}

/** A row as a list shows it. */
function listed(
  actor: Actor,
  row: Awaited<ReturnType<typeof rowsOf>>[number],
  payer: RecordMember,
): ListedExpense {
  return {
    id: row.id,
    description: row.description,
    amountCents: row.amountCents,
    date: row.date,
    category: { id: row.categoryId, name: row.categoryName, icon: row.icon },
    payer,
    canChange:
      row.archivedAt === null &&
      may(actor, 'record-expense', [row.payerId]) &&
      may(actor, 'delete-expense', [row.payerId]),
  };
}

/** Every Expense of one month, newest first. */
export async function monthExpenses(
  transaction: Transaction,
  actor: Actor,
  { groupId, month }: { groupId: string; month: string },
): Promise<ListedExpense[]> {
  const wanted = and(eq(expenses.groupId, groupId), eq(expenses.month, month));
  const query = rowsOf(transaction, wanted);
  const { rows, memberOf } = await readAll(transaction, actor, { groupId, month, query });
  return rows.map((row) => listed(actor, row, memberOf(row.payerId)));
}

async function read(
  transaction: Transaction,
  actor: Actor,
  { query, wanted }: { query: ExpenseQuery; wanted: Wanted },
): Promise<ExpensePage> {
  const [totals] = await transaction
    .select({ count: count(), total: sum(expenses.amountCents) })
    .from(expenses)
    .where(wanted);
  const { rows, memberOf, head } = await readPage(transaction, actor, {
    groupId: query.groupId,
    asked: query.page,
    count: totals?.count ?? 0,
    rowsAt: (page) =>
      rowsOf(transaction, wanted)
        .limit(recordsPerPage)
        .offset((page - 1) * recordsPerPage),
  });
  return {
    ...head,
    // A sum of whole numbers comes as text, because it can outgrow a column.
    totalCents: Number(totals?.total ?? 0),
    expenses: rows.map((row) => listed(actor, row, memberOf(row.month, row.payerId))),
  };
}

export function listExpenses(headers: Headers, query: ExpenseQuery): Promise<ExpensePage | null> {
  return readAsMember(headers, query.groupId, (transaction, actor) => {
    const wanted = matching(query);
    return wanted === null ? Promise.resolve(null) : read(transaction, actor, { query, wanted });
  });
}
