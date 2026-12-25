// Recording and deleting Transfers. How much one can move is in
// transfer-limit.db.test.ts, who may do it in permissions-transfer.db.test.ts,
// and the list they show in in transfer-list.db.test.ts.
import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { archive, flatWithSubset } from '../../test/categories.ts';
import { confirmRemoval } from '../../test/departures.ts';
import { openFlat } from '../../test/expenses.ts';
import { periodOf } from '../../test/groups.ts';
import { quotasOf } from '../../test/rent-flat.ts';
import { aprilQuotas, move } from '../../test/transfers.ts';
import { createTransfer, deleteTransfer } from './transfers.ts';

const done = { outcome: 'done' } as const;

/** Today is 15 April. */
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-04-15T12:00:00Z') });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('a new Transfer', () => {
  it('moves quota from the giver to the receiver in the month of its date', async () => {
    const group = await openFlat();

    await expect(
      createTransfer(group.people.Owner.headers, { ...move(group), date: '2026-03-31' }),
    ).resolves.toStrictEqual(done);

    await expect(quotasOf(group.groupId, group.olga)).resolves.toStrictEqual([
      ['2026-02-01', 75_000],
      ['2026-03-01', 65_000],
      ['2026-04-01', 75_000],
    ]);
    await expect(quotasOf(group.groupId, group.mel)).resolves.toStrictEqual([
      ['2026-02-01', 25_000],
      ['2026-03-01', 35_000],
      ['2026-04-01', 25_000],
    ]);
  });

  // Food is €300 for Olga and Mel, and not for Otto.
  it('can go to a Member outside the category, and leaves who it applies to', async () => {
    const group = await flatWithSubset();
    const { headers } = group.people.Owner;
    const before = await periodOf(group.groupId, '2026-04-01');
    const toOtto = { ...move(group), categoryId: group.food, receiverId: group.otto };

    await expect(createTransfer(headers, toOtto)).resolves.toStrictEqual(done);

    await expect(periodOf(group.groupId, '2026-04-01')).resolves.toStrictEqual(before);
    // What he got is all he can give there.
    const back = { ...toOtto, transferId: randomUUID(), giverId: group.otto };
    await expect(
      createTransfer(headers, { ...back, receiverId: group.olga, amountCents: 10_001 }),
    ).resolves.toStrictEqual({ outcome: 'over-quota', availableCents: 10_000 });
  });

  it('needs both Members to count in the month of its date', async () => {
    const group = await openFlat();
    const { headers } = group.people.Owner;

    await expect(
      createTransfer(headers, { ...move(group), receiverId: randomUUID() }),
    ).resolves.toStrictEqual({ outcome: 'not-counted' });
    await expect(
      createTransfer(headers, { ...move(group), giverId: randomUUID() }),
    ).resolves.toStrictEqual({ outcome: 'not-counted' });
  });

  it('needs the month of its date to have the category', async () => {
    const group = await openFlat();

    await expect(
      createTransfer(group.people.Owner.headers, { ...move(group), categoryId: randomUUID() }),
    ).resolves.toStrictEqual({ outcome: 'no-category' });
  });

  it('is refused with a date after today in Madrid, or in an archived month', async () => {
    const group = await openFlat();
    const { headers } = group.people.Owner;
    await archive(group.groupId, '2026-03-01');

    await expect(
      createTransfer(headers, { ...move(group), date: '2026-04-16' }),
    ).resolves.toStrictEqual({ outcome: 'future', month: '2026-04-01' });
    await expect(
      createTransfer(headers, { ...move(group), date: '2026-03-10' }),
    ).resolves.toStrictEqual({ outcome: 'archived', month: '2026-03-01' });
    await expect(quotasOf(group.groupId, group.olga)).resolves.toStrictEqual([
      ['2026-02-01', 75_000],
      ['2026-04-01', 75_000],
    ]);
  });

  it.each([
    { side: 'giverId', otherSide: 'receiverId' },
    { side: 'receiverId', otherSide: 'giverId' },
  ])('names a Former Member as $side for the Owner only', async ({ side, otherSide }) => {
    const group = await openFlat({ withOtto: true });
    const { Owner, Member } = group.people;
    // April still counts Otto, who gets quota that he could give.
    await createTransfer(Owner.headers, { ...move(group), receiverId: group.otto });
    await confirmRemoval(Owner.headers, { groupId: group.groupId, memberId: group.otto });
    const input = {
      ...move(group),
      amountCents: 100,
      [side]: group.otto,
      [otherSide]: group.mel,
    };

    await expect(createTransfer(Member.headers, input)).resolves.toStrictEqual({
      outcome: 'former-member',
    });
    await expect(createTransfer(Owner.headers, input)).resolves.toStrictEqual(done);
  });

  // The first try was saved, and its answer got lost.
  it('isn’t recorded twice when sent again, even once the quota is used up', async () => {
    const group = await openFlat();
    const { headers } = group.people.Owner;
    const input = { ...move(group), amountCents: 75_000 };
    await createTransfer(headers, input);

    await expect(createTransfer(headers, input)).resolves.toStrictEqual(done);

    await expect(aprilQuotas(group)).resolves.toStrictEqual([0, 100_000]);
  });

  it('can’t be changed by sending it again with something else', async () => {
    const group = await openFlat();
    const { headers } = group.people.Owner;
    const input = move(group);
    await createTransfer(headers, input);

    await expect(
      createTransfer(headers, { ...input, amountCents: 20_000, date: '2026-03-10' }),
    ).resolves.toStrictEqual({ outcome: 'recorded', amountCents: 10_000, date: '2026-04-10' });

    await expect(aprilQuotas(group)).resolves.toStrictEqual([65_000, 35_000]);
  });
});

describe('deleting a Transfer', () => {
  it('gives the quota back', async () => {
    const group = await openFlat();
    const { headers } = group.people.Owner;
    const input = move(group);
    await createTransfer(headers, input);

    await expect(deleteTransfer(headers, input)).resolves.toStrictEqual(done);

    await expect(aprilQuotas(group)).resolves.toStrictEqual([75_000, 25_000]);
  });

  it('counts as done when it is gone already', async () => {
    const group = await openFlat();

    await expect(deleteTransfer(group.people.Member.headers, move(group))).resolves.toStrictEqual(
      done,
    );
  });

  it('is refused in an archived month', async () => {
    const group = await openFlat();
    const { headers } = group.people.Owner;
    const input = { ...move(group), date: '2026-03-10' };
    await createTransfer(headers, input);
    await archive(group.groupId, '2026-03-01');

    await expect(deleteTransfer(headers, input)).resolves.toStrictEqual({
      outcome: 'archived',
      month: '2026-03-01',
    });
  });
});
