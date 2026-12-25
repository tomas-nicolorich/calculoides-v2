// The comparison of the new database with the old one, after an import.
import { randomUUID } from 'node:crypto';
import { inspect } from 'node:util';
import { hashPassword } from 'better-auth/crypto';
import { eq } from 'drizzle-orm';
import { Pool } from 'pg';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { answers, databases, disconnect } from '../../test/import.ts';
import { old } from '../../test/old-database.ts';
import { goalFigures } from '../../src/calculations/savings.ts';
import { periodMembers, savingsGoals } from '../../src/database/schema.ts';
import type { Answers } from '../import/answers.ts';
import { compareData } from './compare-data.ts';

beforeEach(() => {
  // Where the old app's timestamps would be misread as local ones.
  vi.stubEnv('TZ', 'Europe/Madrid');
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-10T12:00:00Z') });
});

afterEach(async () => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  await disconnect();
});

/** Imports the made-up data, after `changeOld`. Gives the databases and how to compare them. */
async function imported({ changeOld = '', given = answers } = {}) {
  const made = await databases();
  if (changeOld !== '') {
    await made.changeOld(changeOld);
  }
  await expect(made.import(given)).resolves.toMatchObject({ outcome: 'imported' });
  const compare = (withAnswers: Answers = given) =>
    compareData({ from: made.from, to: made.to, answers: withAnswers });
  return { ...made, compare };
}

const { users, groups, members, categories, goals } = old;

// What a difference calls the old database's rows.
const user = { ada: `Ada (${users.ada})`, finn: `Finn (${users.finn})` };
const group = { flat: `Flat (${groups.flat})`, cabin: `Cabin (${groups.cabin})` };
const member = {
  ada: `Ada in Flat (${members.ada})`,
  ben: `Ben.Berg@example.com in Flat (${members.ben})`,
  cleo: `cleo@example.com in Flat (${members.cleo})`,
  finn: `Finn in Flat (${members.finn})`,
  adaInCabin: `Ada in Cabin (${members.adaInCabin})`,
  benInCabin: `Ben.Berg@example.com in Cabin (${members.benInCabin})`,
};
const category = {
  groceries: `Groceries (${categories.groceries})`,
  firewood: `Firewood (${categories.firewood})`,
};
const goal = { holiday: `Holiday (${goals.holiday})`, sofa: `Sofa (${goals.sofa})` };

const differs = (what: string, field: string, now: string, before: string) =>
  `${what}: ${field} is ${now} in the new database, and should be ${before}.`;
const missing = (what: string) => `${what} is missing from the new database.`;
const added = (what: string) => `${what} is in the new database, and shouldn't be.`;

const quota = (who: string, of: string) =>
  `The Budget Quota of the Member ${who} in the category ${of}`;
const contribution = (who: string, of: string) =>
  `The Contribution of the Member ${who} to the Savings Goal ${of}`;
const customised = (who: string, of: string) =>
  `The customised Contribution of the Member ${who} to the Savings Goal ${of}`;
const inPeriod = (of: string) => `The category ${of} in the Period`;
const savingsGoal = (of: string) => `The Savings Goal ${of}`;

const set = (table: string, change: string, where: string) =>
  `update ${table} set ${change} where ${where}`;
const setMember = (change: string, id: string) => set('members', change, `id = '${id}'`);
const setUser = (change: string, id: string) => set('users', change, `id = '${id}'`);
const setGoal = (change: string, id: string) => set('savings_goals', change, `id = '${id}'`);
const setCategory = (change: string, id: string) =>
  set('period_categories', change, `category_id = '${id}'`);
const setIncome = (cents: number, id: string) =>
  set('period_members', `income_cents = ${cents}`, `member_id = '${id}'`);
const ofBen = `goal_id = '${goals.holiday}' and member_id = '${members.ben}'`;

const later = "created_at = created_at + interval '1 hour'";
const created = (what: string, now: string, before: string) =>
  differs(what, 'created (UTC)', `"${now}:00.000"`, `"${before}:00.000"`);

