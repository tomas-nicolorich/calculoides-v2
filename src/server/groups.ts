import { asc } from 'drizzle-orm';
import { database } from '../database/database.ts';
import { groups } from '../database/schema.ts';

export function listGroups(): Promise<{ id: string; name: string }[]> {
  return database
    .select({ id: groups.id, name: groups.name })
    .from(groups)
    .orderBy(asc(groups.name));
}
