// What the import copies from a database like the old app's into an empty new one.
import { asc } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { answers, databases, disconnect } from '../../test/import.ts';
import { old } from '../../test/old-database.ts';
import {
  accounts,
  categories,
  customContributions,
  expenses,
  groups,
  members,
  periodCategories,
  periodCategoryMembers,
  periodMembers,
  periods,
  savingsGoals,
  transfers,
  users,
} from '../../src/database/schema.ts';
import { inOldDatabase } from './old-database.ts';

const { ada, ben, cleo, eve, finn } = old.users;
const { flat, cabin } = old.groups;
const { rent, groceries, internet, firewood } = old.categories;

const bcryptOfAbc123 = '$2a$10$ViPAmIotktbzbx2S7wdxiebjA6c8L1wCGohJ.v3nJHXBhmU6oMrHe';
const january = '2027-01-01';

beforeEach(() => {
  // Where the old app's timestamps would be misread as local ones.
  vi.stubEnv('TZ', 'Europe/Madrid');
  // New Year's Eve in UTC is already January in Madrid.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-31T23:30:00Z') });
});

afterEach(async () => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  await disconnect();
});

async function imported() {
  const made = await databases();
  const result = await made.import();
  expect(result).toMatchObject({ outcome: 'imported' });
  return { ...made, result };
}

describe('the people it copies', () => {
  it('keeps their IDs, with lowercase emails and a name for each', async () => {
    const { database } = await imported();

    const saved = await database
      .select({
        id: users.id,
        email: users.email,
        name: users.name,
        confirmed: users.emailVerified,
      })
      .from(users)
      .orderBy(users.id);

    expect(saved).toStrictEqual([
      { id: ada, email: 'ada@example.com', name: 'Ada', confirmed: true },
      { id: ben, email: 'ben.berg@example.com', name: 'ben.berg', confirmed: true },
      { id: cleo, email: 'cleo@example.com', name: 'cleo', confirmed: false },
      { id: eve, email: 'eve@example.com', name: 'Eve', confirmed: true },
      { id: finn, email: 'finn@example.com', name: 'Finn', confirmed: false },
    ]);
  });

  it('copies each password hash unchanged, and gives no account to a User without a login', async () => {
    const { database } = await imported();

    const saved = await database
      .select({
        userId: accounts.userId,
        accountId: accounts.accountId,
        providerId: accounts.providerId,
        password: accounts.password,
      })
      .from(accounts)
      .orderBy(accounts.userId);

    expect(saved.map((account) => account.userId)).toStrictEqual([ada, ben, cleo, eve]);
    expect(saved[0]).toStrictEqual({
      userId: ada,
      accountId: ada,
      providerId: 'credential',
      password: bcryptOfAbc123,
    });
  });

  it('keeps when each signed up, from the login or else the User', async () => {
    const { database } = await imported();

    const saved = await database
      .select({ id: users.id, createdAt: users.createdAt, updatedAt: users.updatedAt })
      .from(users)
      .orderBy(users.id);

    expect(saved[0]).toStrictEqual({
      id: ada,
      createdAt: new Date('2025-01-02T03:00:00Z'),
      updatedAt: new Date('2025-02-03T04:05:06Z'),
    });
    expect(saved.at(-1)).toStrictEqual({
      id: finn,
      createdAt: new Date('2025-04-03T09:00:00Z'),
      updatedAt: new Date('2025-04-04T10:00:00Z'),
    });
  });
});

