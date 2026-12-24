import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { flat } from '../../test/flat.ts';
import { allAtOnce } from '../../test/locks.ts';
import { myGroups } from './groups.ts';
import { changeOwner, membersPage, renameGroup } from './members.ts';

describe('renaming a Group', () => {
  it('saves the trimmed name, which every Member then sees', async () => {
    const { groupId, people } = await flat();

    await expect(
      renameGroup(people.Owner.headers, { groupId, name: '  Flat 4B ' }),
    ).resolves.toStrictEqual({ outcome: 'done' });

    await expect(membersPage(people.Member.headers, groupId)).resolves.toMatchObject({
      name: 'Flat 4B',
    });
    await expect(myGroups(people.Member.headers)).resolves.toContainEqual(
      expect.objectContaining({ id: groupId, name: 'Flat 4B' }),
    );
  });

  it('refuses a name that is empty once trimmed', async () => {
    const { groupId, people } = await flat();

    await expect(renameGroup(people.Owner.headers, { groupId, name: '   ' })).rejects.toThrow(
      /name/u,
    );
    await expect(membersPage(people.Owner.headers, groupId)).resolves.toMatchObject({
      name: 'Flat',
    });
  });

  it('tells the User what they still are when it refuses them', async () => {
    const { groupId, people } = await flat();
    const rename = (headers: Headers, id = groupId) =>
      renameGroup(headers, { groupId: id, name: 'Mine now' });

    await expect(rename(people.Member.headers)).resolves.toStrictEqual({
      outcome: 'refused',
      role: 'member',
    });
    for (const [headers, id] of [
      [people['Former Member'].headers, groupId],
      [people.outsider.headers, groupId],
      [people.Owner.headers, randomUUID()],
      [people.Owner.headers, 'not-a-uuid'],
    ] as const) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- one after another
      await expect(rename(headers, id)).resolves.toStrictEqual({ outcome: 'refused', role: null });
    }
  });
});

/** The names of the Owners, and of the current Members who aren't. */
async function roles(headers: Headers, groupId: string) {
  const page = await membersPage(headers, groupId);
  const named = (isOwner: boolean) =>
    page?.members.filter((member) => member.isOwner === isOwner).map((member) => member.name);
  return { owners: named(true), others: named(false) };
}

describe('changing the Owner', () => {
  it('hands the Group over at once, and the old Owner is an ordinary Member', async () => {
    const { groupId, people } = await flat();

    await expect(
      changeOwner(people.Owner.headers, { groupId, memberId: people.Member.memberId }),
    ).resolves.toStrictEqual({ outcome: 'done' });

    await expect(roles(people.Member.headers, groupId)).resolves.toStrictEqual({
      owners: ['Mel Member'],
      others: ['Olga Owner'],
    });
    await expect(
      renameGroup(people.Owner.headers, { groupId, name: 'Still mine' }),
    ).resolves.toStrictEqual({ outcome: 'refused', role: 'member' });
    await expect(
      renameGroup(people.Member.headers, { groupId, name: 'Mine' }),
    ).resolves.toStrictEqual({ outcome: 'done' });
  });

  it('refuses anyone who is not a current Member of the Group, and keeps the Owner', async () => {
    const { groupId, people } = await flat();
    const elsewhere = await flat();

    for (const memberId of [
      people['Former Member'].memberId,
      elsewhere.people.Member.memberId,
      randomUUID(),
      'not-a-uuid',
    ]) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- one after another
      await expect(changeOwner(people.Owner.headers, { groupId, memberId })).resolves.toStrictEqual(
        { outcome: 'not-a-member' },
      );
    }

    await expect(roles(people.Owner.headers, groupId)).resolves.toStrictEqual({
      owners: ['Olga Owner'],
      others: ['Mel Member'],
    });
  });

  it('leaves one Owner when the Owner sends it twice at once', async () => {
    const { groupId, people } = await flat();
    const handOver = () =>
      changeOwner(people.Owner.headers, { groupId, memberId: people.Member.memberId });

    const outcomes = await allAtOnce('members', [handOver, handOver]);

    expect(outcomes).toContainEqual({ outcome: 'done' });
    expect(outcomes).toContainEqual({ outcome: 'refused', role: 'member' });
    await expect(roles(people.Owner.headers, groupId)).resolves.toStrictEqual({
      owners: ['Mel Member'],
      others: ['Olga Owner'],
    });
  });
});

describe('the Members page', () => {
  it('lists the current Members in the order they joined, with their names and emails', async () => {
    const { groupId, people } = await flat();

    await expect(membersPage(people.Member.headers, groupId)).resolves.toStrictEqual({
      name: 'Flat',
      role: 'member',
      members: [
        {
          id: people.Owner.memberId,
          name: 'Olga Owner',
          email: people.Owner.email,
          isOwner: true,
          isSelf: false,
        },
        {
          id: people.Member.memberId,
          name: 'Mel Member',
          email: people.Member.email,
          isOwner: false,
          isSelf: true,
        },
      ],
    });
  });
});
