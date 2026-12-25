// The History list and the page of one month, as a current Member reads them. The
// Group is the one of rent-flat.ts, whose months run from February to April.
import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { archive, renameIn } from '../../test/categories.ts';
import { confirmRemoval } from '../../test/departures.ts';
import { bill, openFlat } from '../../test/expenses.ts';
import { makeGroup } from '../../test/groups.ts';
import { rentFlat } from '../../test/rent-flat.ts';
import { database } from '../database/database.ts';
import { periodMembers, settlements, transfers } from '../database/schema.ts';
import { createExpense } from './expenses.ts';
import { openGroup } from './groups.ts';
import { fullMonth, listHistory } from './history.ts';

/** Today is 15 April. */
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-04-15T12:00:00Z') });
});

afterEach(() => {
  vi.useRealTimers();
});

type Flat = Awaited<ReturnType<typeof openFlat>>;

async function spend(group: Flat, changed: Partial<ReturnType<typeof bill>>) {
  await createExpense(group.people.Owner.headers, { ...bill(group), ...changed });
}

/** A Transfer of €5 from Olga to Mel on a day, straight into the database. */
async function transfer({ groupId, rent, olga, mel }: Flat, date: string) {
  await database.insert(transfers).values({
    id: randomUUID(),
    groupId,
    categoryId: rent,
    giverId: olga,
    receiverId: mel,
    amountCents: 500,
    date,
  });
}

/** A month of the History list. */
const listed = (month: string, changed = {}) => ({
  month,
  budgetCents: 100_000,
  spentCents: 0,
  hasRecords: false,
  isCurrent: false,
  isArchived: false,
  settlements: null,
  ...changed,
});

describe('the History list', () => {
  it('holds the current month first, then the past ones, after creating the missing ones', async () => {
    const { groupId, people } = await rentFlat();

    await expect(listHistory(people.Member.headers, groupId)).resolves.toStrictEqual([
      listed('2026-04-01', { isCurrent: true }),
      listed('2026-03-01'),
      listed('2026-02-01'),
    ]);
  });

  it('gives each month its own spending against its own budget', async () => {
    const group = await openFlat();
    await spend(group, { date: '2026-02-03', amountCents: 1000 });
    await spend(group, { date: '2026-02-20', amountCents: 250 });
    await spend(group, { date: '2026-04-02', amountCents: 40 });
    const { groupId, people } = group;

    const months = await listHistory(people.Owner.headers, groupId);

    expect(
      months?.map((month) => [month.month, month.spentCents, month.budgetCents]),
    ).toStrictEqual([
      ['2026-04-01', 40, 100_000],
      ['2026-03-01', 0, 100_000],
      ['2026-02-01', 1250, 100_000],
    ]);
  });

  it('says which months have Expenses or Transfers, and which are archived', async () => {
    const group = await openFlat();
    await spend(group, { date: '2026-02-03' });
    await transfer(group, '2026-03-03');
    await archive(group.groupId, '2026-02-01');

    const months = await listHistory(group.people.Member.headers, group.groupId);

    expect(months?.map((month) => [month.hasRecords, month.isArchived])).toStrictEqual([
      [false, false],
      [true, false],
      [true, true],
    ]);
  });

  it('gives each archived month its Settlements as they were saved', async () => {
    const group = await openFlat();
    const { groupId, people, olga, mel } = group;
    await spend(group, { date: '2026-02-03', amountCents: 90_000 });
    await archive(groupId, '2026-02-01');

    const months = await listHistory(people.Member.headers, groupId);

    expect(months?.map((month) => month.settlements)).toStrictEqual([
      null,
      null,
      [
        { memberId: olga, name: 'Olga Owner', colorIndex: 0, cents: -75_000 },
        { memberId: mel, name: 'Mel Member', colorIndex: 1, cents: 65_000 },
      ],
    ]);
  });

  it('fails on an archived month that has no saved Settlements', async () => {
    const { groupId, people } = await openFlat();
    await archive(groupId, '2026-02-01');
    await database.delete(settlements).where(eq(settlements.groupId, groupId));

    await expect(listHistory(people.Member.headers, groupId)).rejects.toThrow(
      'no saved Settlements',
    );
  });

  it('shows a Member the months before they joined', async () => {
    const { groupId, people, mel } = await openFlat();
    await database
      .delete(periodMembers)
      .where(and(eq(periodMembers.memberId, mel), eq(periodMembers.month, '2026-02-01')));

    const months = await listHistory(people.Member.headers, groupId);

    expect(months).toHaveLength(3);
    await expect(
      fullMonth(people.Member.headers, { groupId, month: '2026-02-01' }),
    ).resolves.not.toBeNull();
  });

  it('is nothing for someone who is not in the Group, or an ID that no Group has', async () => {
    const { people } = await rentFlat();
    const { groupId } = await makeGroup({
      month: '2026-04-01',
      members: [{ name: 'Ann', incomeCents: 1 }],
    });

    await expect(listHistory(people.Owner.headers, groupId)).resolves.toBeNull();
    await expect(listHistory(people.Owner.headers, 'nonsense')).resolves.toBeNull();
  });
});

