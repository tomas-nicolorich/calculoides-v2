// A Transfer can move only as much quota as the giver has in the category and
// month. Rent is €1,000, so Olga has €750 of it and Mel €250.
import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bill, openFlat } from '../../test/expenses.ts';
import { inTurn } from '../../test/locks.ts';
import { aprilQuotas, move } from '../../test/transfers.ts';
import { createExpense } from './expenses.ts';
import { createTransfer } from './transfers.ts';

const done = { outcome: 'done' } as const;

/** Today is 15 April. */
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-04-15T12:00:00Z') });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('the most a Transfer can move', () => {
  it('is the giver’s whole quota, and not a cent more', async () => {
    const group = await openFlat();
    const { headers } = group.people.Member;
    const fromMel = { ...move(group), giverId: group.mel, receiverId: group.olga };

    await expect(
      createTransfer(headers, { ...fromMel, amountCents: 25_001 }),
    ).resolves.toStrictEqual({ outcome: 'over-quota', availableCents: 25_000 });
    await expect(aprilQuotas(group)).resolves.toStrictEqual([75_000, 25_000]);

    await expect(
      createTransfer(headers, { ...fromMel, amountCents: 25_000 }),
    ).resolves.toStrictEqual(done);
    await expect(aprilQuotas(group)).resolves.toStrictEqual([100_000, 0]);
  });

  it('counts what was given and received before', async () => {
    const group = await openFlat();
    const { headers } = group.people.Owner;
    await createTransfer(headers, { ...move(group), amountCents: 70_000 });

    await expect(
      createTransfer(headers, { ...move(group), amountCents: 5001 }),
    ).resolves.toStrictEqual({ outcome: 'over-quota', availableCents: 5000 });

    const back = { giverId: group.mel, receiverId: group.olga, amountCents: 95_000 };
    await expect(createTransfer(headers, { ...move(group), ...back })).resolves.toStrictEqual(done);
  });

  // The first one is held just before it writes its row, and the second starts
  // while its transaction is still open.
  it('can’t be exceeded together with a Transfer that is being recorded', async () => {
    const group = await openFlat();
    const fromMel = {
      ...move(group),
      giverId: group.mel,
      receiverId: group.olga,
      amountCents: 15_000,
    };
    const another = { ...fromMel, transferId: randomUUID() };

    const results = await inTurn(
      'transfers',
      () => createTransfer(group.people.Member.headers, fromMel),
      () => createTransfer(group.people.Owner.headers, another),
    );

    expect(results).toStrictEqual([done, { outcome: 'over-quota', availableCents: 10_000 }]);
    await expect(aprilQuotas(group)).resolves.toStrictEqual([90_000, 10_000]);
  });

  it('is the quota, whatever the giver has spent', async () => {
    const group = await openFlat();
    const { headers } = group.people.Owner;
    await createExpense(headers, { ...bill(group), payerId: group.olga, amountCents: 100_000 });

    await expect(
      createTransfer(headers, { ...move(group), amountCents: 75_000 }),
    ).resolves.toStrictEqual(done);
  });
});
