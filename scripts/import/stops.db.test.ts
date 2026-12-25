// What stops the import, with nothing written.
import { randomUUID } from 'node:crypto';
import { inspect } from 'node:util';
import { Pool } from 'pg';
import { afterEach, describe, expect, inject, it } from 'vitest';
import { answers, countNewRows, databases, disconnect } from '../../test/import.ts';
import { old, runSql } from '../../test/old-database.ts';
import type { Answers } from './answers.ts';
import { importData } from './import-data.ts';

const { ada, ben, dora, gus } = old.users;
const { flat, demo } = old.groups;
const { groceries, internet, rent } = old.categories;
const contribution = old.contributions.benToHoliday;

const login = (set: string, id: string) => `update auth.users set ${set} where id = '${id}'`;
const set = (table: string, change: string, id: string) =>
  `update calculoides.${table} set ${change} where id = '${id}'`;

afterEach(disconnect);

/** Runs the import and expects it to stop, writing nothing. Returns why. */
async function stops(change: string, given: Answers = answers): Promise<string> {
  const made = await databases();
  if (change !== '') {
    await made.changeOld(change);
  }

  const result = await made.import(given);

  await expect(countNewRows(made.to)).resolves.toBe(0);
  return result.outcome === 'stopped' ? result.problems.join('\n') : 'It did not stop.';
}

describe('the answers', () => {
  it('stops without an answer for a restricted category, naming it', async () => {
    const categories = new Map(answers.categories);
    categories.delete(internet);

    await expect(stops('', { ...answers, categories })).resolves.toBe(
      `No answer for the restricted category Internet (${internet}).`,
    );
  });

  it('stops without a Demo Group', async () => {
    await expect(stops('', { ...answers, demoGroup: null })).resolves.toContain(
      'names no Demo Group',
    );
  });

  it('stops on an ID it does not know', async () => {
    const id = randomUUID();
    const unrestricted = new Map(answers.categories).set(rent, 'everyone');

    await expect(stops('', { ...answers, demoGroup: id })).resolves.toContain(id);
    await expect(stops('', { ...answers, categories: unrestricted })).resolves.toContain(rent);
  });
});

describe('what the new database refuses', () => {
  it('stops when two emails differ only in capitals', async () => {
    const change = set('users', `email = 'ADA@Example.com'`, old.users.finn);

    await expect(stops(change)).resolves.toContain(`${ada} and ${old.users.finn}`);
  });

  it.each([
    ['a negative income', 'group_members', 'income = -1', old.members.ben],
    ['an income above the limit', 'group_members', 'income = 21474836.48', old.members.ben],
    ['a negative category amount', 'categories', '"monthlyBudget" = -0.01', groceries],
    ['a category amount above the limit', 'categories', '"monthlyBudget" = 30000000', groceries],
    ['a target of 0', 'savings_goals', '"targetAmount" = 0', old.goals.holiday],
    ['a negative Current Amount', 'savings_goals', '"currentAmount" = -5', old.goals.holiday],
    ['a negative Contribution', 'savings_goal_contributions', '"customAmount" = -1', contribution],
  ])('stops on %s', async (_, table, change, id) => {
    await expect(stops(set(table, change, id))).resolves.toContain(id);
  });

  it("stops when a Group's Owner isn't one of its Members", async () => {
    const change = set('groups', `"ownerId" = '${dora}'`, flat);

    await expect(stops(change)).resolves.toBe(
      `The Owner of the Group ${flat} isn't one of its Members.`,
    );
  });

  it.each([
    ['Group', 'groups', flat],
    ['category', 'categories', rent],
    ['Savings Goal', 'savings_goals', old.goals.sofa],
  ])('stops on a %s with a blank name', async (kind, table, id) => {
    await expect(stops(set(table, `name = '  '`, id))).resolves.toBe(
      `The ${kind} ${id} has a blank name.`,
    );
  });

  it('stops on a Contribution that crosses Groups', async () => {
    const change = set(
      'savings_goal_contributions',
      `"memberId" = '${old.members.benInCabin}'`,
      contribution,
    );

    await expect(stops(change)).resolves.toContain(contribution);
  });
});