// The amounts below are worked out by hand from the made-up data.
const changes: [string, string, string[]][] = [
  [
    'an income',
    setIncome(110_001, members.adaInCabin),
    [differs(`The income of the Member ${member.adaInCabin}`, 'amount', '€1,100.01', '€1,100.00')],
  ],
  [
    "a category's amount",
    setCategory('amount_cents = 430055', categories.groceries),
    [
      differs(inPeriod(category.groceries), 'amount', '€4,300.55', '€350.55'),
      differs(quota(member.ada, category.groceries), 'amount', '€2,500.00', '€203.78'),
      differs(quota(member.ben, category.groceries), 'amount', '€1,800.55', '€146.77'),
    ],
  ],
  [
    "a category's selection",
    `delete from period_category_members where member_id = '${members.ben}'`,
    [
      differs(
        inPeriod(category.groceries),
        'who it is for',
        `"${member.ada}"`,
        `"${member.ada}, ${member.ben}"`,
      ),
      differs(quota(member.ada, category.groceries), 'amount', '€350.55', '€203.78'),
      differs(quota(member.ben, category.groceries), 'amount', '€0.00', '€146.77'),
    ],
  ],
  [
    'a target',
    setGoal('target_cents = 200001', goals.holiday),
    [differs(savingsGoal(goal.holiday), 'target', '€2,000.01', '€2,000.00')],
  ],
  [
    'a Current Amount, by one cent',
    setGoal('current_cents = 15026', goals.holiday),
    [
      differs(savingsGoal(goal.holiday), 'Current Amount', '€150.26', '€150.25'),
      differs(contribution(member.ada, goal.holiday), 'amount', '€145.40', '€145.41'),
    ],
  ],
  [
    'a Target Date',
    setGoal("target_month = '2027-08-01'", goals.holiday),
    [
      differs(savingsGoal(goal.holiday), 'Target Date', '"2027-08-01"', '"2027-07-01"'),
      differs(contribution(member.ada, goal.holiday), 'amount', '€124.63', '€145.41'),
      differs(contribution(member.finn, goal.holiday), 'amount', '€49.86', '€58.17'),
    ],
  ],
  [
    'a customised Contribution',
    set('custom_contributions', 'amount_cents = 7551', ofBen),
    [
      differs(customised(member.ben, goal.holiday), 'amount', '€75.51', '€75.50'),
      differs(contribution(member.ben, goal.holiday), 'amount', '€75.51', '€75.50'),
    ],
  ],
  [
    'a deleted customised Contribution',
    `delete from custom_contributions where ${ofBen}`,
    [
      missing(customised(member.ben, goal.holiday)),
      // Back on Income Split.
      differs(contribution(member.ben, goal.holiday), 'amount', '€104.72', '€75.50'),
    ],
  ],
  [
    'an added customised Contribution',
    `insert into custom_contributions (group_id, goal_id, member_id, amount_cents)
     values ('${groups.flat}', '${goals.holiday}', '${members.ada}', 100)`,
    [
      added(customised(member.ada, goal.holiday)),
      differs(contribution(member.ada, goal.holiday), 'amount', '€1.00', '€145.41'),
    ],
  ],
  [
    'the Owner',
    `${setMember('is_owner = false', members.ada)}; ${setMember('is_owner = true', members.ben)}`,
    [
      differs(`The Member ${member.ada}`, 'Owner', 'no', 'yes'),
      differs(`The Member ${member.ben}`, 'Owner', 'yes', 'no'),
    ],
  ],
  [
    'a join date',
    setMember("joined_at = joined_at + interval '1 hour'", members.ada),
    [
      differs(
        `The Member ${member.ada}`,
        'join date (UTC)',
        '"2025-04-01 00:30:00.000"',
        '"2025-03-31 23:30:00.000"',
      ),
    ],
  ],
  [
    'a former Member',
    setMember('left_at = now()', members.cleo),
    // Cleo has no income, so nobody else's Contribution moves.
    [
      differs(`The Member ${member.cleo}`, 'former Member', 'yes', 'no'),
      missing(contribution(member.cleo, goal.holiday)),
      missing(contribution(member.cleo, goal.sofa)),
    ],
  ],
  [
    'when a Group was created',
    set('groups', later, `id = '${groups.flat}'`),
    [created(`The Group ${group.flat}`, '2025-04-01 00:30', '2025-03-31 23:30')],
  ],
  [
    'when a Savings Goal was created',
    setGoal(later, goals.holiday),
    [created(savingsGoal(goal.holiday), '2025-05-01 11:00', '2025-05-01 10:00')],
  ],
  [
    'when a User signed up, as their login says',
    setUser(later, users.ada),
    [created(`The User ${user.ada}`, '2025-01-02 04:00', '2025-01-02 03:00')],
  ],
  [
    'when a User without a login signed up',
    setUser(later, users.finn),
    [created(`The User ${user.finn}`, '2025-04-03 10:00', '2025-04-03 09:00')],
  ],
  [
    'an email',
    setUser("email = 'ada@elsewhere.example.com'", users.ada),
    [differs(`The User ${user.ada}`, 'email', '"ada@elsewhere.example.com"', '"ada@example.com"')],
  ],
  [
    'a name',
    setUser("name = 'Ada Byron'", users.ada),
    [differs(`The User ${user.ada}`, 'name', '"Ada Byron"', '"Ada"')],
  ],
  [
    'a confirmed email',
    setUser('email_verified = true', users.finn),
    [differs(`The User ${user.finn}`, 'confirmed email', 'yes', 'no')],
  ],
  [
    'a deleted password',
    `delete from accounts where user_id = '${users.ada}'`,
    [missing(`The credential account ${users.ada} of the User ${user.ada}`)],
  ],
  [
    'an added password',
    `insert into accounts (user_id, account_id, provider_id, password)
     values ('${users.finn}', '${users.finn}', 'credential', 'made-up')`,
    [added(`The credential account ${users.finn} of the User ${user.finn}`)],
  ],
  [
    "a Group's name",
    set('groups', "name = 'House'", `id = '${groups.flat}'`),
    [differs(`The Group ${group.flat}`, 'name', '"House"', '"Flat"')],
  ],
  [
    "a category's name",
    setCategory("name = 'Food'", categories.groceries),
    [differs(inPeriod(category.groceries), 'name', '"Food"', '"Groceries"')],
  ],
  [
    "a category's icon",
    setCategory('icon = null', categories.firewood),
    [differs(inPeriod(category.firewood), 'icon', 'none', '"flame"')],
  ],
  [
    'who owes whom',
    setCategory('shows_amounts_owed = true', categories.groceries),
    [differs(inPeriod(category.groceries), 'shows who owes whom', 'yes', 'no')],
  ],
  [
    'an Ending Category',
    setCategory('is_ending = true', categories.groceries),
    [differs(inPeriod(category.groceries), 'ending', 'yes', 'no')],
  ],
  [
    'a deleted category',
    `delete from period_categories where category_id = '${categories.firewood}';
     delete from categories where id = '${categories.firewood}'`,
    [
      missing(`The category ${category.firewood}`),
      missing(inPeriod(category.firewood)),
      missing(quota(member.benInCabin, category.firewood)),
      missing(quota(member.adaInCabin, category.firewood)),
    ],
  ],
  [
    "a Savings Goal's name",
    setGoal("name = 'Trip'", goals.holiday),
    [differs(savingsGoal(goal.holiday), 'name', '"Trip"', '"Holiday"')],
  ],
  [
    "a Savings Goal's icon",
    setGoal("icon = 'house'", goals.sofa),
    [differs(savingsGoal(goal.sofa), 'icon', '"house"', 'none')],
  ],
  [
    'a deleted Savings Goal',
    `delete from savings_goals where id = '${goals.sofa}'`,
    [
      missing(savingsGoal(goal.sofa)),
      missing(contribution(member.ada, goal.sofa)),
      missing(contribution(member.ben, goal.sofa)),
      missing(contribution(member.cleo, goal.sofa)),
      missing(contribution(member.finn, goal.sofa)),
    ],
  ],
  [
    'a second Period',
    `insert into periods (group_id, month) values ('${groups.flat}', '2027-01-01')`,
    [`The Group ${group.flat} has 2 Periods in the new database, and should have one.`],
  ],
  [
    'an archived Period',
    set('periods', 'archived_at = now()', `group_id = '${groups.cabin}'`),
    [`The Period of the Group ${group.cabin} is archived.`],
  ],
  [
    'an Expense',
    `insert into expenses (group_id, category_id, payer_id, description, amount_cents, date)
     values ('${groups.cabin}', '${categories.firewood}', '${members.adaInCabin}', 'Logs', 100, '2026-12-05')`,
    ['The new database has Expenses: 1. It should have none of them.'],
  ],
  [
    'a Transfer',
    `insert into transfers (group_id, category_id, giver_id, receiver_id, amount_cents, date)
     values ('${groups.cabin}', '${categories.firewood}', '${members.adaInCabin}',
       '${members.benInCabin}', 100, '2026-12-05')`,
    ['The new database has Transfers: 1. It should have none of them.'],
  ],
];

