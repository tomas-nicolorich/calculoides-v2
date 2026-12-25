// Reading one month of a Group, open or archived, as its screens do.
import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { archive } from '../../test/categories.ts';
import { confirmRemoval } from '../../test/departures.ts';
import { makeGroup } from '../../test/groups.ts';
import { rentFlat } from '../../test/rent-flat.ts';
import { database } from '../database/database.ts';
import { expenses, periodMembers, transfers } from '../database/schema.ts';
import { openGroup } from './groups.ts';
import { monthBudget, monthMembers } from './months.ts';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-04-15T12:00:00Z') });
});

afterEach(() => {
  vi.useRealTimers();
});

/** Mel's income in one month, straight into the database. */
async function incomeIn(groupId: string, month: string, memberId: string, incomeCents: number) {
  await database
    .update(periodMembers)
    .set({ incomeCents })
    .where(
      and(
        eq(periodMembers.groupId, groupId),
        eq(periodMembers.month, month),
        eq(periodMembers.memberId, memberId),
      ),
    );
}

describe('the months of a Group', () => {
  it('are listed oldest first with the current one, after creating the missing ones', async () => {
    const { groupId, people } = await rentFlat();

    await expect(openGroup(people.Member.headers, groupId)).resolves.toStrictEqual({
      id: groupId,
      name: 'Flat',
      role: 'member',
      currentMonth: '2026-04-01',
      months: [
        { month: '2026-02-01', isArchived: false, hasRecords: false },
        { month: '2026-03-01', isArchived: false, hasRecords: false },
        { month: '2026-04-01', isArchived: false, hasRecords: false },
      ],
    });
  });

  it('say which ones have an Expense or a Transfer, and who is asking', async () => {
    const { groupId, people, olga, mel, rent } = await rentFlat();
    await openGroup(people.Member.headers, groupId);
    const record = { groupId, categoryId: rent, amountCents: 500 };
    await database
      .insert(expenses)
      .values({ ...record, date: '2026-02-10', payerId: mel, description: 'Bulb' });
    await database
      .insert(transfers)
      .values({ ...record, date: '2026-03-10', giverId: olga, receiverId: mel });

    const group = await openGroup(people.Owner.headers, groupId);

    expect(group?.role).toBe('owner');
    expect(group?.months.map((month) => month.hasRecords)).toStrictEqual([true, true, false]);
  });

  it('say which ones are archived', async () => {
    const { groupId, people } = await rentFlat();
    await archive(groupId, '2026-02-01');

    const group = await openGroup(people.Member.headers, groupId);

    expect(group?.months.map((month) => month.isArchived)).toStrictEqual([true, false, false]);
  });
});

describe('the Members of a month', () => {
  it('are its own, with its own incomes, in the order they joined', async () => {
    const { groupId, people, olga, mel, rent } = await rentFlat();
    // Creates March and April, and then only April gets the raise.
    await openGroup(people.Member.headers, groupId);
    await incomeIn(groupId, '2026-04-01', mel, 200_000);

    await expect(
      monthMembers(people.Member.headers, { groupId, month: '2026-02-01' }),
    ).resolves.toStrictEqual({
      role: 'member',
      members: [
        { id: olga, name: 'Olga Owner', income: 300_000, isSelf: false, isFormer: false },
        { id: mel, name: 'Mel Member', income: 100_000, isSelf: true, isFormer: false },
      ],
      results: {
        members: [
          { id: olga, incomePercentage: 75, paid: 0, quota: 75_000 },
          { id: mel, incomePercentage: 25, paid: 0, quota: 25_000 },
        ],
        quotas: [
          { categoryId: rent, memberId: olga, percentage: 75, quota: 75_000 },
          { categoryId: rent, memberId: mel, percentage: 25, quota: 25_000 },
        ],
        amountsOwed: [],
      },
    });
    const april = await monthMembers(people.Owner.headers, { groupId, month: '2026-04-01' });
    expect(april?.role).toBe('owner');
    expect(april?.members.map((member) => member.income)).toStrictEqual([300_000, 200_000]);
  });

  it('keep a Former Member in the months that count them, marked', async () => {
    const { groupId, people, mel } = await rentFlat();
    await openGroup(people.Owner.headers, groupId);
    vi.setSystemTime(new Date('2026-04-16T12:00:00Z'));
    await confirmRemoval(people.Owner.headers, { groupId, memberId: mel });
    vi.setSystemTime(new Date('2026-05-02T12:00:00Z'));

    const april = await monthMembers(people.Owner.headers, { groupId, month: '2026-04-01' });
    const may = await monthMembers(people.Owner.headers, { groupId, month: '2026-05-01' });

    expect(april?.members.map((member) => [member.name, member.isFormer])).toStrictEqual([
      ['Olga Owner', false],
      ['Mel Member', true],
    ]);
    expect(may?.members.map((member) => member.name)).toStrictEqual(['Olga Owner']);
  });

  it('can be read of an archived month', async () => {
    const { groupId, people } = await rentFlat();
    await archive(groupId, '2026-02-01');

    const february = await monthMembers(people.Member.headers, { groupId, month: '2026-02-01' });

    expect(february?.members.map((member) => member.income)).toStrictEqual([300_000, 100_000]);
  });

  it.each(['2026-01-01', '2026-05-01', '2026-13-01', 'now', ''])(
    'are nothing for "%s", which the Group has no month for',
    async (month) => {
      const { groupId, people } = await rentFlat();

      await expect(monthMembers(people.Owner.headers, { groupId, month })).resolves.toBeNull();
    },
  );

  it('are nothing for an ID that no Group has', async () => {
    const { people } = await rentFlat();

    for (const groupId of [randomUUID(), 'nonsense']) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- one after another
      await expect(
        monthMembers(people.Owner.headers, { groupId, month: '2026-04-01' }),
      ).resolves.toBeNull();
    }
  });
});

