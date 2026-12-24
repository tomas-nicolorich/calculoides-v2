// Deleting a Group while something else happens to it.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flat } from '../../test/flat.ts';
import { fullGroup, tablesOf } from '../../test/full-group.ts';
import { allAtOnce, blockWrites, untilWaiting } from '../../test/locks.ts';
import { database } from '../database/database.ts';
import { expenses, savingsGoals } from '../database/schema.ts';
import { createMissingPeriods } from '../periods/create.ts';
import { writeToPeriods } from '../periods/write.ts';
import { deleteGroup } from './groups.ts';

const april = '2026-04-01';
const today = '2026-04-15';

/** A full Group, and the delete its Owner sends. */
async function doomedGroup() {
  const { people } = await flat();
  const group = await fullGroup(people);
  const remove = () => deleteGroup(people.Owner.headers, { groupId: group.groupId });
  return { ...group, remove };
}

/** A delete that has locked the Group, and waits to delete its Expenses. */
async function heldDelete() {
  const { groupId, remove } = await doomedGroup();
  const release = await blockWrites('expenses');
  const deleting = remove();
  await untilWaiting(1);
  return {
    groupId,
    /** Lets the delete finish, and says what it answered. */
    finish: async () => {
      await release();
      return deleting;
    },
  };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-04-15T12:00:00Z') });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('deleting a Group while something else happens to it', () => {
  it('waits for a write to a month, and takes what it added along', async () => {
    const { groupId, owner, categoryId, remove } = await doomedGroup();
    const written = Promise.withResolvers<void>();
    const commit = Promise.withResolvers<void>();
    const adding = writeToPeriods(groupId, [today], async (transaction) => {
      await transaction.insert(expenses).values({
        groupId,
        categoryId,
        payerId: owner,
        description: 'Late',
        amountCents: 5,
        date: today,
      });
      written.resolve();
      await commit.promise;
    });
    await written.promise;

    const deleting = remove();
    await untilWaiting(1);
    commit.resolve();

    await expect(adding).resolves.toMatchObject({ outcome: 'written' });
    await expect(deleting).resolves.toStrictEqual({ outcome: 'done' });
    await expect(tablesOf(groupId, 'something')).resolves.toStrictEqual([]);
  });

  it('makes a write to a month wait, which then finds no month', async () => {
    const held = await heldDelete();
    const write = vi.fn(() => Promise.resolve());

    const adding = writeToPeriods(held.groupId, [today], write);
    await untilWaiting(2);

    await expect(held.finish()).resolves.toStrictEqual({ outcome: 'done' });
    await expect(adding).resolves.toStrictEqual({ outcome: 'missing', month: april });
    expect(write).not.toHaveBeenCalled();
  });

  it('makes the creation of a new month wait, which then creates nothing', async () => {
    const held = await heldDelete();
    vi.setSystemTime(new Date('2026-05-01T12:00:00Z'));

    const creating = createMissingPeriods([held.groupId]);
    await untilWaiting(2);

    await expect(held.finish()).resolves.toStrictEqual({ outcome: 'done' });
    await expect(creating).resolves.toBe('2026-05-01');
    await expect(tablesOf(held.groupId, 'something')).resolves.toStrictEqual([]);
  });

  it('lets nothing be added to the Group meanwhile', async () => {
    const held = await heldDelete();

    // A writer that does no more than point at the Group.
    const adding = Promise.allSettled([
      database
        .insert(savingsGoals)
        .values({ groupId: held.groupId, name: 'Bed', targetCents: 100, targetMonth: april })
        .execute(),
    ]);
    await untilWaiting(2);

    await expect(held.finish()).resolves.toStrictEqual({ outcome: 'done' });
    await expect(adding).resolves.toMatchObject([
      { status: 'rejected', reason: { cause: { constraint: 'savings_goals_group_id_fkey' } } },
    ]);
  });

  it('deletes once when the Owner sends it twice at once', async () => {
    const { groupId, remove } = await doomedGroup();

    const outcomes = await allAtOnce('expenses', [remove, remove]);

    expect(outcomes).toContainEqual({ outcome: 'done' });
    expect(outcomes).toContainEqual({ outcome: 'refused', role: null });
    await expect(tablesOf(groupId, 'something')).resolves.toStrictEqual([]);
  });
});