describe('a figure that differs', () => {
  it.each(changes)('finds %s', async (_, change, expected) => {
    const { changeNew, compare } = await imported();
    await changeNew(change);

    const { differences } = await compare();

    expect(differences.toSorted()).toStrictEqual(expected.toSorted());
  });

  it('finds a deleted Member, and everything that was theirs', async () => {
    const { changeNew, compare } = await imported();
    await changeNew(`delete from period_members where member_id = '${members.finn}';
      delete from members where id = '${members.finn}'`);

    const { differences } = await compare();

    expect(differences).toStrictEqual(
      expect.arrayContaining([
        missing(`The Member ${member.finn}`),
        missing(`The income of the Member ${member.finn}`),
        missing(quota(member.finn, category.groceries)),
        missing(contribution(member.finn, goal.holiday)),
        differs(contribution(member.ada, goal.sofa), 'amount', '€465.06', '€377.31'),
      ]),
    );
  });

  it('finds a User and a Member that the old database lacks', async () => {
    const { changeNew, compare } = await imported();
    const [userId, memberId] = [randomUUID(), randomUUID()];
    await changeNew(`insert into users (id, name, email)
        values ('${userId}', 'Hal', 'hal@example.com');
      insert into members (id, group_id, user_id) values ('${memberId}', '${groups.cabin}', '${userId}')`);

    const { differences } = await compare();

    expect(differences).toStrictEqual([
      added(`The User ${userId}`),
      added(`The Member ${memberId}`),
    ]);
  });

  it('stops on a blank email, also where both databases hold it', async () => {
    const { changeOld, changeNew, compare } = await imported();
    await changeOld(set('auth.users', "email = ''", `id = '${users.ada}'`));
    await changeNew(setUser("email = ''", users.ada));

    const { differences } = await compare();

    expect(differences).toStrictEqual([
      `The User ${user.ada} has no email in the old database, so they could not log in.`,
    ]);
  });

  it('finds what changed in the old database since the import', async () => {
    const { changeOld, compare } = await imported();
    await changeOld(
      set('calculoides.group_members', 'income = -1', `id = '${members.adaInCabin}'`),
    );

    const { differences } = await compare();

    expect(differences).toContain(
      `The income of the Member ${member.adaInCabin} is -1.00 in the old database, which is not an amount.`,
    );
  });
});

