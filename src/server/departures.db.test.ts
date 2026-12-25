// Leaving a Group and being removed from it: who gets in afterwards, and who is
// the Owner.
import { sql } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { confirmLeaving, confirmRemoval } from '../../test/departures.ts';
import { flat } from '../../test/flat.ts';
import { contributors, goalWith, rentFlat } from '../../test/rent-flat.ts';
import { database } from '../database/database.ts';
import { myGroups, openGroup } from './groups.ts';
import { membersPage } from './members.ts';

/** The names on the Members page, or nothing if the User may not see it. */
async function namesIn(headers: Headers, groupId: string) {
  const page = await membersPage(headers, groupId);
  return page?.members.map((member) => member.name) ?? null;
}

/** The names of the Owners and of everyone, as the User sees them. */
async function rolesIn(headers: Headers, groupId: string) {
  const page = await membersPage(headers, groupId);
  return {
    owners: page?.members.filter((member) => member.isOwner).map((member) => member.name),
    members: page?.members.map((member) => member.name),
  };
}

async function groupsOf(headers: Headers) {
  return (await myGroups(headers)).map((group) => group.id);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-04-15T12:00:00Z') });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('removing a Member', () => {
  it('takes their access at once, and the Group off their My Groups', async () => {
    const { groupId, people } = await flat();
    await expect(groupsOf(people.Member.headers)).resolves.toContain(groupId);

    await expect(
      confirmRemoval(people.Owner.headers, { groupId, memberId: people.Member.memberId }),
    ).resolves.toStrictEqual({ outcome: 'done' });

    await expect(groupsOf(people.Member.headers)).resolves.not.toContain(groupId);
    await expect(openGroup(people.Member.headers, groupId)).resolves.toBeNull();
    await expect(namesIn(people.Member.headers, groupId)).resolves.toBeNull();
    await expect(namesIn(people.Owner.headers, groupId)).resolves.toStrictEqual(['Olga Owner']);
  });
});

describe('leaving a Group', () => {
  it('takes the Member’s access at once, and their customised Contributions', async () => {
    const { groupId, people, olga, mel } = await rentFlat();
    await goalWith(groupId, [olga, mel]);

    await expect(confirmLeaving(people.Member.headers, { groupId })).resolves.toStrictEqual({
      outcome: 'done',
    });

    await expect(groupsOf(people.Member.headers)).resolves.not.toContain(groupId);
    await expect(namesIn(people.Member.headers, groupId)).resolves.toBeNull();
    await expect(contributors(groupId)).resolves.toStrictEqual([olga]);
  });

  it('hands the Group to the Member the Owner chose', async () => {
    const { groupId, people, olga, otto } = await rentFlat({ withOtto: true });
    await goalWith(groupId, [olga]);

    await expect(
      confirmLeaving(people.Owner.headers, { groupId, nextOwnerId: otto }),
    ).resolves.toStrictEqual({ outcome: 'done' });

    await expect(namesIn(people.Owner.headers, groupId)).resolves.toBeNull();
    await expect(rolesIn(people.Member.headers, groupId)).resolves.toStrictEqual({
      owners: ['Otto Outsider'],
      members: ['Mel Member', 'Otto Outsider'],
    });
    await expect(contributors(groupId)).resolves.toStrictEqual([]);
  });

  it('keeps the Owner until they choose someone who can take over', async () => {
    const { groupId, people, olga } = await rentFlat();
    const elsewhere = await flat();
    const leave = (nextOwnerId?: string) =>
      confirmLeaving(people.Owner.headers, { groupId, nextOwnerId });

    await expect(leave()).resolves.toStrictEqual({ outcome: 'needs-next-owner' });
    for (const nextOwnerId of [olga, elsewhere.people.Member.memberId, 'not-a-uuid']) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- one after another
      await expect(leave(nextOwnerId)).resolves.toStrictEqual({ outcome: 'not-a-member' });
    }

    await expect(rolesIn(people.Owner.headers, groupId)).resolves.toStrictEqual({
      owners: ['Olga Owner'],
      members: ['Olga Owner', 'Mel Member'],
    });
  });

  it('refuses the last Member, who stays the Owner', async () => {
    const { groupId, people, olga, mel } = await rentFlat();
    await confirmRemoval(people.Owner.headers, { groupId, memberId: mel });

    for (const nextOwnerId of [undefined, olga, mel]) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- one after another
      await expect(
        confirmLeaving(people.Owner.headers, { groupId, nextOwnerId }),
      ).resolves.toStrictEqual({ outcome: 'last-member' });
    }

    await expect(rolesIn(people.Owner.headers, groupId)).resolves.toStrictEqual({
      owners: ['Olga Owner'],
      members: ['Olga Owner'],
    });
  });

  it('lets nobody remove themselves, so the Group keeps its Owner', async () => {
    const { groupId, people, olga } = await rentFlat();

    await expect(confirmRemoval(people.Owner.headers, { groupId, memberId: olga })).rejects.toThrow(
      'Leave',
    );

    await expect(rolesIn(people.Owner.headers, groupId)).resolves.toStrictEqual({
      owners: ['Olga Owner'],
      members: ['Olga Owner', 'Mel Member'],
    });
  });
});

