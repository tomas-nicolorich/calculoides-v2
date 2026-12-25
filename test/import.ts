// What tests of the import share: the two databases of one run of it, and what it
// takes and leaves behind.
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { inject } from 'vitest';
import type { Answers } from '../scripts/import/answers.ts';
import { importData } from '../scripts/import/import-data.ts';
import { createThrowawayDatabase } from './database.ts';
import { createOldDatabase, old, runSql } from './old-database.ts';

/** Every answer the made-up data needs. */
export const answers: Answers = {
  demoGroup: old.groups.demo,
  categories: new Map([
    [old.categories.groceries, 'only these'],
    [old.categories.internet, 'everyone'],
  ]),
};

const open: Pool[] = [];

function connect(url: string): Pool {
  const pool = new Pool({ connectionString: url, max: 2 });
  open.push(pool);
  return pool;
}

/** Call it after each test. */
export async function disconnect(): Promise<void> {
  await Promise.all(open.splice(0).map((pool) => pool.end()));
}

/** A filled old database and an empty new one, both for this test alone. */
export async function databases() {
  const run = inject('databaseRun');
  const [oldUrl, newUrl] = await Promise.all([
    createOldDatabase(run),
    createThrowawayDatabase(run),
  ]);
  const from = connect(oldUrl);
  const to = connect(newUrl);
  return {
    oldUrl,
    newUrl,
    from,
    to,
    database: drizzle({ client: to }),
    changeOld: (statements: string) => runSql(oldUrl, statements),
    changeNew: (statements: string) => runSql(newUrl, statements),
    import: (given: Answers = answers) => importData({ from, to, answers: given }),
  };
}

/** How many rows the new database holds, in all of the app's tables. */
export async function countNewRows(pool: Pool): Promise<number> {
  const { rows } = await pool.query<{ total: string }>(
    `select coalesce(sum((xpath('/row/n/text()',
       query_to_xml(format('select count(*) as n from %I', tablename), false, true, '')))[1]::text::int), 0)
       as total
     from pg_tables where schemaname = 'public'`,
  );
  return Number(rows[0]?.total);
}
