// The Owner's corrections of a past Open Period, which change that month alone.
import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { archive, food, history } from '../../test/categories.ts';
import { confirmRemoval } from '../../test/departures.ts';
import { periodOf } from '../../test/groups.ts';
import { rentFlat } from '../../test/rent-flat.ts';
import { createCategory } from './categories.ts';
import { correctAmount, correctIncomes } from './corrections.ts';
import { openGroup } from './groups.ts';

const done = { outcome: 'done' } as const;
const asMember = { outcome: 'refused', role: 'member' } as const;

/** Today is 15 April. */
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-04-15T12:00:00Z') });
});

afterEach(() => {
  vi.useRealTimers();
});

/** Rent's flat, whose February, March and April exist. */
async function flatInApril() {
  const group = await rentFlat();
  await openGroup(group.people.Owner.headers, group.groupId);
  return group;
}

/** Mel's and Olga's incomes in each of the three months, oldest first. */
async function incomesOf({ groupId }: { groupId: string }) {
  const months = ['2026-02-01', '2026-03-01', '2026-04-01'];
  const periods = await Promise.all(months.map((month) => periodOf(groupId, month)));
  return periods.map(({ members }) => members.map((member) => member.incomeCents));
}

/** Mel then Olga, as `periodOf` sorts them. */
const unchanged = [100_000, 300_000];

describe('the Owner correcting incomes in a past Open Period', () => {
  it('changes that month only', async () => {
    const group = await flatInApril();
    const { groupId, people, mel } = group;

    await expect(
      correctIncomes(people.Owner.headers, {
        groupId,
        month: '2026-03-01',
        incomes: [{ memberId: mel, incomeCents: 120_000 }],
      }),
    ).resolves.toStrictEqual(done);

    await expect(incomesOf(group)).resolves.toStrictEqual([
      unchanged,
      [120_000, 300_000],
      unchanged,
    ]);
  });

  it('creates the missing months first, so that they keep the old figures', async () => {
    const group = await rentFlat();
    const { groupId, people, mel } = group;

    await correctIncomes(people.Owner.headers, {
      groupId,
      month: '2026-02-01',
      incomes: [{ memberId: mel, incomeCents: 0 }],
    });

    await expect(incomesOf(group)).resolves.toStrictEqual([[0, 300_000], unchanged, unchanged]);
  });

  it('reaches a Former Member in a month that counts them', async () => {
    const group = await flatInApril();
    const { groupId, people, mel } = group;
    await confirmRemoval(people.Owner.headers, { groupId, memberId: mel });

    await expect(
      correctIncomes(people.Owner.headers, {
        groupId,
        month: '2026-03-01',
        incomes: [{ memberId: mel, incomeCents: 50_000 }],
      }),
    ).resolves.toStrictEqual(done);

    await expect(incomesOf(group)).resolves.toStrictEqual([
      unchanged,
      [50_000, 300_000],
      unchanged,
    ]);
  });

  it.each(['nonsense', randomUUID()])(
    'saves none when one of them, "%s", is no Member of the month',
    async (stranger) => {
      const group = await flatInApril();
      const { groupId, people, olga } = group;

      await expect(
        correctIncomes(people.Owner.headers, {
          groupId,
          month: '2026-03-01',
          incomes: [
            { memberId: olga, incomeCents: 1 },
            { memberId: stranger, incomeCents: 1 },
          ],
        }),
      ).resolves.toStrictEqual({ outcome: 'not-a-member' });

      await expect(incomesOf(group)).resolves.toStrictEqual([unchanged, unchanged, unchanged]);
    },
  );

  it.each([-1, 1.5, 2_147_483_648, Number.NaN])(
    'saves none when one of them is %d cents',
    async (incomeCents) => {
      const group = await flatInApril();
      const { groupId, people, olga, mel } = group;

      await expect(
        correctIncomes(people.Owner.headers, {
          groupId,
          month: '2026-03-01',
          incomes: [
            { memberId: olga, incomeCents: 1 },
            { memberId: mel, incomeCents },
          ],
        }),
      ).rejects.toThrow('An income is a whole number of cents, 0 or more.');

      await expect(incomesOf(group)).resolves.toStrictEqual([unchanged, unchanged, unchanged]);
    },
  );
});