describe('the passwords', () => {
  it("stops on a hash that isn't the old app's, without printing either", async () => {
    const { changeNew, compare } = await imported();
    await changeNew(
      set('accounts', "password = '$2a$10$anothermadeuphash'", `user_id = '${users.ada}'`),
    );

    const { differences } = await compare();

    expect(differences).toStrictEqual([
      `The password of the User ${user.ada} isn't stored as the old app's hash.`,
    ]);
  });

  it('stops on a hash that is not bcrypt, also where both databases hold it', async () => {
    const { changeOld, changeNew, compare } = await imported();
    const hash = '$2a$10$tooshort';
    await changeOld(set('auth.users', `encrypted_password = '${hash}'`, `id = '${users.ada}'`));
    await changeNew(set('accounts', `password = '${hash}'`, `user_id = '${users.ada}'`));

    const { differences } = await compare();

    expect(differences).toStrictEqual([
      `The password of the User ${user.ada} isn't a bcrypt hash in the old database.`,
    ]);
  });

  it.each([
    ['the same password', 'abc123'],
    ['another password', 'not abc123'],
  ])('stops on a scrypt hash, even of %s', async (_, password) => {
    const { changeNew, compare } = await imported();
    const hash = await hashPassword(password);
    await changeNew(set('accounts', `password = '${hash}'`, `user_id = '${users.ada}'`));

    const { differences } = await compare();

    expect(differences).toStrictEqual([
      `The password of the User ${user.ada} isn't stored as the old app's hash.`,
    ]);
  });
});

