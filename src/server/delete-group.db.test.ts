// What deleting a Group removes and keeps.
import { inArray } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flat } from '../../test/flat.ts';
import { fullGroup, rowsOf, tablesOf } from '../../test/full-group.ts';
import { database } from '../database/database.ts';
import { users } from '../database/schema.ts';
import { deleteGroup, myGroups } from './groups.ts';
import { membersPage } from './members.ts';

type People = Awaited<ReturnType<typeof flat>>['people'];

function accountsOf(people: People) {
  const ids = Object.values(people).map((person) => person.userId);
  return database.select().from(users).where(inArray(users.id, ids)).orderBy(users.id);
}

function remove(people: People, groupId: string) {
  return deleteGroup(people.Owner.headers, { groupId });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-04-15T12:00:00Z') });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('deleting a Group', () => {
  it('leaves nothing of it, with other Members, archived months and all else in it', async () => {
    const { people } = await flat();
    const { groupId } = await fullGroup(people);
    // So that a table can't pass below because the Group never had a row in it.
    await expect(tablesOf(groupId, 'nothing')).resolves.toStrictEqual([]);

    await expect(remove(people, groupId)).resolves.toStrictEqual({ outcome: 'done' });

    await expect(tablesOf(groupId, 'something')).resolves.toStrictEqual([]);
    await expect(membersPage(people.Member.headers, groupId)).resolves.toBeNull();
  });

  it('keeps the User accounts, and changes nothing in other Groups', async () => {
    const { people } = await flat();
    const doomed = await fullGroup(people);
    const kept = await fullGroup(people);
    const before = { group: await rowsOf(kept.groupId), accounts: await accountsOf(people) };

    await remove(people, doomed.groupId);

    await expect(rowsOf(kept.groupId)).resolves.toStrictEqual(before.group);
    await expect(accountsOf(people)).resolves.toStrictEqual(before.accounts);
    const theirs = await myGroups(people.Member.headers);
    expect(theirs.map((group) => group.id)).toContain(kept.groupId);
    expect(theirs.map((group) => group.id)).not.toContain(doomed.groupId);
  });

  it('refuses a Group that is gone, and an ID that is no UUID', async () => {
    const { people, groupId } = await flat();
    await remove(people, groupId);

    for (const id of [groupId, 'not-a-uuid']) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- one after another
      await expect(remove(people, id)).resolves.toStrictEqual({ outcome: 'refused', role: null });
    }
  });
});
