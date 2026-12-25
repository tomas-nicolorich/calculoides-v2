import { attachDatabasePool } from '@vercel/functions';
import { defineRelations } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { readSettings } from '../settings/settings.ts';
import { accounts, sessions, users, verifications } from './schema.ts';

/** A pool of connections on the pooled address. */
function connections(): Pool {
  const pool = new Pool({ connectionString: readSettings().databaseUrl, max: 5 });
  // An idle connection the server drops would otherwise crash the process.
  pool.on('error', (error) => {
    process.stderr.write(`Idle Postgres connection failed: ${error.message}\n`);
  });
  // Lets Vercel close idle connections before it suspends a function.
  attachDatabasePool(pool);
  return pool;
}

// The one pool the whole app shares for its data.
const pool = connections();

/** The tables Better Auth reads and writes, under the names it asks for. */
export const authTables = { users, sessions, accounts, verifications };

// Drizzle rc.6 silently ignores `drizzle(pool)`, so pass it as `client`.
export const database = drizzle({ client: pool, relations: defineRelations(authTables) });

// A pool apart, for a lock that is held while `database` does the work. Were
// they one, enough holders could take every connection and wait for another.
export const lockDatabase = drizzle({ client: connections() });

export type Transaction = Parameters<Parameters<typeof database.transaction>[0]>[0];

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

/** Whether an ID can be one of the database's. A query with any other text fails. */
export function isUuid(value: string): boolean {
  return uuid.test(value);
}
