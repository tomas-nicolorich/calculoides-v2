// What database tests of deleting a category share. Import it only from them: it
// loads the app, which reads its settings on import. Their Group is the one of
// categories.ts, and their today is 15 April.
import { vi } from 'vitest';
import { deleteCategory, keepCategory } from '../src/server/category-deletion.ts';
import { openGroup } from '../src/server/groups.ts';
import type { flatWithSubset } from './categories.ts';
import { records } from './deletion-records.ts';
import { periodOf } from './groups.ts';

export type Flat = Awaited<ReturnType<typeof flatWithSubset>>;

/** What the Owner sends for Food, or another category, with April on screen. */
const inApril = ({ groupId, food }: Flat, categoryId: string = food) => ({
  groupId,
  categoryId,
  month: '2026-04-01',
});

/** The Owner presses Delete. */
export function remove(group: Flat, categoryId?: string) {
  return deleteCategory(group.people.Owner.headers, inApril(group, categoryId));
}

/** The Owner presses "Keep category". */
export function keep(group: Flat, categoryId?: string) {
  return keepCategory(group.people.Owner.headers, inApril(group, categoryId));
}

/** The month turns, and someone opens the Group. */
export async function openInMay({ groupId, people }: Flat): Promise<void> {
  vi.setSystemTime('2026-05-02T12:00:00Z');
  await openGroup(people.Owner.headers, groupId);
}

export async function namesIn({ groupId }: Flat, month: string): Promise<string[]> {
  const { categories } = await periodOf(groupId, month);
  return categories.map((category) => category.name);
}

/** An Expense in April is what makes Food an Ending Category. */
export async function makeEnding(group: Flat): Promise<void> {
  await records[0]?.add(group);
  await remove(group);
}