describe('the Groups it copies', () => {
  it('keeps their IDs, names and Owners, and their Members with their join dates', async () => {
    const { database } = await imported();

    const saved = await database
      .select({ id: groups.id, name: groups.name, createdAt: groups.createdAt })
      .from(groups)
      .orderBy(groups.id);
    const joined = await database.select().from(members).orderBy(members.id);

    expect(saved).toStrictEqual([
      { id: flat, name: 'Flat', createdAt: new Date('2025-03-31T23:30:00Z') },
      { id: cabin, name: 'Cabin', createdAt: new Date('2025-06-01T12:00:00Z') },
    ]);
    const { members: ids } = old;
    expect(
      joined.map(({ id, userId, groupId, isOwner }) => [id, userId, groupId, isOwner]),
    ).toStrictEqual([
      [ids.ada, ada, flat, true],
      [ids.ben, ben, flat, false],
      [ids.cleo, cleo, flat, false],
      [ids.finn, finn, flat, false],
      [ids.benInCabin, ben, cabin, true],
      [ids.adaInCabin, ada, cabin, false],
    ]);
    expect(joined[0]).toMatchObject({
      joinedAt: new Date('2025-03-31T23:30:00Z'),
      leftAt: null,
    });
  });

  it("gives each Group one Period, for the month of the import, with each Member's income", async () => {
    const { database } = await imported();

    await expect(database.select().from(periods).orderBy(periods.groupId)).resolves.toStrictEqual([
      { groupId: flat, month: january, archivedAt: null },
      { groupId: cabin, month: january, archivedAt: null },
    ]);
    const incomes = await database.select().from(periodMembers).orderBy(periodMembers.memberId);
    expect(
      incomes.map(({ memberId, month, incomeCents }) => [memberId, month, incomeCents]),
    ).toStrictEqual([
      [old.members.ada, january, 250_000],
      [old.members.ben, january, 180_055],
      [old.members.cleo, january, 0],
      [old.members.finn, january, 100_007],
      [old.members.benInCabin, january, 90_000],
      [old.members.adaInCabin, january, 110_000],
    ]);
  });

  it('copies each category with the answer to its restriction, and shows who owes whom nowhere', async () => {
    const { database } = await imported();

    const ids = await database.select().from(categories).orderBy(categories.id);
    const saved = await database
      .select()
      .from(periodCategories)
      .orderBy(periodCategories.categoryId);
    const selected = await database
      .select()
      .from(periodCategoryMembers)
      .orderBy(asc(periodCategoryMembers.memberId));

    expect(ids.map((category) => category.id)).toStrictEqual([rent, groceries, internet, firewood]);
    expect(saved[1]).toStrictEqual({
      groupId: flat,
      month: january,
      categoryId: groceries,
      name: 'Groceries',
      icon: 'shopping-cart',
      amountCents: 35_055,
      appliesToEveryone: false,
      showsAmountsOwed: false,
      isEnding: false,
    });
    expect(
      saved.map((category) => [
        category.name,
        category.icon,
        category.amountCents,
        category.appliesToEveryone,
        category.showsAmountsOwed,
      ]),
    ).toStrictEqual([
      ['Rent', 'house', 120_000, true, false],
      ['Groceries', 'shopping-cart', 35_055, false, false],
      ['Internet', null, 4000, true, false],
      ['Firewood', 'flame', 0, true, false],
    ]);
    expect(selected.map(({ categoryId, memberId }) => [categoryId, memberId])).toStrictEqual([
      [groceries, old.members.ada],
      [groceries, old.members.ben],
    ]);
  });

  it('keeps only the Members linked now when the answer is "only these"', async () => {
    const made = await databases();
    // Internet was for everyone there was, until Finn joined.
    await made.changeOld(`delete from calculoides.category_members
      where "categoryId" = '${internet}' and "memberId" = '${old.members.finn}'`);
    const chosen = new Map(answers.categories).set(internet, 'only these');

    await made.import({ ...answers, categories: chosen });

    const selected = await made.database
      .select()
      .from(periodCategoryMembers)
      .orderBy(periodCategoryMembers.memberId);
    expect(
      selected.filter((row) => row.categoryId === internet).map((row) => row.memberId),
    ).toStrictEqual([old.members.ada, old.members.ben, old.members.cleo]);
  });

  it('copies each Savings Goal and customised Contribution', async () => {
    const { database } = await imported();

    const goals = await database.select().from(savingsGoals).orderBy(savingsGoals.id);
    const contributions = await database.select().from(customContributions);

    expect(goals).toStrictEqual([
      {
        id: old.goals.holiday,
        groupId: flat,
        name: 'Holiday',
        icon: 'plane',
        targetCents: 200_000,
        currentCents: 15_025,
        targetMonth: '2027-07-01',
        createdAt: new Date('2025-05-01T10:00:00Z'),
      },
      {
        id: old.goals.sofa,
        groupId: flat,
        name: 'Sofa',
        icon: null,
        targetCents: 80_000,
        currentCents: 0,
        targetMonth: '2026-01-01',
        createdAt: new Date('2025-05-02T10:00:00Z'),
      },
    ]);
    expect(contributions).toStrictEqual([
      { groupId: flat, goalId: old.goals.holiday, memberId: old.members.ben, amountCents: 7550 },
    ]);
  });

  it('moves no Expense and no Transfer', async () => {
    const { database } = await imported();

    await expect(database.$count(expenses)).resolves.toBe(0);
    await expect(database.$count(transfers)).resolves.toBe(0);
  });
});

