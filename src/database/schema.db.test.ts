// The Drizzle schema, as the migrations create it, is the one schema.sql describes.
import { readFile } from 'node:fs/promises';
import { Client } from 'pg';
import { describe, expect, inject, it } from 'vitest';
import { createEmptyDatabase } from '../../test/database.ts';
import { readSettings } from '../settings/settings.ts';

const reference = new URL('../../.scratch/calculoides-rebuild/assets/schema.sql', import.meta.url);

async function connected<Result>(url: string, run: (client: Client) => Promise<Result>) {
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    return await run(client);
  } finally {
    await client.end();
  }
}

/** Everything Postgres says about the tables, one line each, so that a difference is readable. */
const catalog = {
  // Sorted by name: the order of the columns changes nothing.
  columns: `
    select concat_ws(' | ', c.relname, a.attname, format_type(a.atttypid, a.atttypmod),
      case when a.attnotnull then 'not null' end, nullif(a.attgenerated, ''),
      pg_get_expr(d.adbin, d.adrelid)) as line
    from pg_attribute a
    join pg_class c on c.oid = a.attrelid
    left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
    where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
      and a.attnum > 0 and not a.attisdropped
    order by line`,
  constraints: `
    select concat_ws(' | ', conrelid::regclass, conname, pg_get_constraintdef(oid)) as line
    from pg_constraint
    where connamespace = 'public'::regnamespace
    order by line`,
  indexes: `
    select indexdef as line from pg_indexes where schemaname = 'public' order by line`,
  enums: `
    select concat_ws(' | ', t.typname, string_agg(e.enumlabel, ',' order by e.enumsortorder)) as line
    from pg_type t
    join pg_enum e on e.enumtypid = t.oid
    where t.typnamespace = 'public'::regnamespace
    group by t.typname
    order by line`,
};

function describeTables(url: string): Promise<Record<string, string[]>> {
  return connected(url, async (client) => {
    const described: Record<string, string[]> = {};
    for (const [part, query] of Object.entries(catalog)) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- one connection, one query at a time
      const { rows } = await client.query<{ line: string }>(query);
      described[part] = rows.map((row) => row.line);
    }
    return described;
  });
}

describe('the database', () => {
  it('has every table, key, constraint, index and calculated column of schema.sql', async () => {
    const referenceUrl = await createEmptyDatabase(inject('databaseRun'));
    const statements = await readFile(reference, 'utf8');
    await connected(referenceUrl, (client) => client.query(statements));

    // The throwaway database of this file, made by the migrations.
    const migrated = await describeTables(readSettings().databaseUrl);

    expect(migrated).toStrictEqual(await describeTables(referenceUrl));
  });
});