describe('the budget of a month', () => {
  it('holds its Members, categories, Transfers and Expenses, and no other month’s', async () => {
    const { groupId, people, olga, mel, rent } = await rentFlat();
    const record = { groupId, categoryId: rent, amountCents: 500, date: '2026-02-10' };
    await database
      .insert(transfers)
      .values({ ...record, id: randomUUID(), giverId: olga, receiverId: mel });
    await database
      .insert(expenses)
      .values({ ...record, id: randomUUID(), payerId: mel, description: 'Bulb' });

    const february = await monthBudget(people.Member.headers, { groupId, month: '2026-02-01' });
    const march = await monthBudget(people.Member.headers, { groupId, month: '2026-03-01' });

    expect(february).toStrictEqual({
      role: 'member',
      members: [
        { id: olga, name: 'Olga Owner', income: 300_000, isSelf: false, isFormer: false },
        { id: mel, name: 'Mel Member', income: 100_000, isSelf: true, isFormer: false },
      ],
      categories: [
        {
          id: rent,
          name: 'Rent',
          icon: null,
          amount: 100_000,
          appliesTo: 'everyone',
          showsAmountsOwed: false,
          isEnding: false,
        },
      ],
      transfers: [{ categoryId: rent, giverId: olga, receiverId: mel, amount: 500 }],
      expenses: [{ categoryId: rent, payerId: mel, amount: 500 }],
      results: {
        members: [
          { id: olga, incomePercentage: 75, paid: 0, quota: 74_500 },
          { id: mel, incomePercentage: 25, paid: 500, quota: 25_500 },
        ],
        quotas: [
          { categoryId: rent, memberId: olga, percentage: 75, quota: 75_000 },
          { categoryId: rent, memberId: mel, percentage: 25, quota: 25_000 },
        ],
        amountsOwed: [],
      },
    });
    expect([march?.categories.length, march?.transfers, march?.expenses]).toStrictEqual([
      1,
      [],
      [],
    ]);
  });

  it('can be read of an archived month', async () => {
    const { groupId, people } = await rentFlat();
    await archive(groupId, '2026-02-01');

    const february = await monthBudget(people.Owner.headers, { groupId, month: '2026-02-01' });

    expect(february?.categories.map((category) => category.amount)).toStrictEqual([100_000]);
  });

  it('is nothing for someone who is not in the Group', async () => {
    const { people } = await rentFlat();
    const { groupId } = await makeGroup({
      month: '2026-04-01',
      members: [{ name: 'Ann', incomeCents: 1 }],
    });

    await expect(
      monthBudget(people.Owner.headers, { groupId, month: '2026-04-01' }),
    ).resolves.toBeNull();
  });
});
