// Leaving a Group or being removed from it while something else happens to it.
// Whatever the order, the Group keeps a Member and has one Owner.
import { and, asc, eq, isNotNull, isNull } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { confirmLeaving, confirmRemoval } from '../../test/departures.ts';
import { inTurn, untilWaiting } from '../../test/locks.ts';
import { quotasOf, rentFlat } from '../../test/rent-flat.ts';
import { database, type Transaction } from '../database/database.ts';
import {
  expenses,
  groups,
  members,
  periodCategories,
  periodMembers,
  periods,
  users,
} from '../database/schema.ts';
import { createMissingPeriods } from '../periods/create.ts';
import { writeToPeriods } from '../periods/write.ts';
import { changeOwner } from './members.ts';

const today = '2026-04-15';

const done = { outcome: 'done' } as const;
const lastMember = { outcome: 'last-member' } as const;
const notAMember = { outcome: 'not-a-member' } as const;
const noLongerIn = { outcome: 'refused', role: null } as const;

/** The current Members, with a star on whoever is an Owner. */
async function leftIn(groupId: string): Promise<string[]> {
  const rows = await database
    .select({ name: users.name, isOwner: members.isOwner })
    .from(members)
    .innerJoin(users, eq(users.id, members.userId))
    .where(and(eq(members.groupId, groupId), isNull(members.leftAt)))
    .orderBy(asc(users.name));
  return rows.map(({ name, isOwner }) => (isOwner ? `${name} *` : name));
}

/**
 * A Group, and what Olga and Mel can send about it. It has its months already:
 * otherwise `inTurn` finds the first request creating them, a transaction of its
 * own, and the second one can then overtake it.
 */
async function sent(options?: { withOtto: boolean }) {
  const group = await rentFlat(options);
  const { groupId, people, mel } = group;
  await createMissingPeriods([groupId]);
  return {
    ...group,
    olgaLeaves: () => confirmLeaving(people.Owner.headers, { groupId, nextOwnerId: mel }),
    melLeaves: () => confirmLeaving(people.Member.headers, { groupId }),
    olgaRemovesMel: () => confirmRemoval(people.Owner.headers, { groupId, memberId: mel }),
    olgaHandsMelTheGroup: () => changeOwner(people.Owner.headers, { groupId, memberId: mel }),
  };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-04-15T12:00:00Z') });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('the last two Members leaving at once', () => {
  it('lets the Owner go first, and keeps the other as the Owner', async () => {
    const { groupId, olgaLeaves, melLeaves } = await sent();

    await expect(inTurn('members', olgaLeaves, melLeaves)).resolves.toStrictEqual([
      done,
      lastMember,
    ]);

    await expect(leftIn(groupId)).resolves.toStrictEqual(['Mel Member *']);
  });

  it('lets the other go first, and keeps the Owner', async () => {
    const { groupId, olgaLeaves, melLeaves } = await sent();

    await expect(inTurn('members', melLeaves, olgaLeaves)).resolves.toStrictEqual([
      done,
      lastMember,
    ]);

    await expect(leftIn(groupId)).resolves.toStrictEqual(['Olga Owner *']);
  });
});

describe('an Owner leaving while the chosen next Owner leaves', () => {
  it('keeps the Owner when the chosen one is gone first', async () => {
    const { groupId, olgaLeaves, melLeaves } = await sent({ withOtto: true });

    await expect(inTurn('members', melLeaves, olgaLeaves)).resolves.toStrictEqual([
      done,
      notAMember,
    ]);

    await expect(leftIn(groupId)).resolves.toStrictEqual(['Olga Owner *', 'Otto Outsider']);
  });

  it('makes the chosen one, now the Owner, choose in turn', async () => {
    const { groupId, olgaLeaves, melLeaves } = await sent({ withOtto: true });

    await expect(inTurn('members', olgaLeaves, melLeaves)).resolves.toStrictEqual([
      done,
      { outcome: 'needs-next-owner' },
    ]);

    await expect(leftIn(groupId)).resolves.toStrictEqual(['Mel Member *', 'Otto Outsider']);
  });
});

describe('an Owner leaving while the chosen next Owner is removed', () => {
  it('keeps the Owner when the removal goes first', async () => {
    const { groupId, olgaLeaves, olgaRemovesMel } = await sent({ withOtto: true });

    await expect(inTurn('members', olgaRemovesMel, olgaLeaves)).resolves.toStrictEqual([
      done,
      notAMember,
    ]);

    await expect(leftIn(groupId)).resolves.toStrictEqual(['Olga Owner *', 'Otto Outsider']);
  });

  it('refuses the removal once the Owner has left', async () => {
    const { groupId, olgaLeaves, olgaRemovesMel } = await sent({ withOtto: true });

    await expect(inTurn('members', olgaLeaves, olgaRemovesMel)).resolves.toStrictEqual([
      done,
      noLongerIn,
    ]);

    await expect(leftIn(groupId)).resolves.toStrictEqual(['Mel Member *', 'Otto Outsider']);
  });
});

