// What leaving does to the figures and records, and the balances shown first.
import { and, eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { confirmLeaving, confirmRemoval } from '../../test/departures.ts';
import { contributors, goalWith, quotasOf, rentFlat } from '../../test/rent-flat.ts';
import { currentInstant } from '../calendar/today.ts';
import { database } from '../database/database.ts';
import { expenses, members, periodMembers, periods, transfers, users } from '../database/schema.ts';
import { createMissingPeriods } from '../periods/create.ts';
import { departureBalances } from './members.ts';

const february = '2026-02-01';
const march = '2026-03-01';
const april = '2026-04-01';
const may = '2026-05-01';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-04-15T12:00:00Z') });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('the balances shown before leaving or removing', () => {
  it('are what the Member paid minus their quota, in each Open Period', async () => {
    const { groupId, people, olga, mel, rent } = await rentFlat();
    await createMissingPeriods([groupId]);
    const inRent = { groupId, categoryId: rent };
    await database.insert(expenses).values({
      ...inRent,
      payerId: mel,
      description: 'Rent',
      amountCents: 100_000,
      date: '2026-04-10',
    });
    await database
      .insert(transfers)
      .values({ ...inRent, giverId: olga, receiverId: mel, amountCents: 5000, date: '2026-03-10' });
    await database
      .update(periods)
      .set({ archivedAt: currentInstant() })
      .where(and(eq(periods.groupId, groupId), eq(periods.month, february)));

    const shown = {
      currentMonth: april,
      balances: [
        { month: march, cents: -30_000 },
        { month: april, cents: 75_000 },
      ],
    };
    const chosen = { groupId, memberId: mel };
    await expect(departureBalances(people.Owner.headers, chosen)).resolves.toStrictEqual(shown);
    await expect(departureBalances(people.Member.headers, chosen)).resolves.toStrictEqual(shown);
  });

  it('include the months nobody has opened', async () => {
    const { groupId, people, mel } = await rentFlat();

    await expect(
      departureBalances(people.Member.headers, { groupId, memberId: mel }),
    ).resolves.toMatchObject({
      balances: [february, march, april].map((month) => ({ month, cents: -25_000 })),
    });
  });

  it('leave out the months that don’t count the Member', async () => {
    const { groupId, people, mel } = await rentFlat();
    await database
      .delete(periodMembers)
      .where(and(eq(periodMembers.groupId, groupId), eq(periodMembers.memberId, mel)));

    await expect(
      departureBalances(people.Member.headers, { groupId, memberId: mel }),
    ).resolves.toStrictEqual({ currentMonth: april, balances: [] });
  });

  it('don’t stand in the way of leaving, whatever they are', async () => {
    const { groupId, people } = await rentFlat();

    await expect(confirmLeaving(people.Member.headers, { groupId })).resolves.toStrictEqual({
      outcome: 'done',
    });
  });
});

describe('the quotas after a Member leaves', () => {
  it('stay as they were up to the month they leave, and change from the next', async () => {
    const { groupId, people, olga, mel } = await rentFlat();

    // Nobody has opened the Group since February, so March and April don't exist yet.
    await confirmLeaving(people.Member.headers, { groupId });

    const shared = [february, march, april];
    await expect(quotasOf(groupId, mel)).resolves.toStrictEqual(
      shared.map((month) => [month, 25_000]),
    );
    await expect(quotasOf(groupId, olga)).resolves.toStrictEqual(
      shared.map((month) => [month, 75_000]),
    );

    vi.setSystemTime(new Date('2026-05-01T12:00:00Z'));
    await createMissingPeriods([groupId]);

    await expect(quotasOf(groupId, olga)).resolves.toStrictEqual([
      ...shared.map((month) => [month, 75_000]),
      [may, 100_000],
    ]);
    await expect(quotasOf(groupId, mel)).resolves.toStrictEqual([
      ...shared.map((month) => [month, 25_000]),
      [may, undefined],
    ]);
  });
});

describe('what a Member leaves behind', () => {
  it('deletes their customised Contributions, and nobody else’s', async () => {
    const { groupId, people, olga, mel } = await rentFlat();
    await goalWith(groupId, [olga, mel]);
    await goalWith(groupId, [mel]);

    await confirmRemoval(people.Owner.headers, { groupId, memberId: mel });

    await expect(contributors(groupId)).resolves.toStrictEqual([olga]);
  });

  it('keeps their Expenses and Transfers under their name, as a Former Member', async () => {
    const { groupId, people, olga, mel, rent } = await rentFlat();
    const inRent = { groupId, categoryId: rent, amountCents: 5, date: '2026-02-10' };
    await database.insert(expenses).values({ ...inRent, payerId: mel, description: 'Bulbs' });
    await database.insert(transfers).values({ ...inRent, giverId: mel, receiverId: olga });

    await confirmRemoval(people.Owner.headers, { groupId, memberId: mel });

    const theirs = { name: users.name, leftAt: members.leftAt };
    const paid = await database
      .select(theirs)
      .from(expenses)
      .innerJoin(members, eq(members.id, expenses.payerId))
      .innerJoin(users, eq(users.id, members.userId))
      .where(eq(expenses.groupId, groupId));
    const given = await database
      .select(theirs)
      .from(transfers)
      .innerJoin(members, eq(members.id, transfers.giverId))
      .innerJoin(users, eq(users.id, members.userId))
      .where(eq(transfers.groupId, groupId));
    const former = [{ name: 'Mel Member', leftAt: expect.any(Date) as Date }];
    expect(paid).toStrictEqual(former);
    expect(given).toStrictEqual(former);
  });
});
