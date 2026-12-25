// The one way to write to a Period.
import { and, count, eq, gte } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeGroup, monthsOf, periodOf } from '../../test/groups.ts';
import { blockWrites, untilWaiting } from '../../test/locks.ts';
import { currentInstant } from '../calendar/today.ts';
import { database, type Transaction } from '../database/database.ts';
import {
  categories,
  expenses,
  groups,
  periodMembers,
  periods,
  transfers,
} from '../database/schema.ts';
import { createMissingPeriods } from './create.ts';
import { writeToPeriods } from './write.ts';

const march = '2026-03-01';
const april = '2026-04-01';

/** Ada's Group with Rent, whose first Period is March. Today is in April. */
async function flat() {
  const made = await makeGroup({
    month: march,
    members: [{ name: 'Ada', incomeCents: 100 }],
    categories: [{ name: 'Rent', amountCents: 100 }],
  });
  const expense = {
    groupId: made.groupId,
    categoryId: made.categoryIds.Rent ?? '',
    payerId: made.memberIds.Ada ?? '',
    description: 'Rent',
    amountCents: 5,
  };
  return { groupId: made.groupId, expense };
}

type Flat = Awaited<ReturnType<typeof flat>>;

/** Holds a write's transaction open, after its work, until the test lets it commit. */
function held() {
  const done = Promise.withResolvers<void>();
  const commit = Promise.withResolvers<void>();
  return {
    pause: () => {
      done.resolve();
      return commit.promise;
    },
    /** The write has done its work and holds its locks. */
    done: done.promise,
    commit: commit.resolve,
  };
}

type Held = ReturnType<typeof held>;

function addExpense(to: Flat, date: string, hold?: Held) {
  return writeToPeriods(to.groupId, [date], async (transaction) => {
    await transaction.insert(expenses).values({ ...to.expense, date });
    await hold?.pause();
    return 'added';
  });
}

/** What Archive will do: read the month's records, and close it. */
function archive(of: Flat, month: string, hold?: Held) {
  return writeToPeriods(of.groupId, [month], async (transaction) => {
    const spent = await expensesIn(transaction, of.groupId, month);
    await transaction
      .update(periods)
      .set({ archivedAt: currentInstant() })
      .where(and(eq(periods.groupId, of.groupId), eq(periods.month, month)));
    await hold?.pause();
    return spent;
  });
}

async function expensesIn(from: Transaction, groupId: string, month: string): Promise<number> {
  const [row] = await from
    .select({ rows: count() })
    .from(expenses)
    .where(and(eq(expenses.groupId, groupId), eq(expenses.month, month)));
  return row?.rows ?? 0;
}

function savedExpenses(of: Flat): Promise<number> {
  return database.$count(expenses, eq(expenses.groupId, of.groupId));
}

