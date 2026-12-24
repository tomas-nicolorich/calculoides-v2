// The permissions table of the spec, row by row: each action is tried on the
// server as each of the four, in a Group of its own. A ticket that builds an
// action adds its row to `rows`.
import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { everyone, flat, type Who } from '../../test/flat.ts';
import { database } from '../database/database.ts';
import { groups, members } from '../database/schema.ts';
import { deleteGroup } from './groups.ts';
import { changeOwner, membersPage, renameGroup } from './members.ts';

type Flat = Awaited<ReturnType<typeof flat>>;

interface Row {
  action: string;
  allowed: Who[];
  /** Tries it, and says whether the server did it. */
  attempt: (group: Flat, who: Who) => Promise<boolean>;
}

const rows: Row[] = [
  {
    action: 'see the Members page',
    allowed: ['Owner', 'Member'],
    attempt: async ({ groupId, people }, who) =>
      (await membersPage(people[who].headers, groupId)) !== null,
  },
  {
    action: 'rename the Group',
    allowed: ['Owner'],
    attempt: async ({ groupId, people }, who) => {
      const { outcome } = await renameGroup(people[who].headers, { groupId, name: 'New name' });
      return outcome === 'done';
    },
  },
  {
    action: 'change the Owner',
    allowed: ['Owner'],
    attempt: async ({ groupId, people }, who) => {
      const { memberId } = people.Member;
      const { outcome } = await changeOwner(people[who].headers, { groupId, memberId });
      return outcome === 'done';
    },
  },
  {
    action: 'delete the Group',
    allowed: ['Owner'],
    attempt: async ({ groupId, people }, who) =>
      (await deleteGroup(people[who].headers, { groupId })).outcome === 'done',
  },
];

/** What the actions of the table can change. */
async function stored(groupId: string) {
  return {
    name: (await database.select().from(groups).where(eq(groups.id, groupId)))[0]?.name,
    members: await database
      .select()
      .from(members)
      .where(eq(members.groupId, groupId))
      .orderBy(members.id),
  };
}

const table = rows.map((row) =>
  Object.assign(row, { refused: everyone.filter((who) => !row.allowed.includes(who)) }),
);

describe.each(table)('to $action', ({ allowed, refused, attempt }) => {
  it.each(allowed)('is allowed as %s', async (who) => {
    await expect(attempt(await flat(), who)).resolves.toBe(true);
  });

  it.each(refused)('is refused as %s, and changes nothing', async (who) => {
    const group = await flat();
    const before = await stored(group.groupId);

    await expect(attempt(group, who)).resolves.toBe(false);

    await expect(stored(group.groupId)).resolves.toStrictEqual(before);
  });

  it('is refused to someone who is not logged in', async () => {
    const group = await flat();
    const loggedOut = { ...group.people.Owner, headers: new Headers() };
    const before = await stored(group.groupId);

    await expect(
      attempt({ ...group, people: { ...group.people, Owner: loggedOut } }, 'Owner'),
    ).rejects.toThrow('Not logged in.');

    await expect(stored(group.groupId)).resolves.toStrictEqual(before);
  });
});
