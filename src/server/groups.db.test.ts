import { randomUUID } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { signedIn } from '../../test/users.ts';
import { currentMonth, secondsFromNow } from '../calendar/today.ts';
import { database } from '../database/database.ts';
import { groups, members, periodMembers, periods, users } from '../database/schema.ts';
import { currentUser } from './accounts.ts';
import { createGroup, myGroups, openGroup } from './groups.ts';

const loggedOut = new Headers();

let userCount = 0;

/** A new User, logged in. */
function newUser(name: string): Promise<Headers> {
  userCount += 1;
  return signedIn(name, `user-${userCount}@example.com`);
}

async function userIdOf(headers: Headers): Promise<string> {
  const user = await currentUser(headers);
  if (user === null) {
    throw new Error('Not logged in.');
  }
  return user.id;
}

async function created(headers: Headers, name: string): Promise<string> {
  const id = randomUUID();
  await createGroup(headers, { id, name });
  return id;
}

/** What is stored for one Group. Nothing in the app shows its Periods yet. */
async function stored(groupId: string): Promise<{
  groups: (typeof groups.$inferSelect)[];
  members: (typeof members.$inferSelect)[];
  periods: (typeof periods.$inferSelect)[];
  periodMembers: (typeof periodMembers.$inferSelect)[];
}> {
  return {
    groups: await database.select().from(groups).where(eq(groups.id, groupId)),
    members: await database.select().from(members).where(eq(members.groupId, groupId)),
    periods: await database.select().from(periods).where(eq(periods.groupId, groupId)),
    periodMembers: await database
      .select()
      .from(periodMembers)
      .where(eq(periodMembers.groupId, groupId)),
  };
}

/** Gives the Group one more Member, who has left if `leftAt` is given. No screen does this yet. */
async function addMember(
  groupId: string,
  input: { name: string; incomeCents: number; leftAt?: Date },
): Promise<void> {
  const userId = randomUUID();
  await database
    .insert(users)
    .values({ id: userId, name: input.name, email: `${userId}@example.com` });
  // By the test's date, as the app writes it, and after whoever is there already.
  const joinedAt = secondsFromNow(1);
  const [member] = await database
    .insert(members)
    .values({ groupId, userId, joinedAt, leftAt: input.leftAt })
    .returning({ id: members.id });
  const [period] = await database.select().from(periods).where(eq(periods.groupId, groupId));
  if (period === undefined || member === undefined) {
    throw new Error('The Group has no Period, or the Member was not saved.');
  }
  await database.insert(periodMembers).values({
    groupId,
    month: period.month,
    memberId: member.id,
    incomeCents: input.incomeCents,
  });
}

afterEach(() => {
  vi.useRealTimers();
});

describe('creating a Group', () => {
  it('makes the User its Owner and only Member, with an income of 0', async () => {
    const ada = await signedIn('Ada Lovelace', 'ada@example.com');
    const id = randomUUID();

    await expect(createGroup(ada, { id, name: '  Flat 4B ' })).resolves.toBe('created');

    await expect(myGroups(ada)).resolves.toStrictEqual([
      {
        id,
        name: 'Flat 4B',
        role: 'owner',
        members: [{ id: expect.any(String) as string, name: 'Ada Lovelace' }],
        totalIncomeCents: 0,
      },
    ]);
    await expect(stored(id)).resolves.toMatchObject({
      periodMembers: [{ incomeCents: 0 }],
    });
  });

  it("creates the Period for Madrid's month, which can be ahead of UTC's", async () => {
    // Before logging in, so that the login has not expired by then.
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-02-28T23:30:00Z') });
    const ada = await newUser('Ada');

    const id = await created(ada, 'Night owls');

    await expect(stored(id)).resolves.toMatchObject({
      periods: [{ month: '2027-03-01', archivedAt: null }],
      periodMembers: [{ month: '2027-03-01' }],
    });
  });

  it('refuses a name that is empty once trimmed, and an ID that is no UUID', async () => {
    const ada = await newUser('Ada');

    await expect(createGroup(ada, { id: randomUUID(), name: '   ' })).rejects.toThrow(/name/u);
    await expect(createGroup(ada, { id: 'nonsense', name: 'Flat' })).rejects.toThrow(/UUID/u);

    await expect(myGroups(ada)).resolves.toStrictEqual([]);
  });

  it('saves nothing when a step halfway through fails, and works when tried again', async () => {
    const ada = await newUser('Ada');
    const id = randomUUID();
    // The last insert of the creation fails.
    await database.execute(
      sql.raw(`create function refuse() returns trigger language plpgsql as
        $$ begin raise exception 'no incomes today'; end $$`),
    );
    await database.execute(
      sql.raw('create trigger refuse before insert on period_members execute function refuse()'),
    );

    await expect(createGroup(ada, { id, name: 'Half' })).rejects.toThrow(/period_members/u);
    await expect(stored(id)).resolves.toStrictEqual({
      groups: [],
      members: [],
      periods: [],
      periodMembers: [],
    });

    await database.execute(sql.raw('drop trigger refuse on period_members'));
    await expect(createGroup(ada, { id, name: 'Half' })).resolves.toBe('created');
    await expect(myGroups(ada)).resolves.toHaveLength(1);
  });
});