/** What deleting a Group will do: lock its row, then delete in the documented order. */
function deleteGroup(groupId: string): Promise<void> {
  return database.transaction(async (transaction) => {
    await transaction
      .select({ id: groups.id })
      .from(groups)
      .where(eq(groups.id, groupId))
      .for('update');
    await transaction.delete(expenses).where(eq(expenses.groupId, groupId));
    await transaction.delete(transfers).where(eq(transfers.groupId, groupId));
    await transaction.delete(periods).where(eq(periods.groupId, groupId));
    await transaction.delete(groups).where(eq(groups.id, groupId));
  });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-04-15T12:00:00Z') });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('writing to a Period', () => {
  it('runs the write in an Open Period, past or current', async () => {
    const made = await flat();

    await expect(addExpense(made, '2026-03-31')).resolves.toStrictEqual({
      outcome: 'written',
      result: 'added',
    });
    await expect(addExpense(made, '2026-04-15')).resolves.toStrictEqual({
      outcome: 'written',
      result: 'added',
    });

    await expect(savedExpenses(made)).resolves.toBe(2);
  });

  it('creates the missing months first', async () => {
    const made = await flat();

    await addExpense(made, '2026-04-01');

    await expect(monthsOf(made.groupId)).resolves.toStrictEqual([march, april]);
  });

  it('refuses an archived Period, naming the month', async () => {
    const made = await flat();
    await archive(made, march);

    await expect(addExpense(made, '2026-03-31')).resolves.toStrictEqual({
      outcome: 'archived',
      month: march,
    });
    await expect(archive(made, march)).resolves.toStrictEqual({
      outcome: 'archived',
      month: march,
    });

    await expect(savedExpenses(made)).resolves.toBe(0);
  });

  it.each([
    ['2026-03-05', '2026-04-05'],
    // The order they are given in changes nothing.
    ['2026-04-05', '2026-03-05'],
  ] as const)('refuses a move from %s to %s, with March archived', async (from, to) => {
    const made = await flat();
    await archive(made, march);
    const write = vi.fn(() => Promise.resolve());

    await expect(writeToPeriods(made.groupId, [from, to], write)).resolves.toStrictEqual({
      outcome: 'archived',
      month: march,
    });

    expect(write).not.toHaveBeenCalled();
  });

  it('writes to an Open Period with a later month archived', async () => {
    const made = await flat();
    await createMissingPeriods([made.groupId]);
    await archive(made, april);

    await expect(addExpense(made, '2026-03-31')).resolves.toMatchObject({ outcome: 'written' });
  });

  it('refuses a month from before the Group had any', async () => {
    const made = await flat();

    await expect(addExpense(made, '2026-02-28')).resolves.toStrictEqual({
      outcome: 'missing',
      month: '2026-02-01',
    });

    await expect(monthsOf(made.groupId)).resolves.toStrictEqual([march, april]);
  });

  it('refuses a date after today, and a month after the current one', async () => {
    const made = await flat();

    await expect(addExpense(made, '2026-04-16')).resolves.toStrictEqual({
      outcome: 'future',
      month: april,
    });
    await expect(
      writeToPeriods(made.groupId, ['2026-03-01', '2026-05-01'], () => Promise.resolve()),
    ).resolves.toStrictEqual({ outcome: 'future', month: '2026-05-01' });

    await expect(savedExpenses(made)).resolves.toBe(0);
  });

  it('takes today from Madrid, which can be a day ahead of UTC', async () => {
    const made = await flat();
    vi.setSystemTime(new Date('2026-04-15T22:30:00Z'));

    await expect(addExpense(made, '2026-04-16')).resolves.toMatchObject({ outcome: 'written' });
  });

  it.each(['2026-4-1', '01/04/2026', ''])('throws for "%s", which is no date', async (date) => {
    const made = await flat();

    await expect(addExpense(made, date)).rejects.toThrow('date');
  });
});

