// A database like the old app's, holding the made-up data of `old-data.sql`, for
// tests of the import and the comparison.
import { readFile } from 'node:fs/promises';
import { Client } from 'pg';
import { createEmptyDatabase } from './database.ts';

const id = (kind: string, number: number) => `${kind}0000000-0000-4000-8000-00000000000${number}`;
const user = (number: number) => id('a', number);
const group = (number: number) => id('b', number);
const member = (number: number) => id('c', number);
const category = (number: number) => id('d', number);
const goal = (number: number) => id('e', number);
const contribution = (number: number) => id('9', number);

/** Whose ID is which in `old-data.sql`. */
export const old = {
  users: {
    ada: user(1),
    ben: user(2),
    cleo: user(3),
    dora: user(4),
    eve: user(5),
    finn: user(6),
    /** A login without a User. */
    gus: user(7),
  },
  groups: { flat: group(1), cabin: group(2), demo: group(3) },
  members: {
    ada: member(1),
    ben: member(2),
    cleo: member(3),
    finn: member(4),
    benInCabin: member(5),
    adaInCabin: member(6),
    adaInDemo: member(7),
    dora: member(8),
  },
  categories: {
    rent: category(1),
    groceries: category(2),
    internet: category(3),
    firewood: category(4),
    demoFood: category(5),
  },
  goals: { holiday: goal(1), sofa: goal(2), demo: goal(3) },
  contributions: { benToHoliday: contribution(1), demo: contribution(2) },
};

function file(name: string): Promise<string> {
  return readFile(new URL(name, import.meta.url), 'utf8');
}

/** Runs SQL on a database of a test. */
export async function runSql(url: string, statements: string): Promise<void> {
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    await client.query(statements);
  } finally {
    await client.end();
  }
}

/** An old database of its own inside the run. Returns its address. */
export async function createOldDatabase(run: string): Promise<string> {
  const url = await createEmptyDatabase(run);
  await runSql(url, await file('old-schema.sql'));
  await runSql(url, await file('old-data.sql'));
  return url;
}
