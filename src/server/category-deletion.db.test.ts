// Deleting a Budget Category and "Keep category", and what the month itself, the
// months before and the months after then hold. Records added while it happens
// are in category-deletion-races.db.test.ts.
import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { archive, categoryIn, flatWithSubset, food } from '../../test/categories.ts';
import {
  keep,
  makeEnding,
  namesIn,
  openInMay,
  remove,
  type Flat,
} from '../../test/category-deletion.ts';
import { records } from '../../test/deletion-records.ts';
import { periodOf } from '../../test/groups.ts';
import { ownTransaction, untilWaiting } from '../../test/locks.ts';
import { quotasOf } from '../../test/rent-flat.ts';
import { createCategory } from './categories.ts';

const done = { outcome: 'done' } as const;
const february = '2026-02-01';
const march = '2026-03-01';
const april = '2026-04-01';
const may = '2026-05-01';
const ended = { outcome: 'ended', month: april } as const;

/** Today is 15 April. */
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-04-15T12:00:00Z') });
});

afterEach(() => {
  vi.useRealTimers();
});

async function endingFood(): Promise<Flat> {
  const group = await flatWithSubset();
  await makeEnding(group);
  return group;
}

describe('deleting a category with no records this month', () => {
  it('takes it out of the current month at once, with its Member Subset', async () => {
    const group = await flatWithSubset();

    await expect(remove(group)).resolves.toStrictEqual(done);

    await expect(namesIn(group, april)).resolves.toStrictEqual(['Rent']);
  });

  it('counts a delete sent again as done', async () => {
    const group = await flatWithSubset();
    await remove(group);

    await expect(remove(group)).resolves.toStrictEqual(done);
    await expect(remove(group, randomUUID())).resolves.toStrictEqual(done);
    await expect(namesIn(group, april)).resolves.toStrictEqual(['Rent']);
  });

  it('leaves no later month with it', async () => {
    const group = await flatWithSubset();
    await remove(group);

    await openInMay(group);

    await expect(namesIn(group, may)).resolves.toStrictEqual(['Rent']);
  });
});

describe.each(records)('deleting a category with $name this month', ({ add }) => {
  async function deleted(): Promise<Flat> {
    const group = await flatWithSubset();
    await add(group);
    await expect(remove(group)).resolves.toStrictEqual(done);
    return group;
  }

  it('makes it an Ending Category, which stays with its records', async () => {
    const group = await deleted();

    await expect(categoryIn(group, april)).resolves.toMatchObject({
      isEnding: true,
      amountCents: 30_000,
      selected: ['Mel Member', 'Olga Owner'],
    });
    await expect(categoryIn(group, april, 'Rent')).resolves.toMatchObject({ isEnding: false });
  });

  it('still takes records dated in the current month', async () => {
    const group = await deleted();

    await expect(add(group, { date: '2026-04-15' })).resolves.toStrictEqual(done);
  });

  it('does not copy it, or who it applies to, to the next month', async () => {
    const group = await deleted();

    await openInMay(group);

    await expect(namesIn(group, may)).resolves.toStrictEqual(['Rent']);
    await expect(categoryIn(group, april)).resolves.toMatchObject({ isEnding: true });
  });
});

describe.each([
  { had: 'records', spend: true },
  { had: 'no records', spend: false },
])('deleting a category with $had this month, for past months', ({ spend }) => {
  /** Deletes Rent, which every month has, with records in March. */
  async function deletedRent() {
    const group = await flatWithSubset();
    for (const { add } of records) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- one after another
      await add(group, { categoryId: group.rent, date: '2026-03-10' });
      if (spend) {
        // oxlint-disable-next-line eslint/no-await-in-loop -- one after another
        await add(group, { categoryId: group.rent });
      }
    }
    await archive(group.groupId, february);
    const before = {
      february: await periodOf(group.groupId, february),
      march: await periodOf(group.groupId, march),
      quotas: await quotasOf(group.groupId, group.mel),
    };
    await remove(group, group.rent);
    return { group, before };
  }

  it('keeps it, its quotas and its records in a past Open Period', async () => {
    const { group, before } = await deletedRent();

    await expect(periodOf(group.groupId, march)).resolves.toStrictEqual(before.march);
    const [first] = await quotasOf(group.groupId, group.mel);
    expect(first).toStrictEqual(before.quotas[0]);
    expect(first?.[0]).toBe(march);
  });

  it('does not change an archived month', async () => {
    const { group, before } = await deletedRent();

    await expect(periodOf(group.groupId, february)).resolves.toStrictEqual(before.february);
  });

  it.each(records)('still takes $name in a past Open Period', async ({ add }) => {
    const { group } = await deletedRent();

    await expect(add(group, { categoryId: group.rent, date: '2026-03-20' })).resolves.toStrictEqual(
      done,
    );
  });
});

