import { attachDatabasePool } from '@vercel/functions';
import { defineRelations } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { readSettings } from '../settings/settings.ts';
import { accounts, sessions, users, verifications } from './schema.ts';

// The one pool the whole app shares, on the pooled address.
const pool = new Pool({ connectionString: readSettings().databaseUrl, max: 5 });

// An idle connection the server drops would otherwise crash the process.
pool.on('error', (error) => {
  process.stderr.write(`Idle Postgres connection failed: ${error.message}\n`);
});

// Lets Vercel close idle connections before it suspends a function.
attachDatabasePool(pool);

/** The tables Better Auth reads and writes, under the names it asks for. */
export const authTables = { users, sessions, accounts, verifications };

// Drizzle rc.6 silently ignores `drizzle(pool)`, so pass it as `client`.
export const database = drizzle({ client: pool, relations: defineRelations(authTables) });

export type Transaction = Parameters<Parameters<typeof database.transaction>[0]>[0];
