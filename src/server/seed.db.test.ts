// The made-up data of `bun run db:seed`, on a throwaway database.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { seed } from '../../scripts/seed-data.ts';
import { seededFlat } from '../../test/seeded-flat.ts';
import { monthAfter } from '../calendar/months.ts';
import { currentMonth, today } from '../calendar/today.ts';
import { database } from '../database/database.ts';
import * as schema from '../database/schema.ts';
import { readSettings } from '../settings/settings.ts';
import { myGroups } from './groups.ts';

async function rows(): Promise<number[]> {
  const tables = [
    schema.users,
    schema.groups,
    schema.members,
    schema.invitations,
    schema.periods,
    schema.periodMembers,
    schema.categories,
    schema.periodCategories,
    schema.periodCategoryMembers,
    schema.expenses,
    schema.transfers,
    schema.savingsGoals,
    schema.customContributions,
    schema.settlements,
    schema.archivedQuotas,
    schema.archivedAmountsOwed,
    schema.sessions,
  ];
  const counts = await Promise.all(tables.map((table) => database.$count(table)));
  return counts;
}

// What test/database-setup.ts set up for this file.
const settings = readSettings();
const { outbox } = settings.email as { outbox: string };

afterEach(() => {
  vi.stubEnv('DATABASE_URL', settings.databaseUrl);
  vi.stubEnv('EMAIL_OUTBOX', outbox);
  vi.stubEnv('RESEND_API_KEY', '');
});

describe('the seed', () => {
  it('makes a User who can log in and sees Groups with Members and incomes', async () => {
    await seed();

    const { headers } = await seededFlat();
    const mine = await myGroups(headers);
    expect(
      mine.map((group) => ({
        name: group.name,
        role: group.role,
        members: group.members.map((member) => member.name),
        totalIncomeCents: group.totalIncomeCents,
      })),
    ).toStrictEqual([
      {
        name: 'Example flat',
        role: 'owner',
        members: ['Ada', 'Grace', 'Alan'],
        totalIncomeCents: 540_000,
      },
      {
        name: 'Example house',
        role: 'owner',
        members: ['Ada', 'Grace'],
        totalIncomeCents: 410_000,
      },
    ]);
  });

  it('gives the first Group categories, in this month and in a past Open Period', async () => {
    await seed();

    const flat = await seededFlat();
    const lastMonth = monthAfter(currentMonth(), -1);
    const names = ['Car', 'Groceries', 'Rent', 'Utilities'];
    const now = await flat.categories(currentMonth());
    expect(now.map((category) => category.name)).toStrictEqual(names);
    expect(now.map((category) => category.countedIn)).toStrictEqual([2, 3, 3, 3]);
    expect(now.filter((category) => category.showsAmountsOwed)).toHaveLength(1);
    const before = await flat.categories(lastMonth);
    expect(before).toStrictEqual(now);
    await expect(flat.isArchived(lastMonth)).resolves.toBe(false);
  });

  it('records Expenses by several Members in both months, and a Transfer', async () => {
    await seed();

    const flat = await seededFlat();
    const past = await flat.expenses(monthAfter(currentMonth(), -1));
    const current = await flat.expenses(currentMonth());
    // More than one page of them.
    expect(past.count).toBeGreaterThan(25);
    expect(current.count).toBeGreaterThan(0);
    expect(past.payers.size).toBeGreaterThan(1);
    expect(current.payers.size).toBeGreaterThan(1);
    expect(current.dates.filter((date) => date > today())).toStrictEqual([]);
    await expect(flat.transferCount(currentMonth())).resolves.toBe(1);
  });

  it('gives the first Group Savings Goals, one of them customised and one whose month has arrived', async () => {
    await seed();

    const flat = await seededFlat();
    const goals = await flat.goals('Example flat');
    expect(
      goals.map(({ name, targetMonth, customised }) => ({
        name,
        hasArrived: targetMonth === currentMonth(),
        customised: customised.length,
      })),
    ).toStrictEqual([
      { name: 'Summer vacation', hasArrived: false, customised: 0 },
      { name: 'New sofa', hasArrived: false, customised: 1 },
      { name: 'Washing machine', hasArrived: true, customised: 0 },
    ]);
    await expect(flat.goals('Example house')).resolves.toStrictEqual([]);
  });

  it('archives the month before last, and leaves the one before that without records', async () => {
    await seed();

    const flat = await seededFlat();
    const archived = monthAfter(currentMonth(), -2);
    const empty = monthAfter(currentMonth(), -3);
    await expect(flat.isArchived(archived)).resolves.toBe(true);
    await expect(flat.isArchived(empty)).resolves.toBe(false);
    await expect(flat.expenses(archived)).resolves.toMatchObject({ count: 11 });
    await expect(flat.transferCount(archived)).resolves.toBe(1);
    await expect(flat.expenses(empty)).resolves.toMatchObject({ count: 0 });
    await expect(flat.transferCount(empty)).resolves.toBe(0);
    await expect(flat.categories(empty)).resolves.toHaveLength(4);
  });

  it('adds nothing when run again', async () => {
    await seed();
    const before = await rows();

    await seed();

    await expect(rows()).resolves.toStrictEqual(before);
  });

  it.each([
    ['another server', 'postgres://postgres@db.example.com:5432/calculoides'],
    ['another port', 'postgres://postgres@127.0.0.1:1/calculoides'],
    ['another host in the query', `${settings.databaseUrl}?host=db.example.com`],
  ])('refuses %s', async (_case, url) => {
    vi.stubEnv('DATABASE_URL', url);

    await expect(seed()).rejects.toThrow('local database');
  });

  it('refuses to send real email', async () => {
    vi.stubEnv('EMAIL_OUTBOX', '');
    vi.stubEnv('RESEND_API_KEY', 're_made_up');
    vi.stubEnv('EMAIL_RECIPIENTS', 'everyone');

    await expect(seed()).rejects.toThrow('EMAIL_OUTBOX');
  });
});
