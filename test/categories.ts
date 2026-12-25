// What database tests of Budget Categories share. Import it only from them: it
// loads the app, which reads its settings on import. Their Group is the one of
// rent-flat.ts, and their today is 15 April.
import { randomUUID } from 'node:crypto';
import { and, asc, eq } from 'drizzle-orm';
import { database } from '../src/database/database.ts';
import { periodCategories } from '../src/database/schema.ts';
import { archivePeriod } from '../src/periods/archive.ts';
import { writeToPeriods } from '../src/periods/write.ts';
import { createCategory } from '../src/server/categories.ts';
import { openGroup } from '../src/server/groups.ts';
import { periodOf } from './groups.ts';
import { rentFlat } from './rent-flat.ts';

type Flat = Awaited<ReturnType<typeof rentFlat>>;

/** What the dialog sends for a new category, unless a test says otherwise. */
export function food({ groupId }: Flat) {
  return {
    groupId,
    month: '2026-04-01',
    categoryId: randomUUID(),
    name: 'Food',
    icon: 'groceries',
    amountCents: 30_000,
    showsAmountsOwed: false,
    selection: 'everyone' as const,
  };
}

/** What the dialog sends when only Rent's amount was changed. */
export function rentAt({ groupId, rent }: Flat, amountCents: number) {
  return {
    groupId,
    month: '2026-04-01',
    categoryId: rent,
    name: 'Rent',
    icon: 'rent',
    amountCents,
    showsAmountsOwed: false,
    selection: null,
  };
}

/** The category as one month has it, or nothing. */
export async function categoryIn({ groupId }: Flat, month: string, name = 'Food') {
  const { categories } = await periodOf(groupId, month);
  return categories.find((category) => category.name === name);
}

/** Rent's flat in April, with Otto, who earns nothing, as a third Member. */
export async function flatOfThree() {
  const group = await rentFlat({ withOtto: true });
  await openGroup(group.people.Owner.headers, group.groupId);
  return group;
}

/** That, with Food for Mel and Olga but not Otto. */
export async function flatWithSubset() {
  const group = await flatOfThree();
  const input = { ...food(group), selection: [group.olga, group.mel] };
  await createCategory(group.people.Owner.headers, input);
  return { ...group, food: input.categoryId };
}

const monthOf = (groupId: string, month: string) =>
  and(eq(periodCategories.groupId, groupId), eq(periodCategories.month, month));

/**
 * Archives the month, saving its real results, without anyone logged in. Unlike
 * the server, it doesn't ask whether the month has ended.
 */
export async function archive(groupId: string, month: string): Promise<void> {
  const { outcome } = await writeToPeriods(groupId, [month], (transaction) =>
    archivePeriod(transaction, groupId, month),
  );
  if (outcome !== 'written') {
    throw new Error(`The month can't be archived: ${outcome}.`);
  }
}

/** Another name in one month only, which is what an undone Archive can leave. */
export async function renameIn(groupId: string, month: string, name: string): Promise<void> {
  await database.update(periodCategories).set({ name }).where(monthOf(groupId, month));
}

/** Makes every category of the month an Ending Category, as deleting one with records does. */
export async function endCategories(groupId: string, month: string): Promise<void> {
  await database.update(periodCategories).set({ isEnding: true }).where(monthOf(groupId, month));
}

/** Each month's name and amount of the category, oldest first. */
export async function history(categoryId: string) {
  const rows = await database
    .select()
    .from(periodCategories)
    .where(eq(periodCategories.categoryId, categoryId))
    .orderBy(asc(periodCategories.month));
  return rows.map((row) => [row.month, row.name, row.amountCents]);
}
