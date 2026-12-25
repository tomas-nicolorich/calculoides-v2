// Creating and editing Budget Categories. A change applies from the Current
// Period on, and past Open Periods keep what they had. Only a new name shows in
// every Open Period.
import { and, eq, gte, inArray, isNull } from 'drizzle-orm';
import { currentMonth } from '../calendar/today.ts';
import { isUuid, type Transaction } from '../database/database.ts';
import { categories, periodCategories, periods } from '../database/schema.ts';
import { isStorableCents } from '../money/money.ts';
import type { Refusal } from '../permissions/change-group.ts';
import { may, type Action } from '../permissions/permissions.ts';
import { selectionIn, writeSelection, type Selection } from './category-selection.ts';
import { writeAsMember, type NotWritten } from './month-access.ts';

/** What a category's form holds, apart from who it applies to. */
interface CategoryFields {
  groupId: string;
  /** The browser chooses a new one, so that trying again saves the same category. */
  categoryId: string;
  name: string;
  icon: string;
  amountCents: number;
  /** "Show who owes whom". */
  showsAmountsOwed: boolean;
}

export interface NewCategory extends CategoryFields {
  selection: Selection;
}

export interface CategoryChange extends CategoryFields {
  /** `null`: the form didn't change who the category applies to. */
  selection: Selection | null;
}

type CategorySave =
  | { outcome: 'done' }
  /** A picked Member isn't a current Member of the Group. */
  | { outcome: 'not-a-member' }
  | { outcome: 'nobody-selected' }
  /** The current month doesn't have the category. */
  | { outcome: 'deleted' }
  | Refusal
  | NotWritten;

/** The month the change starts with, which is the current one. */
interface Target {
  groupId: string;
  month: string;
  categoryId: string;
}

/** The fields as they are saved. */
function checked<Input extends CategoryFields>(input: Input): Input {
  const name = input.name.trim();
  if (!isUuid(input.categoryId) || name === '' || input.icon === '') {
    throw new Error('A category needs a UUID, a name and an icon.');
  }
  if (!isStorableCents(input.amountCents)) {
    throw new Error('An amount is a whole number of cents, 0 or more.');
  }
  return { ...input, name };
}

/** The category's rows, in every month. */
function rowsOf({ groupId, categoryId }: Target) {
  return and(eq(periodCategories.groupId, groupId), eq(periodCategories.categoryId, categoryId));
}

async function renameOpenMonths(transaction: Transaction, target: Target, name: string) {
  const open = transaction
    .select({ month: periods.month })
    .from(periods)
    .where(and(eq(periods.groupId, target.groupId), isNull(periods.archivedAt)));
  await transaction
    .update(periodCategories)
    .set({ name })
    .where(and(rowsOf(target), inArray(periodCategories.month, open)));
}

async function keptIn(transaction: Transaction, target: Target) {
  const [kept] = await transaction
    .select()
    .from(periodCategories)
    .where(and(rowsOf(target), eq(periodCategories.month, target.month)));
  return kept;
}

/** The category's ID, unless another category anywhere has it. */
async function claimId(transaction: Transaction, { groupId, categoryId }: Target) {
  const added = await transaction
    .insert(categories)
    .values({ id: categoryId, groupId })
    .onConflictDoNothing()
    .returning({ id: categories.id });
  return added.length > 0;
}

type Kept = NonNullable<Awaited<ReturnType<typeof keptIn>>>;

async function change(
  transaction: Transaction,
  target: Target,
  { input, kept }: { input: CategoryChange; kept: Kept },
): Promise<CategorySave> {
  const resolved = await selectionIn(transaction, target, {
    kept,
    selection: input.selection,
  });
  if (resolved.outcome !== 'resolved') {
    return resolved;
  }
  const { name, icon, amountCents, showsAmountsOwed } = input;
  await transaction
    .update(periodCategories)
    .set({ icon, amountCents, showsAmountsOwed })
    .where(and(rowsOf(target), gte(periodCategories.month, target.month)));
  // Only a new name reaches the past: a month whose Archive was undone keeps its own.
  if (name !== kept.name) {
    await renameOpenMonths(transaction, target, name);
  }
  if (resolved.selection !== null) {
    await writeSelection(transaction, target, resolved.selection);
  }
  return { outcome: 'done' };
}

async function addToMonths(
  transaction: Transaction,
  target: Target,
  input: NewCategory,
): Promise<CategorySave> {
  const resolved = await selectionIn(transaction, target, {
    kept: null,
    selection: input.selection,
  });
  if (resolved.outcome !== 'resolved' || resolved.selection === null) {
    return resolved.outcome === 'resolved' ? { outcome: 'nobody-selected' } : resolved;
  }
  if (!(await claimId(transaction, target))) {
    return { outcome: 'deleted' };
  }
  // A new month can start between choosing the date and getting the locks.
  const months = await transaction
    .select({ month: periods.month })
    .from(periods)
    .where(and(eq(periods.groupId, target.groupId), gte(periods.month, target.month)));
  const { name, icon, amountCents, showsAmountsOwed } = input;
  await transaction.insert(periodCategories).values(
    months.map(({ month }) => ({
      groupId: target.groupId,
      month,
      categoryId: target.categoryId,
      name,
      icon,
      amountCents,
      showsAmountsOwed,
      appliesToEveryone: resolved.selection === 'everyone',
    })),
  );
  await writeSelection(transaction, target, resolved.selection);
  return { outcome: 'done' };
}

/** Runs `write` for a Member who may do `action`, on the current month and the category. */
function save(
  headers: Headers,
  { action, groupId, categoryId }: { action: Action; groupId: string; categoryId: string },
  write: (transaction: Transaction, target: Target) => Promise<CategorySave>,
): Promise<CategorySave> {
  const month = currentMonth();
  const dates: [string] = [month];
  return writeAsMember(headers, { groupId, dates, holdsEveryMonth: true }, (transaction, actor) =>
    may(actor, action)
      ? write(transaction, { groupId, month, categoryId })
      : Promise.resolve({ outcome: 'refused', role: actor.role } as const),
  );
}

export async function createCategory(headers: Headers, sent: NewCategory): Promise<CategorySave> {
  const input = checked(sent);
  const saving = { ...input, action: 'create-category' } as const;
  const saved = await save(headers, saving, async (transaction, target) => {
    // Sent again after an answer that got lost: the category is there already.
    const kept = await keptIn(transaction, target);
    return kept === undefined
      ? addToMonths(transaction, target, input)
      : change(transaction, target, { input, kept });
  });
  return saved;
}

export async function editCategory(headers: Headers, sent: CategoryChange): Promise<CategorySave> {
  const input = checked(sent);
  const saving = { ...input, action: 'edit-category' } as const;
  const saved = await save(headers, saving, async (transaction, target) => {
    const kept = await keptIn(transaction, target);
    return kept === undefined
      ? { outcome: 'deleted' }
      : change(transaction, target, { input, kept });
  });
  return saved;
}
