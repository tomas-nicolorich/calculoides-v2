// The import: people, passwords, Groups, categories and Savings Goals move from
// the old database into an empty new one, all in one transaction. Nothing else
// writes to the new database meanwhile, so it needs no lock of a Period.
import { DrizzleQueryError, is, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { PgTable } from 'drizzle-orm/pg-core';
import type { PgInsertValue } from 'drizzle-orm/pg-core';
import type { Pool } from 'pg';
import { currentMonth } from '../../src/calendar/today.ts';
import * as schema from '../../src/database/schema.ts';
import { answerProblems } from './answers.ts';
import type { Answers } from './answers.ts';
import { newRows } from './new-rows.ts';
import type { NewRows } from './new-rows.ts';
import { readOldDatabase } from './old-database.ts';
import { survey } from './survey.ts';
import type { Survey } from './survey.ts';
import { whoMoves } from './who-moves.ts';

type NewDatabase = ReturnType<typeof drizzle>;
type Transaction = Parameters<Parameters<NewDatabase['transaction']>[0]>[0];

/** How many of each the import wrote. */
type Counts = Record<'users' | 'accounts' | 'groups' | 'members', number> &
  Record<'categories' | 'savingsGoals' | 'customContributions', number>;

export type ImportResult = { survey: Survey } & (
  | { outcome: 'imported'; month: string; counts: Counts }
  | { outcome: 'stopped'; problems: string[] }
);

/** Whether no table of the app has a row. */
async function isEmpty(transaction: Transaction): Promise<boolean> {
  const tables = Object.values(schema).filter((value) => is(value, PgTable));
  const anyRow = sql.join(
    tables.map((table) => sql`exists (select 1 from ${table})`),
    sql` or `,
  );
  const { rows } = await transaction.execute<{ used: boolean }>(sql`select ${anyRow} as used`);
  return rows.every((row) => !row.used);
}

async function insert<Table extends PgTable>(
  transaction: Transaction,
  table: Table,
  rows: PgInsertValue<Table>[],
): Promise<void> {
  // Drizzle refuses an insert without rows.
  if (rows.length > 0) {
    await transaction.insert(table).values(rows);
  }
}

/** Parents before what points at them. */
async function insertAll(transaction: Transaction, rows: NewRows): Promise<void> {
  await insert(transaction, schema.users, rows.users);
  await insert(transaction, schema.accounts, rows.accounts);
  await insert(transaction, schema.groups, rows.groups);
  await insert(transaction, schema.members, rows.members);
  await insert(transaction, schema.periods, rows.periods);
  await insert(transaction, schema.periodMembers, rows.periodMembers);
  await insert(transaction, schema.categories, rows.categories);
  await insert(transaction, schema.periodCategories, rows.periodCategories);
  await insert(transaction, schema.periodCategoryMembers, rows.periodCategoryMembers);
  await insert(transaction, schema.savingsGoals, rows.savingsGoals);
  await insert(transaction, schema.customContributions, rows.customContributions);
}

/** Writes the rows, unless something stops it. Returns everything that does. */
async function write(to: Pool, rows: NewRows, problems: string[]): Promise<string[]> {
  try {
    return await drizzle({ client: to }).transaction(async (transaction) => {
      const full = (await isEmpty(transaction)) ? [] : ['The new database is not empty.'];
      const stopping = [...full, ...problems];
      if (stopping.length === 0) {
        await insertAll(transaction, rows);
      }
      return stopping;
    });
  } catch (error) {
    if (error instanceof DrizzleQueryError) {
      // Its message holds the values of the query, password hashes among them, so
      // only what Postgres said goes on.
      const reason = error.cause instanceof Error ? error.cause.message : 'No reason given.';
      // oxlint-disable-next-line eslint/preserve-caught-error -- the caught error holds password hashes
      throw new Error(
        `Writing the new database failed. It is one transaction, so nothing is half written. ${reason}`,
      );
    }
    throw error;
  }
}

/**
 * Imports the old database `from` into the empty new one `to`, or writes nothing
 * and says why. Each Group gets one Period, for the current month. No error it
 * throws holds a password hash.
 */
export async function importData({
  from,
  to,
  answers,
}: {
  from: Pool;
  to: Pool;
  answers: Answers;
}): Promise<ImportResult> {
  const data = await readOldDatabase(from);
  const moving = whoMoves(data, answers.demoGroup);
  const month = currentMonth();
  const { rows, problems } = newRows(data, moving, { answers, month });
  const stopping = await write(to, rows, [...answerProblems(data, moving, answers), ...problems]);
  const shown = survey(data, moving);
  if (stopping.length > 0) {
    return { outcome: 'stopped', survey: shown, problems: stopping };
  }
  const counts = {
    users: rows.users.length,
    accounts: rows.accounts.length,
    groups: rows.groups.length,
    members: rows.members.length,
    categories: rows.categories.length,
    savingsGoals: rows.savingsGoals.length,
    customContributions: rows.customContributions.length,
  };
  return { outcome: 'imported', survey: shown, month, counts };
}
