// Leaving a Group or being removed from it while something else happens to it.
// Whatever the order, the Group keeps a Member and has one Owner.
import { and, asc, eq, isNotNull, isNull } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { inTurn, untilWaiting } from '../../test/locks.ts';
import { rentFlat } from '../../test/rent-flat.ts';
import { database, type Transaction } from '../database/database.ts';
import { expenses, members, users } from '../database/schema.ts';
import { writeToPeriods } from '../periods/write.ts';
import { changeOwner, leaveGroup, removeMember } from './members.ts';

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

/** A Group, and what Olga and Mel can send about it. */
async function sent(options?: { withOtto: boolean }) {
  const group = await rentFlat(options);
  const { groupId, people, mel } = group;
  return {
    ...group,
    olgaLeaves: () => leaveGroup(people.Owner.headers, { groupId, nextOwnerId: mel }),
    melLeaves: () => leaveGroup(people.Member.headers, { groupId }),
    olgaRemovesMel: () => removeMember(people.Owner.headers, { groupId, memberId: mel }),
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