describe('a dialog that named a month that has ended', () => {
  const april = '2026-04-01';
  const ended = { outcome: 'ended', month: april } as const;

  /** Seconds after April ended in Madrid. */
  beforeEach(() => {
    vi.setSystemTime(new Date('2026-04-30T22:00:10Z'));
  });

  it('removes nobody, and their Contributions stay', async () => {
    const { groupId, people, olga, mel } = await rentFlat();
    await goalWith(groupId, [olga, mel]);

    await expect(
      confirmRemoval(people.Owner.headers, { groupId, month: april, memberId: mel }),
    ).resolves.toStrictEqual(ended);

    await expect(namesIn(people.Member.headers, groupId)).resolves.toStrictEqual([
      'Olga Owner',
      'Mel Member',
    ]);
    await expect(contributors(groupId)).resolves.toHaveLength(2);
  });

  it('lets a Member stay', async () => {
    const { groupId, people } = await rentFlat();

    await expect(
      confirmLeaving(people.Member.headers, { groupId, month: april }),
    ).resolves.toStrictEqual(ended);

    await expect(namesIn(people.Member.headers, groupId)).resolves.toContain('Mel Member');
  });

  it('lets an Owner stay, and hands the Group to nobody', async () => {
    const { groupId, people, mel } = await rentFlat();

    await expect(
      confirmLeaving(people.Owner.headers, { groupId, month: april, nextOwnerId: mel }),
    ).resolves.toStrictEqual(ended);

    await expect(rolesIn(people.Owner.headers, groupId)).resolves.toStrictEqual({
      owners: ['Olga Owner'],
      members: ['Olga Owner', 'Mel Member'],
    });
  });
});

/** Makes the database refuse a change, as if it failed halfway through a departure. */
async function refuseIn(change: 'a handover' | 'a departure'): Promise<void> {
  await database.execute(sql`
    create or replace function refuse() returns trigger language plpgsql
    as $$ begin raise exception 'refused by the test'; end $$`);
  const triggers = {
    'a handover': sql`create trigger fail before update on members for each row
      when (new.is_owner and not old.is_owner) execute function refuse()`,
    'a departure': sql`create trigger fail before delete on custom_contributions
      for each statement execute function refuse()`,
  };
  await database.execute(triggers[change]);
}

describe('an Owner who leaves', () => {
  afterEach(async () => {
    await database.execute(sql`drop function refuse cascade`);
  });

  it.each(['a handover', 'a departure'] as const)(
    'changes nothing when %s fails',
    async (change) => {
      const { groupId, people, olga, mel } = await rentFlat();
      await goalWith(groupId, [olga]);
      await refuseIn(change);

      await expect(
        confirmLeaving(people.Owner.headers, { groupId, nextOwnerId: mel }),
      ).rejects.toThrow('Failed query');

      await expect(rolesIn(people.Owner.headers, groupId)).resolves.toStrictEqual({
        owners: ['Olga Owner'],
        members: ['Olga Owner', 'Mel Member'],
      });
      await expect(contributors(groupId)).resolves.toStrictEqual([olga]);
    },
  );
});
