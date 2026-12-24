// The first request in a new month copies the month before.
import { and, eq } from 'drizzle-orm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeGroup, monthsOf, periodOf } from '../../test/groups.ts';
import { allAtOnce } from '../../test/locks.ts';
import { signedIn } from '../../test/users.ts';
import { database } from '../database/database.ts';
import { periodMembers } from '../database/schema.ts';
import { currentUser } from './accounts.ts';
import { myGroups, openGroup } from './groups.ts';

let userCount = 0;

/**
 * Sets today's date, then logs in a new User called Ada, so that the login has
 * not expired by then.
 */
async function ada(now: string): Promise<{ headers: Headers; userId: string }> {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(now) });
  userCount += 1;
  const headers = await signedIn('Ada', `ada-${userCount}@example.com`);
  const user = await currentUser(headers);
  if (user === null) {
    throw new Error('Not logged in.');
  }
  return { headers, userId: user.id };
}

/** A flat of Ada, Ben and Cleo, who left in March, with categories of every kind. */
function flat(userId: string, month: string) {
  return makeGroup({
    month,
    members: [
      { name: 'Ada', incomeCents: 210_000, userId },
      { name: 'Ben', incomeCents: 180_000 },
      { name: 'Cleo', incomeCents: 150_000, leftAt: new Date('2026-03-10T12:00:00Z') },
    ],
    categories: [
      { name: 'Food', amountCents: 40_000, selected: ['Ben', 'Cleo'] },
      { name: 'Garden', amountCents: 5000, selected: [] },
      { name: 'Gym', amountCents: 3000, isEnding: true, selected: ['Ada'] },
      { name: 'Rent', amountCents: 150_000, icon: 'home', showsAmountsOwed: true },
    ],
  });
}

/** What a month after `flat`'s holds: no Cleo and no Gym. */
function copied(categoryIds: Record<string, string>) {
  const category = { icon: null, showsAmountsOwed: false, isEnding: false };
  return {
    members: [
      { name: 'Ada', incomeCents: 210_000 },
      { name: 'Ben', incomeCents: 180_000 },
    ],
    categories: [
      {
        ...category,
        categoryId: categoryIds.Food,
        name: 'Food',
        amountCents: 40_000,
        appliesToEveryone: false,
        selected: ['Ben'],
      },
      {
        ...category,
        categoryId: categoryIds.Garden,
        name: 'Garden',
        amountCents: 5000,
        appliesToEveryone: false,
        selected: [],
      },
      {
        ...category,
        categoryId: categoryIds.Rent,
        name: 'Rent',
        amountCents: 150_000,
        appliesToEveryone: true,
        selected: [],
        icon: 'home',
        showsAmountsOwed: true,
      },
    ],
  };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('the first request in a new month', () => {
  it('copies the month before, without Former Members and Ending Categories', async () => {
    const { headers, userId } = await ada('2026-04-02T12:00:00Z');
    const { groupId, categoryIds } = await flat(userId, '2026-03-01');
    const march = await periodOf(groupId, '2026-03-01');

    await expect(myGroups(headers)).resolves.toMatchObject([{ totalIncomeCents: 390_000 }]);

    await expect(periodOf(groupId, '2026-04-01')).resolves.toStrictEqual(copied(categoryIds));
    await expect(periodOf(groupId, '2026-03-01')).resolves.toStrictEqual(march);
  });

  it('is also the one that opens the Group', async () => {
    const { headers, userId } = await ada('2026-04-02T12:00:00Z');
    const { groupId, categoryIds } = await flat(userId, '2026-03-01');

    await expect(openGroup(headers, groupId)).resolves.toMatchObject({ id: groupId });

    await expect(periodOf(groupId, '2026-04-01')).resolves.toStrictEqual(copied(categoryIds));
  });

  it("creates nothing when an outsider asks for someone else's Group", async () => {
    const { headers } = await ada('2026-04-02T12:00:00Z');
    const { groupId } = await makeGroup({
      month: '2026-03-01',
      members: [{ name: 'Zoe', incomeCents: 1 }],
    });

    await expect(openGroup(headers, groupId)).resolves.toBeNull();
    await expect(myGroups(headers)).resolves.toStrictEqual([]);

    await expect(monthsOf(groupId)).resolves.toStrictEqual(['2026-03-01']);
  });

  it('fills in every month nobody opened the Group in', async () => {
    const { headers, userId } = await ada('2026-03-20T12:00:00Z');
    const { groupId, categoryIds } = await flat(userId, '2025-11-01');

    await myGroups(headers);

    const filled = ['2025-12-01', '2026-01-01', '2026-02-01', '2026-03-01'];
    await expect(monthsOf(groupId)).resolves.toStrictEqual(['2025-11-01', ...filled]);
    await expect(
      Promise.all(filled.map((month) => periodOf(groupId, month))),
    ).resolves.toStrictEqual(filled.map(() => copied(categoryIds)));
  });

  it('copies the latest month, not an earlier one', async () => {
    const { headers, userId } = await ada('2026-01-05T12:00:00Z');
    const { groupId } = await makeGroup({
      month: '2025-11-01',
      members: [{ name: 'Ada', incomeCents: 100, userId }],
    });
    await myGroups(headers);
    await database
      .update(periodMembers)
      .set({ incomeCents: 200 })
      .where(and(eq(periodMembers.groupId, groupId), eq(periodMembers.month, '2026-01-01')));
    vi.setSystemTime(new Date('2026-02-01T12:00:00Z'));

    await expect(myGroups(headers)).resolves.toMatchObject([{ totalIncomeCents: 200 }]);

    await expect(periodOf(groupId, '2025-12-01')).resolves.toMatchObject({
      members: [{ incomeCents: 100 }],
    });
  });

  it('creates the month once when two first requests arrive at the same time', async () => {
    const { headers, userId } = await ada('2026-04-02T12:00:00Z');
    const { groupId, categoryIds } = await flat(userId, '2026-02-01');

    await allAtOnce<unknown>('periods', [
      () => myGroups(headers),
      () => openGroup(headers, groupId),
    ]);

    await expect(monthsOf(groupId)).resolves.toStrictEqual([
      '2026-02-01',
      '2026-03-01',
      '2026-04-01',
    ]);
    await expect(periodOf(groupId, '2026-04-01')).resolves.toStrictEqual(copied(categoryIds));
  });

  it.each([
    // The month after the clocks go forward starts two hours before UTC's.
    ['2026-03-31T21:59:59Z', '2026-03-31T22:00:00Z', '2026-03-01', '2026-04-01'],
    // The month after they go back starts one hour before it.
    ['2026-10-31T22:59:59Z', '2026-10-31T23:00:00Z', '2026-10-01', '2026-11-01'],
  ])("starts at Madrid's midnight: %s is still the old month", async (before, at, old, next) => {
    const { headers, userId } = await ada(before);
    const { groupId } = await makeGroup({
      month: old,
      members: [{ name: 'Ada', incomeCents: 100, userId }],
    });

    await myGroups(headers);
    await expect(monthsOf(groupId)).resolves.toStrictEqual([old]);

    vi.setSystemTime(new Date(at));
    await myGroups(headers);
    await expect(monthsOf(groupId)).resolves.toStrictEqual([old, next]);
  });
});