describe('a new category', () => {
  it('can reuse the name of one that left at once', async () => {
    const group = await flatWithSubset();
    await remove(group);
    const input = food(group);

    await expect(createCategory(group.people.Owner.headers, input)).resolves.toStrictEqual(done);

    await expect(categoryIn(group, april)).resolves.toMatchObject({
      categoryId: input.categoryId,
      isEnding: false,
    });
    await expect(namesIn(group, april)).resolves.toStrictEqual(['Food', 'Rent']);
  });

  it('can reuse the name of an Ending Category, which alone goes', async () => {
    const group = await endingFood();
    const input = food(group);

    await expect(createCategory(group.people.Owner.headers, input)).resolves.toStrictEqual(done);
    await openInMay(group);

    const { categories } = await periodOf(group.groupId, may);
    expect(categories.map(({ categoryId, name }) => [categoryId, name])).toStrictEqual([
      [input.categoryId, 'Food'],
      [group.rent, 'Rent'],
    ]);
  });
});

describe('"Keep category"', () => {
  it('undoes the delete, so that the next month has it', async () => {
    const group = await endingFood();

    await expect(keep(group)).resolves.toStrictEqual(done);

    await expect(categoryIn(group, april)).resolves.toMatchObject({ isEnding: false });
    await openInMay(group);
    await expect(categoryIn(group, may)).resolves.toMatchObject({
      isEnding: false,
      selected: ['Mel Member', 'Olga Owner'],
    });
  });

  it('counts a press sent again as done', async () => {
    const group = await endingFood();
    await keep(group);

    await expect(keep(group)).resolves.toStrictEqual(done);
  });

  it('cannot bring back a category that left at once', async () => {
    const group = await flatWithSubset();
    await remove(group);

    await expect(keep(group)).resolves.toStrictEqual({ outcome: 'deleted' });
    await expect(namesIn(group, april)).resolves.toStrictEqual(['Rent']);
  });
});

describe('after the month has ended', () => {
  it('"Keep category" changes nothing, and the category stays gone', async () => {
    const group = await endingFood();
    await openInMay(group);

    await expect(keep(group)).resolves.toStrictEqual(ended);

    await expect(categoryIn(group, april)).resolves.toMatchObject({ isEnding: true });
    await expect(namesIn(group, may)).resolves.toStrictEqual(['Rent']);
  });

  it('"Keep category" says so too when it is the first request of the new month', async () => {
    const group = await endingFood();
    vi.setSystemTime(new Date('2026-04-30T22:00:00Z'));

    await expect(keep(group)).resolves.toStrictEqual(ended);

    await expect(namesIn(group, may)).resolves.toStrictEqual(['Rent']);
  });

  it('a delete asked for in that month changes nothing', async () => {
    const group = await flatWithSubset();
    await openInMay(group);

    await expect(remove(group)).resolves.toStrictEqual(ended);

    await expect(namesIn(group, april)).resolves.toStrictEqual(['Food', 'Rent']);
    await expect(namesIn(group, may)).resolves.toStrictEqual(['Food', 'Rent']);
  });

  it('a "Keep category" that was waiting as the month turned changes nothing', async () => {
    // A minute before May in Madrid.
    vi.setSystemTime(new Date('2026-04-30T21:59:00Z'));
    const group = await endingFood();
    const other = await ownTransaction();
    await other.run('select 1 from periods where group_id = $1 for update', [group.groupId]);

    const kept = keep(group);
    await untilWaiting(1);
    vi.setSystemTime(new Date('2026-04-30T22:01:00Z'));
    await other.commit();

    await expect(kept).resolves.toStrictEqual(ended);
    await expect(categoryIn(group, april)).resolves.toMatchObject({ isEnding: true });
  });
});