describe('the Owner correcting a category’s amount in a past Open Period', () => {
  it('changes that month only, and nothing else about the category', async () => {
    const group = await flatInApril();
    const { groupId, people, rent } = group;
    const before = await periodOf(groupId, '2026-03-01');

    await expect(
      correctAmount(people.Owner.headers, {
        groupId,
        month: '2026-03-01',
        categoryId: rent,
        amountCents: 90_000,
      }),
    ).resolves.toStrictEqual(done);

    await expect(history(rent)).resolves.toStrictEqual([
      ['2026-02-01', 'Rent', 100_000],
      ['2026-03-01', 'Rent', 90_000],
      ['2026-04-01', 'Rent', 100_000],
    ]);
    await expect(periodOf(groupId, '2026-03-01')).resolves.toStrictEqual({
      ...before,
      categories: [{ ...before.categories[0], amountCents: 90_000 }],
    });
  });

  it('creates the missing months first, so that they keep the old amount', async () => {
    const { groupId, people, rent } = await rentFlat();

    await correctAmount(people.Owner.headers, {
      groupId,
      month: '2026-02-01',
      categoryId: rent,
      amountCents: 0,
    });

    await expect(history(rent)).resolves.toStrictEqual([
      ['2026-02-01', 'Rent', 0],
      ['2026-03-01', 'Rent', 100_000],
      ['2026-04-01', 'Rent', 100_000],
    ]);
  });

  it.each(['nonsense', randomUUID()])(
    'is refused for "%s", which is no category of the month',
    async (categoryId) => {
      const { groupId, people } = await flatInApril();

      await expect(
        correctAmount(people.Owner.headers, {
          groupId,
          month: '2026-03-01',
          categoryId,
          amountCents: 1,
        }),
      ).resolves.toStrictEqual({ outcome: 'deleted' });
    },
  );

  it('is refused for a category that the month doesn’t have yet', async () => {
    const group = await flatInApril();
    const input = food(group);
    await createCategory(group.people.Owner.headers, input);

    await expect(
      correctAmount(group.people.Owner.headers, {
        groupId: group.groupId,
        month: '2026-03-01',
        categoryId: input.categoryId,
        amountCents: 1,
      }),
    ).resolves.toStrictEqual({ outcome: 'deleted' });

    await expect(history(input.categoryId)).resolves.toStrictEqual([
      ['2026-04-01', 'Food', 30_000],
    ]);
  });

  it.each([-1, 1.5, 2_147_483_648, Number.NaN])('can’t set %d cents', async (amountCents) => {
    const { groupId, people, rent } = await flatInApril();

    await expect(
      correctAmount(people.Owner.headers, {
        groupId,
        month: '2026-03-01',
        categoryId: rent,
        amountCents,
      }),
    ).rejects.toThrow('An amount is a whole number of cents, 0 or more.');
  });
});

/** Lowers Mel's income in `month`, as `who`. */
function correct(
  group: Awaited<ReturnType<typeof rentFlat>>,
  month: string,
  who: 'Owner' | 'Member' = 'Owner',
) {
  const { groupId, people, mel } = group;
  return correctIncomes(people[who].headers, {
    groupId,
    month,
    incomes: [{ memberId: mel, incomeCents: 1 }],
  });
}

describe('a correction', () => {
  it('is refused to a Member, even of their own income', async () => {
    const group = await flatInApril();

    await expect(correct(group, '2026-03-01', 'Member')).resolves.toStrictEqual(asMember);

    await expect(incomesOf(group)).resolves.toStrictEqual([unchanged, unchanged, unchanged]);
  });

  it('is refused in an archived month', async () => {
    const group = await flatInApril();
    await archive(group.groupId, '2026-03-01');

    await expect(correct(group, '2026-03-01')).resolves.toStrictEqual({
      outcome: 'archived',
      month: '2026-03-01',
    });

    await expect(incomesOf(group)).resolves.toStrictEqual([unchanged, unchanged, unchanged]);
  });

  it.each([
    { month: '2026-01-01', outcome: 'missing', what: 'before the Group began' },
    { month: '2026-05-01', outcome: 'future', what: 'yet to come' },
  ])('is refused for a month $what', async ({ month, outcome }) => {
    const group = await flatInApril();

    await expect(correct(group, month)).resolves.toStrictEqual({ outcome, month });
  });

  it.each(['2026-04-01', '2026-03-02', 'March'])(
    'is not for "%s", which is no past month',
    async (month) => {
      const group = await flatInApril();

      await expect(correct(group, month)).rejects.toThrow('Only a past month is corrected.');

      await expect(incomesOf(group)).resolves.toStrictEqual([unchanged, unchanged, unchanged]);
    },
  );
});