describe('the logins', () => {
  it.each([
    ['deleted', 'deleted_at = now()'],
    ['banned', 'banned_until = now()'],
    ['an SSO login', 'is_sso_user = true'],
    ['anonymous', 'is_anonymous = true'],
  ])('stops when the login of a User who moves is %s', async (state, change) => {
    await expect(stops(login(change, ben))).resolves.toContain(`${ben} is ${state}.`);
  });

  it.each([
    ['missing', 'null'],
    ['empty', "''"],
    ['blank', "'   '"],
  ])('stops when the email of a login is %s', async (_, email) => {
    await expect(stops(login(`email = ${email}`, ben))).resolves.toBe(
      `The login of the User ${ben} has no email.`,
    );
  });

  it('stops on a blank email of a User without a login', async () => {
    const change = set('users', `email = '  '`, old.users.finn);

    await expect(stops(change)).resolves.toBe(`The User ${old.users.finn} has no email.`);
  });

  // 22 characters of salt and 31 of hash, in bcrypt's alphabet.
  const rest = 'ViPAmIotktbzbx2S7wdxiebjA6c8L1wCGohJ.v3nJHXBhmU6oMrHe';

  it.each([
    ['of another algorithm', '$argon2id$v=19$m=65536,t=2,p=1$c29tZXNhbHQ$aGFzaGhhc2g'],
    ['of another version', `$2x$10$${rest}`],
    ['with a cost below 4', `$2a$03$${rest}`],
    ['with a cost above 31', `$2a$32$${rest}`],
    ['with no cost', `$2a$${rest}`],
    ['one character short', `$2a$10$${rest.slice(1)}`],
    ['one character long', `$2a$10$${rest}e`],
    ["with a character outside bcrypt's alphabet", `$2a$10$${rest.slice(1)}=`],
  ])('stops on a hash %s, without printing it', async (_, hash) => {
    const why = await stops(login(`encrypted_password = '${hash}'`, ben));

    expect(why).toBe(`The login of the User ${ben} has a password hash that isn't bcrypt.`);
  });

  it('imports past a banned or deleted login of someone who stays behind', async () => {
    const made = await databases();
    await made.changeOld(login('banned_until = now()', dora));
    await made.changeOld(login('deleted_at = now()', gus));

    await expect(made.import()).resolves.toMatchObject({ outcome: 'imported' });
  });
});

describe('the Demo Group', () => {
  it('is not checked, because it stays behind', async () => {
    const made = await databases();
    await made.changeOld(set('group_members', 'income = -1', old.members.dora));
    await made.changeOld(set('groups', `name = ' '`, demo));

    await expect(made.import()).resolves.toMatchObject({ outcome: 'imported' });
  });
});

describe('the two databases', () => {
  it('stops when the new one has a row in any table of the app', async () => {
    const made = await databases();
    await made.changeNew(`insert into attempts (key, expires_at) values ('made-up', now())`);

    const result = await made.import();

    expect(result).toMatchObject({
      outcome: 'stopped',
      problems: ['The new database is not empty.'],
    });
    await expect(countNewRows(made.to)).resolves.toBe(1);
  });

  // A real constraint that the write of one table meets. The query of the
  // accounts holds the password hashes, and the Contributions are written last.
  it.each(['accounts', 'custom_contributions'])(
    'leaves the new one empty when writing %s fails, and keeps hashes out of the error',
    async (table) => {
      const made = await databases();
      await made.changeNew(`alter table ${table} add constraint none check (false)`);

      const failure = await made.import().catch((error: unknown) => error);

      expect(String(failure)).toContain('violates check constraint "none"');
      expect(inspect(failure, { depth: 10 })).not.toContain('$2a$');
      await expect(countNewRows(made.to)).resolves.toBe(0);
    },
  );

  it.each(['auth.users', 'calculoides.group_members'])(
    'stops when the old one gives no rows from %s',
    async (table) => {
      const made = await databases();
      await made.changeOld(`delete from ${table}`);

      await expect(made.import()).rejects.toThrow('The old database gave no');
      await expect(countNewRows(made.to)).resolves.toBe(0);
    },
  );

  it('stops when row-level security would hide rows from the role', async () => {
    const made = await databases();
    // Roles belong to the whole server, so each run names its own.
    const role = `${inject('databaseRun')}_reader`;
    await made.changeOld(`
      create role ${role};
      grant usage on schema calculoides, auth to ${role};
      grant select on all tables in schema calculoides, auth to ${role};
      alter table calculoides.category_members enable row level security;
    `);
    const url = new URL(made.oldUrl);
    url.searchParams.set('options', `-c role=${role}`);
    const from = new Pool({ connectionString: url.href });
    try {
      await expect(importData({ from, to: made.to, answers })).rejects.toThrow(
        'row-level security',
      );

      await expect(countNewRows(made.to)).resolves.toBe(0);
    } finally {
      await from.end();
      await runSql(made.oldUrl, `drop owned by ${role}; drop role ${role}`);
    }
  });
});