describe('creating again with the same ID', () => {
  it('keeps one Group, under the name sent last', async () => {
    const ada = await newUser('Ada');
    const id = await created(ada, 'Flat');

    await expect(createGroup(ada, { id, name: 'Flat' })).resolves.toBe('created');
    await expect(createGroup(ada, { id, name: 'The flat' })).resolves.toBe('created');

    await expect(myGroups(ada)).resolves.toMatchObject([{ id, name: 'The flat' }]);
    const saved = await stored(id);
    expect(saved.members).toHaveLength(1);
    expect(saved.periods).toHaveLength(1);
    expect(saved.periodMembers).toHaveLength(1);
  });

  it('keeps one Group when both requests arrive at once', async () => {
    const ada = await newUser('Ada');
    const id = randomUUID();

    await expect(
      Promise.all([
        createGroup(ada, { id, name: 'Twice' }),
        createGroup(ada, { id, name: 'Twice' }),
      ]),
    ).resolves.toStrictEqual(['created', 'created']);

    await expect(myGroups(ada)).resolves.toHaveLength(1);
    await expect(stored(id)).resolves.toMatchObject({ members: [{ isOwner: true }] });
  });

  it("refuses another User's ID and shows them nothing of that Group", async () => {
    const ada = await newUser('Ada');
    const eve = await newUser('Eve');
    const id = await created(ada, 'Private');

    await expect(createGroup(eve, { id, name: 'Mine now' })).resolves.toBe('refused');

    await expect(myGroups(eve)).resolves.toStrictEqual([]);
    await expect(openGroup(eve, id)).resolves.toBeNull();
    await expect(myGroups(ada)).resolves.toMatchObject([{ name: 'Private' }]);
    await expect(stored(id)).resolves.toMatchObject({ members: [{ isOwner: true }] });
  });
});

describe('reading a Group', () => {
  it('gives a Member its name and its months', async () => {
    const ada = await newUser('Ada');
    const id = await created(ada, 'Flat');
    const month = currentMonth();

    await expect(openGroup(ada, id)).resolves.toStrictEqual({
      id,
      name: 'Flat',
      role: 'owner',
      currentMonth: month,
      months: [{ month, isArchived: false, hasRecords: false }],
    });
  });

  it('gives an outsider nothing, like a Group that does not exist', async () => {
    const ada = await newUser('Ada');
    const eve = await newUser('Eve');
    const id = await created(ada, 'Flat');

    await expect(openGroup(eve, id)).resolves.toBeNull();
    await expect(openGroup(eve, randomUUID())).resolves.toBeNull();
    await expect(openGroup(eve, 'not-a-uuid')).resolves.toBeNull();
    await expect(myGroups(eve)).resolves.toStrictEqual([]);
  });

  it('is refused to someone who is not logged in', async () => {
    const ada = await newUser('Ada');
    const id = await created(ada, 'Flat');

    await expect(openGroup(loggedOut, id)).rejects.toThrow('Not logged in.');
    await expect(myGroups(loggedOut)).rejects.toThrow('Not logged in.');
    await expect(createGroup(loggedOut, { id: randomUUID(), name: 'X' })).rejects.toThrow(
      'Not logged in.',
    );
  });

  it('ignores Former Members in the member count and the total income', async () => {
    // Only the current month's incomes count, so it must not change halfway through.
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-03-15T12:00:00Z') });
    const ada = await newUser('Ada');
    const id = await created(ada, 'Flat');
    await addMember(id, { name: 'Sam', incomeCents: 210_050 });
    await addMember(id, { name: 'Gone', incomeCents: 999_900, leftAt: new Date() });

    const [summary] = await myGroups(ada);

    expect(summary?.members.map((member) => member.name)).toStrictEqual(['Ada', 'Sam']);
    expect(summary?.totalIncomeCents).toBe(210_050);
  });

  it('shows a Member who is not the Owner their role', async () => {
    const ada = await newUser('Ada');
    const sam = await newUser('Sam');
    const id = await created(ada, 'Flat');
    await database.insert(members).values({ groupId: id, userId: await userIdOf(sam) });

    await expect(myGroups(sam)).resolves.toMatchObject([{ role: 'member' }]);
  });

  it('gives a Former Member nothing', async () => {
    const ada = await newUser('Ada');
    const id = await created(ada, 'Flat');
    await database.update(members).set({ isOwner: false, leftAt: new Date() });

    await expect(openGroup(ada, id)).resolves.toBeNull();
    await expect(myGroups(ada)).resolves.toStrictEqual([]);
  });
});
