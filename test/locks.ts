// For tests of what happens at the same time: makes two transactions overlap,
// and shows that one of them is waiting for the other.
import { Client } from 'pg';
import { expect, vi } from 'vitest';
import { readSettings } from '../src/settings/settings.ts';

async function connected(): Promise<Client> {
  const client = new Client({ connectionString: readSettings().databaseUrl });
  await client.connect();
  return client;
}

/** Returns once that many sessions of this database wait for a lock. */
export async function untilWaiting(sessions: number): Promise<void> {
  const client = await connected();
  try {
    await vi.waitFor(
      async () => {
        const { rows } = await client.query<{ waiting: number }>(
          `select count(*)::int as waiting from pg_stat_activity
           where datname = current_database() and wait_event_type = 'Lock'`,
        );
        expect(rows[0]?.waiting).toBe(sessions);
      },
      // Shorter than a test's own limit, so that a failure says what was missing.
      { timeout: 3000, interval: 10 },
    );
  } finally {
    await client.end();
  }
}

/**
 * A transaction of the test's own, for a change no server function makes yet.
 * What it locks stays locked until `commit`, which may be called again.
 */
export async function ownTransaction(): Promise<{
  run: (statement: string, values: string[]) => Promise<void>;
  commit: () => Promise<void>;
}> {
  const holder = await connected();
  await holder.query('begin');
  let open = true;
  return {
    run: async (statement, values) => {
      await holder.query(statement, values);
    },
    commit: async () => {
      if (open) {
        open = false;
        await holder.query('commit');
        await holder.end();
      }
    },
  };
}

/** Makes every write to `table` wait, until the returned function is called. */
export async function blockWrites(table: string): Promise<() => Promise<void>> {
  const holder = await connected();
  await holder.query(`begin; lock table ${table} in exclusive mode`);
  // Ending the connection ends its transaction, and so the lock.
  return () => holder.end();
}

/**
 * Makes every new row of `table` wait, until the returned function is called.
 * Unlike `blockWrites`, the rows that are there can still be changed and deleted.
 */
export async function holdInserts(table: string): Promise<() => Promise<void>> {
  const holder = await connected();
  await holder.query(`
    create or replace function hold_insert() returns trigger language plpgsql
    as 'begin perform pg_advisory_xact_lock(1); return new; end';
    create or replace trigger hold_insert before insert on ${table}
    for each row execute function hold_insert()`);
  await holder.query('begin; select pg_advisory_xact_lock(1)');
  return () => holder.end();
}

/**
 * Starts `first` while nobody can write to `table`, and `second` once `first`
 * waits there, then lets them go on. So `first` gets what both of them want,
 * and `second` has to wait for it.
 */
export async function inTurn<First, Second>(
  table: string,
  first: () => Promise<First>,
  second: () => Promise<Second>,
): Promise<[First, Second]> {
  const release = await blockWrites(table);
  try {
    const started = first();
    await untilWaiting(1);
    const next = second();
    await untilWaiting(2);
    await release();
    return await Promise.all([started, next]);
  } finally {
    // Again does nothing: only a failure leaves the table blocked here.
    await release();
  }
}

/**
 * Starts the requests while nobody can write to `table`, and lets them go on
 * once all of them are waiting. So none of them can finish before the others start.
 */
export async function allAtOnce<Result>(
  table: string,
  requests: (() => Promise<Result>)[],
): Promise<Result[]> {
  const release = await blockWrites(table);
  const letGo = async () => {
    await untilWaiting(requests.length);
    await release();
  };
  try {
    // Awaited together, so that a request that fails before waiting is reported.
    const [results] = await Promise.all([
      Promise.all(requests.map((request) => request())),
      letGo(),
    ]);
    return results;
  } finally {
    // Again does nothing: only a failure leaves the table blocked here.
    await release();
  }
}