describe('what stays behind', () => {
  it('skips the Demo Group, Users who are only in it, and logins without a User', async () => {
    const { database, result } = await imported();

    const written = await Promise.all(
      [users, groups, members, categories, savingsGoals].map((table) =>
        database.select({ id: table.id }).from(table),
      ),
    );
    const ids = new Set(written.flat().map((row) => row.id));
    const skipped = [
      old.users.dora,
      old.users.gus,
      old.groups.demo,
      old.members.dora,
      old.members.adaInDemo,
      old.categories.demoFood,
      old.goals.demo,
    ];
    expect(skipped.filter((id) => ids.has(id))).toStrictEqual([]);
    expect(result.survey).toMatchObject({
      demoGroup: { name: 'Demo' },
      onlyInDemo: [{ email: 'dora@example.com' }],
      loginsWithoutUser: [{ email: 'gus@example.com' }],
    });
  });

  it('lists the Users who move in no Group, or without a password', async () => {
    const { result } = await imported();

    expect(result.survey).toMatchObject({
      inNoGroup: [{ email: 'eve@example.com' }],
      withoutPassword: [{ email: 'finn@example.com' }],
      unconfirmed: [{ email: 'cleo@example.com' }, { email: 'finn@example.com' }],
    });
  });

  it('suggests "everyone" only when all current Members are linked', async () => {
    const { result } = await imported();

    expect(result.survey.restricted).toMatchObject([
      {
        id: groceries,
        name: 'Groceries',
        groupName: 'Flat',
        linked: [{ name: 'Ada' }, { name: 'ben.berg' }],
        leftOut: [{ name: 'cleo' }, { name: 'Finn' }],
        suggestion: 'only these',
      },
      { id: internet, leftOut: [], suggestion: 'everyone' },
    ]);
  });

  it("ignores a link to another Group's Member, and lists it", async () => {
    const made = await databases();
    await made.changeOld(`insert into calculoides.category_members (id, "categoryId", "memberId")
      values (gen_random_uuid(), '${groceries}', '${old.members.adaInCabin}')`);

    const result = await made.import();

    expect(result).toMatchObject({ outcome: 'imported' });
    expect(result.survey.ignoredLinks).toStrictEqual([
      { categoryName: 'Groceries', memberId: old.members.adaInCabin },
    ]);
    await expect(made.database.$count(periodCategoryMembers)).resolves.toBe(2);
  });
});

describe('the old database', () => {
  it('is read in a transaction that cannot write to it', async () => {
    const { from } = await databases();

    const writing = inOldDatabase(from, (client) =>
      client.query('delete from calculoides.expenses'),
    );

    await expect(writing).rejects.toThrow('read-only transaction');
  });
});