const everyone: Answers = {
  ...answers,
  categories: new Map(answers.categories).set(categories.groceries, 'everyone'),
};

const link = (categoryId: string, memberId: string) =>
  `insert into calculoides.category_members ("categoryId", "memberId")
   values ('${categoryId}', '${memberId}')`;

describe('what differs on purpose', () => {
  it('passes a Group where nobody has an income, whose quotas were €0 in the old app', async () => {
    const { compare } = await imported({
      changeOld: 'update calculoides.group_members set income = 0',
    });

    await expect(compare()).resolves.toMatchObject({ differences: [] });
  });

  it('passes a category where no responsible Member has an income', async () => {
    const { compare } = await imported({
      changeOld: `delete from calculoides.category_members where "categoryId" = '${categories.groceries}';
        ${link(categories.groceries, members.cleo)}`,
    });

    await expect(compare()).resolves.toMatchObject({ differences: [] });
  });

  it('passes a restricted category that the answers give to everyone', async () => {
    const { compare } = await imported({ given: everyone });

    await expect(compare()).resolves.toMatchObject({ differences: [] });
  });

  it("passes a category linked only to another Group's Member, which is for nobody", async () => {
    const given: Answers = {
      ...answers,
      categories: new Map(answers.categories).set(categories.firewood, 'only these'),
    };
    const { compare } = await imported({
      changeOld: link(categories.firewood, members.finn),
      given,
    });

    await expect(compare()).resolves.toMatchObject({ differences: [] });
  });
});

describe('the answers', () => {
  it('stops without an answer for a restricted category', async () => {
    const { compare } = await imported();
    const given = new Map(answers.categories);
    given.delete(categories.internet);

    await expect(compare({ ...answers, categories: given })).resolves.toMatchObject({
      differences: [`No answer for the restricted category Internet (${categories.internet}).`],
      periods: [],
    });
  });

  it("stops on an answer that isn't the one the import took", async () => {
    const { compare } = await imported();

    const { differences } = await compare(everyone);

    expect(differences).toContain(
      differs(
        inPeriod(category.groceries),
        'who it is for',
        `"${member.ada}, ${member.ben}"`,
        '"everyone"',
      ),
    );
  });
});

describe('what the import skipped', () => {
  it('is listed, with how many records stay behind', async () => {
    const { compare } = await imported();

    const { leftBehind } = await compare();

    expect(leftBehind).toStrictEqual([
      `The Demo Group: Demo (${groups.demo})`,
      `Its Members: Ada in Demo (${members.adaInDemo}), Dora in Demo (${members.dora})`,
      `Its categories: Demo food (${categories.demoFood})`,
      `Its Savings Goals: Demo goal (${goals.demo})`,
      'Its customised Contributions: 1',
      `Users only in the Demo Group: Dora (${users.dora})`,
      `Logins without a User: gus@example.com (${users.gus})`,
      'Expenses: 1',
      'Transfers: 1',
      'Settlements: 0',
      'Invitations: 0',
    ]);
  });

  it("includes links to another Group's Member", async () => {
    const { compare } = await imported({
      changeOld: link(categories.groceries, members.adaInCabin),
    });

    const { leftBehind } = await compare();

    expect(leftBehind).toContain(
      `Links to another Group's Member: ${member.adaInCabin} to ${category.groceries}`,
    );
  });
});

