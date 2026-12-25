// A record added while its category is being deleted: the two transactions
// overlap, in either order, and the record is saved or refused, never lost. And
// a delete or "Keep category" that overlaps with the next month being created.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { categoryIn, flatWithSubset } from '../../test/categories.ts';
import { keep, makeEnding, namesIn, remove, type Flat } from '../../test/category-deletion.ts';
import { records } from '../../test/deletion-records.ts';
import { blockWrites, inTurn, untilWaiting } from '../../test/locks.ts';
import { openGroup } from './groups.ts';

const done = { outcome: 'done' } as const;
const march = '2026-03-01';
const april = '2026-04-01';
const may = '2026-05-01';

/** Today is 15 April. */
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-04-15T12:00:00Z') });
});

afterEach(() => {
  vi.useRealTimers();
});

describe.each(records)('$name added while the category is deleted', ({ table, add, stored }) => {
  /** A Member's record, in Food unless a test says otherwise. */
  const record = (group: Flat, categoryId?: string, date?: string) =>
    add(group, { categoryId, date, as: 'Member' });

  it('counts when it gets there first: the category stays until the month ends', async () => {
    const group = await flatWithSubset();

    await expect(
      inTurn(
        table,
        () => record(group),
        () => remove(group),
      ),
    ).resolves.toStrictEqual([done, done]);

    await expect(categoryIn(group, april)).resolves.toMatchObject({ isEnding: true });
    await expect(stored(group)).resolves.toBe(1);
  });

  it('is refused when the delete gets there first and the category leaves', async () => {
    const group = await flatWithSubset();

    await expect(
      inTurn(
        'period_categories',
        () => remove(group),
        () => record(group),
      ),
    ).resolves.toStrictEqual([done, { outcome: 'no-category' }]);

    await expect(categoryIn(group, april)).resolves.toBeUndefined();
    await expect(stored(group)).resolves.toBe(0);
  });

  it('is saved when the delete gets there first and the category is Ending', async () => {
    const group = await flatWithSubset();
    await record(group);

    await expect(
      inTurn(
        'period_categories',
        () => remove(group),
        () => record(group),
      ),
    ).resolves.toStrictEqual([done, done]);

    await expect(categoryIn(group, april)).resolves.toMatchObject({ isEnding: true });
    await expect(stored(group)).resolves.toBe(2);
  });

  it('is saved in a past month, which keeps the category', async () => {
    const group = await flatWithSubset();

    await expect(
      inTurn(
        'period_categories',
        () => remove(group, group.rent),
        () => record(group, group.rent, '2026-03-10'),
      ),
    ).resolves.toStrictEqual([done, done]);

    await expect(categoryIn(group, april, 'Rent')).resolves.toBeUndefined();
    await expect(categoryIn(group, march, 'Rent')).resolves.toBeDefined();
    await expect(stored(group)).resolves.toBe(1);
  });
});

/**
 * Starts `change`, a minute before May in Madrid, and while it is writing, lets
 * someone open the Group in May, which creates the month.
 */
async function asTheMonthTurns(group: Flat, change: () => Promise<unknown>): Promise<unknown> {
  const release = await blockWrites('period_categories');
  try {
    const changed = change();
    await untilWaiting(1);
    vi.setSystemTime(new Date('2026-04-30T22:01:00Z'));
    const opened = openGroup(group.people.Member.headers, group.groupId);
    await untilWaiting(2);
    await release();
    const [outcome] = await Promise.all([changed, opened]);
    return outcome;
  } finally {
    // Again does nothing: only a failure leaves the table blocked here.
    await release();
  }
}

describe('the next month, created while the category is changing', () => {
  /** A minute before May in Madrid. */
  beforeEach(() => {
    vi.setSystemTime(new Date('2026-04-30T21:59:00Z'));
  });

  it('waits for a delete, and does not copy the Ending Category', async () => {
    const group = await flatWithSubset();
    await records[0]?.add(group);

    await expect(asTheMonthTurns(group, () => remove(group))).resolves.toStrictEqual(done);

    await expect(namesIn(group, may)).resolves.toStrictEqual(['Rent']);
  });

  it('waits for "Keep category", and copies what was kept', async () => {
    const group = await flatWithSubset();
    await makeEnding(group);

    await expect(asTheMonthTurns(group, () => keep(group))).resolves.toStrictEqual(done);

    await expect(categoryIn(group, may)).resolves.toMatchObject({ isEnding: false });
  });
});