describe('writes at the same time', () => {
  it('makes a new Expense wait for an Archive, and then refuses it', async () => {
    const made = await flat();
    const hold = held();

    const archiving = archive(made, march, hold);
    await hold.done;
    const adding = addExpense(made, '2026-03-31');
    await untilWaiting(1);
    hold.commit();

    await expect(archiving).resolves.toStrictEqual({ outcome: 'written', result: 0 });
    await expect(adding).resolves.toStrictEqual({ outcome: 'archived', month: march });
    await expect(savedExpenses(made)).resolves.toBe(0);
  });

  it('makes an Archive wait for a new Expense, and includes it', async () => {
    const made = await flat();
    const hold = held();

    const adding = addExpense(made, '2026-03-31', hold);
    await hold.done;
    const archiving = archive(made, march);
    await untilWaiting(1);
    hold.commit();

    await expect(adding).resolves.toMatchObject({ outcome: 'written' });
    await expect(archiving).resolves.toStrictEqual({ outcome: 'written', result: 1 });
    await expect(savedExpenses(made)).resolves.toBe(1);
  });

  it('locks the oldest month first, whatever order the dates are in', async () => {
    const made = await flat();
    await createMissingPeriods([made.groupId]);
    const lock = (by: Transaction, month: string, config?: { noWait: true }) =>
      by
        .select({ month: periods.month })
        .from(periods)
        .where(and(eq(periods.groupId, made.groupId), eq(periods.month, month)))
        .for('update', config);

    const { writing } = await database.transaction(async (other) => {
      await lock(other, march);
      const waiting = writeToPeriods(made.groupId, ['2026-04-01', '2026-03-31'], () =>
        Promise.resolve(),
      );
      await untilWaiting(1);
      // The write waits for March without having April, so this can't deadlock.
      await expect(lock(other, april, { noWait: true })).resolves.toHaveLength(1);
      // Wrapped, or the transaction would wait for the write before committing.
      return { writing: waiting };
    });

    await expect(writing).resolves.toMatchObject({ outcome: 'written' });
  });

  it('makes an Archive of an older month wait for a write that holds every month', async () => {
    const made = await flat();
    const hold = held();

    const renaming = writeToPeriods(made.groupId, [april], () => hold.pause(), {
      holdsEveryMonth: true,
    });
    await hold.done;
    const archiving = archive(made, march);
    await untilWaiting(1);
    hold.commit();

    await expect(renaming).resolves.toMatchObject({ outcome: 'written' });
    await expect(archiving).resolves.toMatchObject({ outcome: 'written' });
  });

  it('copies a month only after a write to it has finished', async () => {
    const made = await flat();
    // A second before April in Madrid.
    vi.setSystemTime(new Date('2026-03-31T21:59:59Z'));
    const hold = held();

    const changing = writeToPeriods(made.groupId, [march], async (transaction) => {
      await transaction
        .update(periodMembers)
        .set({ incomeCents: 200 })
        .where(eq(periodMembers.groupId, made.groupId));
      await hold.pause();
    });
    await hold.done;
    vi.setSystemTime(new Date('2026-03-31T22:00:00Z'));
    const creating = createMissingPeriods([made.groupId]);
    await untilWaiting(1);
    hold.commit();
    await Promise.all([changing, creating]);

    await expect(periodOf(made.groupId, april)).resolves.toMatchObject({
      members: [{ incomeCents: 200 }],
    });
  });

  it('holds a month that was being created while the write waited for its locks', async () => {
    const made = await flat();
    const release = await blockWrites('period_members');
    // Just after midnight another request starts April, and stops half way.
    vi.setSystemTime(new Date('2026-03-31T22:00:00Z'));
    const creating = createMissingPeriods([made.groupId]);
    await untilWaiting(1);
    // A change from the Current Period on, made just before midnight, so it gives March.
    vi.setSystemTime(new Date('2026-03-31T21:59:59Z'));
    const hold = held();
    const changing = writeToPeriods(made.groupId, ['2026-03-31'], async (transaction) => {
      await transaction
        .update(periodMembers)
        .set({ incomeCents: 200 })
        .where(and(eq(periodMembers.groupId, made.groupId), gte(periodMembers.month, march)));
      await hold.pause();
    });
    await untilWaiting(2);
    await release();
    await hold.done;

    // The change wrote to April too, so another write to April waits for it.
    vi.setSystemTime(new Date('2026-03-31T22:00:00Z'));
    const adding = addExpense(made, april);
    await untilWaiting(1);
    hold.commit();

    await expect(Promise.all([creating, changing, adding])).resolves.toMatchObject([
      april,
      { outcome: 'written' },
      { outcome: 'written' },
    ]);
    await expect(periodOf(made.groupId, april)).resolves.toMatchObject({
      members: [{ incomeCents: 200 }],
    });
  });

  it('lets a delete of the Group wait for a new category, without a deadlock', async () => {
    const made = await flat();
    await createMissingPeriods([made.groupId]);
    const hold = held();

    const adding = writeToPeriods(made.groupId, ['2026-04-15'], async (transaction) => {
      await hold.pause();
      // A new category points at the Group, which takes a lock on the Group's row.
      await transaction.insert(categories).values({ groupId: made.groupId });
    });
    await hold.done;
    const deleting = deleteGroup(made.groupId);
    await untilWaiting(1);
    hold.commit();

    await expect(Promise.all([adding, deleting])).resolves.toMatchObject([
      { outcome: 'written' },
      undefined,
    ]);
    await expect(monthsOf(made.groupId)).resolves.toStrictEqual([]);
  });
});
