import { describe, expect, it } from 'vitest';
import { database } from '../database/database.ts';
import { groups } from '../database/schema.ts';
import { listGroups } from './groups.ts';

describe('listing Groups', () => {
  it('returns every Group in Postgres, ordered by name', async () => {
    await database
      .insert(groups)
      .values([{ name: 'Flat on Calle Mayor' }, { name: 'Beach house' }]);

    const listed = await listGroups();

    expect(listed.map((group) => group.name)).toStrictEqual(['Beach house', 'Flat on Calle Mayor']);
  });
});