describe('a Member leaving while being made the Owner', () => {
  it('asks them to choose in turn when the handover goes first', async () => {
    const { groupId, olgaHandsMelTheGroup, melLeaves } = await sent();

    await expect(inTurn('members', olgaHandsMelTheGroup, melLeaves)).resolves.toStrictEqual([
      done,
      { outcome: 'needs-next-owner' },
    ]);

    await expect(leftIn(groupId)).resolves.toStrictEqual(['Mel Member *', 'Olga Owner']);
  });

  it('keeps the Owner when they are gone first', async () => {
    const { groupId, olgaHandsMelTheGroup, melLeaves } = await sent();

    await expect(inTurn('members', melLeaves, olgaHandsMelTheGroup)).resolves.toStrictEqual([
      done,
      notAMember,
    ]);

    await expect(leftIn(groupId)).resolves.toStrictEqual(['Olga Owner *']);
  });
});

describe('leaving twice at once', () => {
  it('leaves once', async () => {
    const { groupId, melLeaves } = await sent();

    await expect(inTurn('members', melLeaves, melLeaves)).resolves.toStrictEqual([
      done,
      noLongerIn,
    ]);

    await expect(leftIn(groupId)).resolves.toStrictEqual(['Olga Owner *']);
  });
});

function inMay<Row extends { month: string }>(row: Row): Row {
  return Object.assign(row, { month: '2026-05-01' });
}

/**
 * Holds the Group as another request does, until `release` is called, which
 * first gives it May with everyone who is in April, as that request would.
 */
async function holdingTheGroup(groupId: string) {
  const held = Promise.withResolvers<void>();
  const letGo = Promise.withResolvers<void>();
  const other = database.transaction(async (transaction) => {
    await transaction.select().from(groups).where(eq(groups.id, groupId)).for('no key update');
    held.resolve();
    await letGo.promise;
    const counted = await transaction
      .select()
      .from(periodMembers)
      .where(and(eq(periodMembers.groupId, groupId), eq(periodMembers.month, '2026-04-01')));
    const kept = await transaction
      .select()
      .from(periodCategories)
      .where(and(eq(periodCategories.groupId, groupId), eq(periodCategories.month, '2026-04-01')));
    await transaction.insert(periods).values({ groupId, month: '2026-05-01' });
    await transaction.insert(periodMembers).values(counted.map((row) => inMay(row)));
    await transaction.insert(periodCategories).values(kept.map((row) => inMay(row)));
  });
  await held.promise;
  return {
    release: () => {
      letGo.resolve();
      return other;
    },
  };
}

describe('a departure asked for as the month turns', () => {
  it.each([
    ['leaving', 'melLeaves'],
    ['being removed', 'olgaRemovesMel'],
  ] as const)('counts the Member in no later month after %s', async (_how, depart) => {
    // A minute before May in Madrid.
    vi.setSystemTime(new Date('2026-04-30T21:59:00Z'));
    const group = await sent();
    const { groupId, olga, mel } = group;
    const { release } = await holdingTheGroup(groupId);
    const departing = group[depart]();
    await untilWaiting(1);
    vi.setSystemTime(new Date('2026-04-30T22:01:00Z'));
    await release();

    await expect(departing).resolves.toStrictEqual(done);

    await expect(quotasOf(groupId, mel)).resolves.toStrictEqual([
      ['2026-02-01', 25_000],
      ['2026-03-01', 25_000],
      ['2026-04-01', 25_000],
      ['2026-05-01', undefined],
    ]);
    await expect(quotasOf(groupId, olga)).resolves.toContainEqual(['2026-05-01', 100_000]);
  });
});

/** An Expense that Mel paid today. */
async function melPays(
  transaction: Transaction,
  { groupId, mel, rent }: Awaited<ReturnType<typeof sent>>,
) {
  await transaction.insert(expenses).values({
    groupId,
    categoryId: rent,
    payerId: mel,
    description: 'Late',
    amountCents: 5,
    date: today,
  });
}

describe('leaving during a write to a Period', () => {
  it('waits for the write, and keeps what it recorded', async () => {
    const group = await sent();
    const { groupId, melLeaves } = group;
    const written = Promise.withResolvers<void>();
    const commit = Promise.withResolvers<void>();
    const adding = writeToPeriods(groupId, [today], async (transaction) => {
      await melPays(transaction, group);
      written.resolve();
      await commit.promise;
    });
    await written.promise;

    const leaving = melLeaves();
    await untilWaiting(1);
    commit.resolve();

    await expect(adding).resolves.toMatchObject({ outcome: 'written' });
    await expect(leaving).resolves.toStrictEqual(done);
    await expect(database.$count(expenses, eq(expenses.payerId, group.mel))).resolves.toBe(1);
    await expect(leftIn(groupId)).resolves.toStrictEqual(['Olga Owner *']);
  });

  it('makes the write wait, which then sees a Former Member', async () => {
    const { groupId, mel, melLeaves } = await sent();
    const former = and(eq(members.id, mel), isNotNull(members.leftAt));
    const countFormer = (transaction: Transaction) => transaction.$count(members, former);

    await expect(
      inTurn('members', melLeaves, () => writeToPeriods(groupId, [today], countFormer)),
    ).resolves.toStrictEqual([done, { outcome: 'written', result: 1 }]);
  });
});