describe('the page of a month', () => {
  it('holds the month’s budget with its results, and all its records, newest first', async () => {
    const group = await openFlat();
    const { groupId, people, olga, mel, rent } = group;
    await spend(group, { date: '2026-02-03', description: 'Deposit', amountCents: 100 });
    await spend(group, { date: '2026-02-20', description: 'Rent', amountCents: 300 });
    await spend(group, { date: '2026-03-01' });
    await transfer(group, '2026-02-10');

    const page = await fullMonth(people.Member.headers, { groupId, month: '2026-02-01' });

    // For the printed documents, which need no other load.
    expect(page?.groupName).toBe('Flat');
    expect(page?.budget.results.members).toStrictEqual([
      { id: olga, incomePercentage: 75, paid: 0, quota: 74_500 },
      { id: mel, incomePercentage: 25, paid: 400, quota: 25_500 },
    ]);
    const category = { id: rent, name: 'Rent', icon: null };
    const payer = { id: mel, name: 'Mel Member', colorIndex: 1, isFormer: false, isSelf: true };
    expect(page?.expenses).toStrictEqual([
      expect.objectContaining({
        description: 'Rent',
        amountCents: 300,
        date: '2026-02-20',
        category,
        payer,
      }),
      expect.objectContaining({ description: 'Deposit', date: '2026-02-03' }),
    ]);
    expect(page?.transfers).toStrictEqual([
      expect.objectContaining({
        amountCents: 500,
        date: '2026-02-10',
        category,
        giver: expect.objectContaining({ id: olga }) as object,
        receiver: payer,
      }),
    ]);
  });

  it('says whether it is the current month, and whether it is archived', async () => {
    const { groupId, people } = await rentFlat();
    await openGroup(people.Owner.headers, groupId);
    await archive(groupId, '2026-02-01');
    const read = (month: string) => fullMonth(people.Member.headers, { groupId, month });

    await expect(read('2026-02-01')).resolves.toMatchObject({
      isCurrent: false,
      isArchived: true,
    });
    await expect(read('2026-04-01')).resolves.toMatchObject({
      isCurrent: true,
      isArchived: false,
    });
  });

  it('holds more records than one page of the Expenses has', async () => {
    const group = await openFlat();
    for (let day = 1; day <= 28; day += 1) {
      const date = `2026-02-${String(day).padStart(2, '0')}`;
      // oxlint-disable-next-line eslint/no-await-in-loop -- each locks the month, so at once they would only queue
      await spend(group, { date, amountCents: 100 });
    }

    const page = await fullMonth(group.people.Owner.headers, {
      groupId: group.groupId,
      month: '2026-02-01',
    });

    expect(page?.expenses).toHaveLength(28);
  });

  it('keeps that month’s own names and incomes, and a Former Member it counts', async () => {
    const group = await openFlat();
    const { groupId, people, mel } = group;
    await spend(group, { date: '2026-02-03' });
    await renameIn(groupId, '2026-02-01', 'Old rent');
    await confirmRemoval(people.Owner.headers, { groupId, memberId: mel });
    vi.setSystemTime(new Date('2026-05-02T12:00:00Z'));

    const february = await fullMonth(people.Owner.headers, { groupId, month: '2026-02-01' });
    const may = await fullMonth(people.Owner.headers, { groupId, month: '2026-05-01' });

    expect(february?.budget.members.map(({ name, isFormer }) => [name, isFormer])).toStrictEqual([
      ['Olga Owner', false],
      ['Mel Member', true],
    ]);
    expect(february?.expenses[0]).toMatchObject({
      category: { name: 'Old rent' },
      payer: { name: 'Mel Member', isFormer: true },
    });
    expect(may?.budget.members.map((member) => member.name)).toStrictEqual(['Olga Owner']);
  });

  it.each(['2026-01-01', '2026-05-01', '2026-13-01', 'now'])(
    'is nothing for "%s", which the Group has no month for',
    async (month) => {
      const { groupId, people } = await rentFlat();

      await expect(fullMonth(people.Owner.headers, { groupId, month })).resolves.toBeNull();
    },
  );
});
