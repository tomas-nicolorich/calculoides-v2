import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { groups } from '../src/database/schema.ts';

const seededGroups = [
  { id: '11111111-1111-4111-8111-111111111111', name: 'Example flat' },
  { id: '22222222-2222-4222-8222-222222222222', name: 'Example house' },
];

/** Fills a database with made-up data. Running it again changes nothing. */
export async function seed(url: string): Promise<void> {
  const pool = new Pool({ connectionString: url });
  await drizzle({ client: pool }).insert(groups).values(seededGroups).onConflictDoNothing();
  await pool.end();
}