/** Every row of a database, with the transaction that last wrote it. */
async function contents(url: string): Promise<string[]> {
  const pool = new Pool({ connectionString: url });
  try {
    const { rows: tables } = await pool.query<{ name: string }>(
      `select format('%I.%I', schemaname, tablename) as name from pg_tables
       where schemaname in ('public', 'calculoides', 'auth') order by 1`,
    );
    const rows = await Promise.all(
      tables.map(async ({ name }) => {
        const found = await pool.query<{ row: string }>(
          `select '${name} ' || xmin::text || ' ' || t::text as row from ${name} t order by 1`,
        );
        return found.rows.map(({ row }) => row);
      }),
    );
    return rows.flat();
  } finally {
    await pool.end();
  }
}

describe('reading', () => {
  it('writes to neither database', async () => {
    const { oldUrl, newUrl, compare } = await imported();
    const before = await Promise.all([contents(oldUrl), contents(newUrl)]);

    await compare();

    await expect(Promise.all([contents(oldUrl), contents(newUrl)])).resolves.toStrictEqual(before);
  });

  it('cannot write to the new database, even where a read of it would', async () => {
    const { changeNew, compare } = await imported();
    // Reading the Users now writes a row, as a view that logs its readers would.
    await changeNew(`create table reads (at timestamptz default now());
      create function note_read() returns boolean volatile language sql
        as 'insert into reads default values; select true';
      alter table users rename to users_table;
      create view users as select * from users_table where note_read()`);

    const failure = await compare().catch((error: unknown) => error);

    expect(inspect(failure)).toContain('in a read-only transaction');
  });
});

const stale = (of: string) =>
  `The Period of the Group ${of} is for December 2026, and it is now January 2027. The comparison must run in the month of the import.`;

describe('the month', () => {
  it('stops once it is no longer the month of the Periods, by the date in Madrid', async () => {
    const { compare } = await imported();

    // Still 31 December in Madrid.
    vi.setSystemTime(new Date('2026-12-31T22:30:00Z'));
    await expect(compare()).resolves.toMatchObject({ differences: [] });

    // Already 1 January there.
    vi.setSystemTime(new Date('2026-12-31T23:30:00Z'));
    const { differences } = await compare();

    expect(differences).toStrictEqual([stale(group.flat), stale(group.cabin)]);
  });
});

describe('right after an import', () => {
  it('finds nothing where Supabase keeps a time to the microsecond', async () => {
    const { compare } = await imported({
      changeOld: "update auth.users set created_at = '2025-01-02 03:00:00.123987+00'",
    });

    await expect(compare()).resolves.toMatchObject({ differences: [] });
  });

  it('finds nothing, also where old and new default Contributions differ', async () => {
    const { database, compare } = await imported();
    // Ada's default to Holiday under the new rules, from what the import saved.
    const holiday = await database
      .select({
        target: savingsGoals.targetCents,
        currentAmount: savingsGoals.currentCents,
        targetMonth: savingsGoals.targetMonth,
      })
      .from(savingsGoals)
      .where(eq(savingsGoals.id, goals.holiday));
    const inFlat = await database
      .select({ id: periodMembers.memberId, income: periodMembers.incomeCents })
      .from(periodMembers)
      .where(eq(periodMembers.groupId, groups.flat));
    const adas = holiday.map((goal) =>
      goalFigures({ ...goal, customised: new Map() }, inFlat, '2026-12-01').contributions.get(
        members.ada,
      ),
    );

    // The old app's, by hand, is €145.22: €308.29 a month (to the nearest cent),
    // of which Ada's Income Percentage, 47.1, rounds down to €145.20, and as the
    // highest she also got the €0.02 that rounding left.
    expect(adas).toStrictEqual([14_541]);

    await expect(compare()).resolves.toMatchObject({
      differences: [],
      periods: ['Flat: December 2026', 'Cabin: December 2026'],
    });
  });
});
