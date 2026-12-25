// Recording, changing and deleting Expenses, in any Open Period that has the
// category and counts the payer. An Expense counts in the month of its date.
import { and, eq } from 'drizzle-orm';
import { isRealDay, monthOf } from '../calendar/months.ts';
import { isUuid, type database, type Transaction } from '../database/database.ts';
import { expenses, periodCategories, periodMembers } from '../database/schema.ts';
import { isStorableCents } from '../money/money.ts';
import type { Refusal } from '../permissions/change-group.ts';
import { may, type Actor } from '../permissions/permissions.ts';
import type { NotWritten } from './month-access.ts';
import { writeRecord } from './record-writes.ts';

export interface ExpenseInput {
  groupId: string;
  /** The browser chooses a new one, so that trying again saves the same Expense. */
  expenseId: string;
  description: string;
  amountCents: number;
  date: string;
  categoryId: string;
  payerId: string;
}

type ExpenseSave =
  | { outcome: 'done' }
  /** The month of the date doesn't count the payer. */
  | { outcome: 'not-counted' }
  /** The month of the date doesn't have the category. */
  | { outcome: 'no-category' }
  /** The Group has no Expense under this ID. */
  | { outcome: 'deleted' }
  | Refusal
  | NotWritten;

/** The fields as they are saved. */
function checked(input: ExpenseInput): ExpenseInput {
  const description = input.description.trim();
  if (![input.expenseId, input.categoryId, input.payerId].every((id) => isUuid(id))) {
    throw new Error('An Expense needs UUIDs for itself, its category and its payer.');
  }
  if (description === '' || !isRealDay(input.date)) {
    throw new Error('An Expense needs a description and a date.');
  }
  if (!isStorableCents(input.amountCents) || input.amountCents === 0) {
    throw new Error('An Expense is a whole number of cents above 0.');
  }
  return { ...input, description };
}

/** The Group's Expense under this ID, which has to be a UUID. */
function looking(groupId: string, expenseId: string) {
  return async (reader: Transaction | typeof database) => {
    const found =
      isUuid(groupId) && isUuid(expenseId)
        ? await reader
            .select({ date: expenses.date, payerId: expenses.payerId })
            .from(expenses)
            .where(and(eq(expenses.groupId, groupId), eq(expenses.id, expenseId)))
        : [];
    return found[0];
  };
}

type Kept = NonNullable<Awaited<ReturnType<ReturnType<typeof looking>>>>;

/** Why the month of the date can't take it, if it can't. */
async function unfit(
  transaction: Transaction,
  { groupId, date, payerId, categoryId }: ExpenseInput,
): Promise<'not-counted' | 'no-category' | null> {
  const month = monthOf(date);
  const counted = and(
    eq(periodMembers.groupId, groupId),
    eq(periodMembers.month, month),
    eq(periodMembers.memberId, payerId),
  );
  if ((await transaction.$count(periodMembers, counted)) === 0) {
    return 'not-counted';
  }
  const inMonth = and(
    eq(periodCategories.groupId, groupId),
    eq(periodCategories.month, month),
    eq(periodCategories.categoryId, categoryId),
  );
  return (await transaction.$count(periodCategories, inMonth)) === 0 ? 'no-category' : null;
}

/** Writes the Expense over `kept`, or as a new one. */
async function store(
  transaction: Transaction,
  actor: Actor,
  { input, kept }: { input: ExpenseInput; kept: Kept | undefined },
): Promise<ExpenseSave> {
  const payers = [input.payerId, ...(kept === undefined ? [] : [kept.payerId])];
  if (!payers.every((payerId) => may(actor, 'record-expense', [payerId]))) {
    return { outcome: 'refused', role: actor.role };
  }
  const why = await unfit(transaction, input);
  if (why !== null) {
    return { outcome: why };
  }
  const { expenseId: id, groupId, ...fields } = input;
  if (kept === undefined) {
    const added = await transaction
      .insert(expenses)
      .values({ id, groupId, ...fields })
      // The ID is taken by an Expense elsewhere.
      .onConflictDoNothing()
      .returning({ id: expenses.id });
    return { outcome: added.length > 0 ? 'done' : 'deleted' };
  }
  await transaction
    .update(expenses)
    .set(fields)
    .where(and(eq(expenses.groupId, groupId), eq(expenses.id, id)));
  return { outcome: 'done' };
}

/** Saves the form's fields. Only a new Expense may be one the Group doesn't have yet. */
async function save(
  headers: Headers,
  { sent, isNew }: { sent: ExpenseInput; isNew: boolean },
): Promise<ExpenseSave> {
  const input = checked(sent);
  const saved = await writeRecord(headers, {
    groupId: input.groupId,
    dates: [input.date],
    look: looking(input.groupId, input.expenseId),
    write: (transaction, actor, kept): Promise<ExpenseSave> =>
      kept === undefined && !isNew
        ? Promise.resolve({ outcome: 'deleted' })
        : store(transaction, actor, { input, kept }),
  });
  return saved;
}

/** A new Expense. Sent again after an answer that got lost, it changes the one that is there. */
export function createExpense(headers: Headers, sent: ExpenseInput): Promise<ExpenseSave> {
  return save(headers, { sent, isNew: true });
}

export function editExpense(headers: Headers, sent: ExpenseInput): Promise<ExpenseSave> {
  return save(headers, { sent, isNew: false });
}

export async function deleteExpense(
  headers: Headers,
  { groupId, expenseId }: { groupId: string; expenseId: string },
): Promise<ExpenseSave> {
  const deleted = await writeRecord(headers, {
    groupId,
    dates: [],
    look: looking(groupId, expenseId),
    write: async (transaction, actor, kept): Promise<ExpenseSave> => {
      // Gone already, maybe by a try whose answer got lost: that is what was asked.
      if (kept === undefined) {
        return { outcome: 'done' };
      }
      if (!may(actor, 'delete-expense', [kept.payerId])) {
        return { outcome: 'refused', role: actor.role };
      }
      await transaction
        .delete(expenses)
        .where(and(eq(expenses.groupId, groupId), eq(expenses.id, expenseId)));
      return { outcome: 'done' };
    },
  });
  return deleted;
}
