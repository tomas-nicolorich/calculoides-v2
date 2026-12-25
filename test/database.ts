import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Client, Pool } from 'pg';
import { localDatabaseUrl } from '../scripts/postgres.ts';

const migrationsFolder = fileURLToPath(new URL('../drizzle', import.meta.url));

function uniqueSuffix(): string {
  return randomUUID().replaceAll('-', '').slice(0, 16);
}

/** Names one test run, so that runs in other worktrees can't collide with it. */
export function newRunName(): string {
  return `test_${uniqueSuffix()}`;
}

/**
 * A database of its own inside the run, without tables. Returns its address.
 * Postgres must be running: each runner's global setup starts it once, because
 * workers would race to create the container.
 */
export async function createEmptyDatabase(run: string): Promise<string> {
  const name = `${run}_${uniqueSuffix()}`;
  const server = new Client({ connectionString: localDatabaseUrl });
  await server.connect();
  await server.query(`create database ${name}`);
  await server.end();

  const url = new URL(localDatabaseUrl);
  url.pathname = `/${name}`;
  return url.href;
}

/** The same, with the app's tables. */
export async function createThrowawayDatabase(run: string): Promise<string> {
  const url = await createEmptyDatabase(run);
  const pool = new Pool({ connectionString: url });
  await migrate(drizzle({ client: pool }), { migrationsFolder });
  await pool.end();
  return url;
}

export async function dropThrowawayDatabases(run: string): Promise<void> {
  // A pool, because one connection can't take the drops below at the same time.
  const server = new Pool({ connectionString: localDatabaseUrl });
  const { rows } = await server.query<{ datname: string }>(
    'select datname from pg_database where starts_with(datname, $1)',
    [run],
  );
  await Promise.all(
    rows.map(({ datname }) => server.query(`drop database ${datname} with (force)`)),
  );
  await server.end();
}
