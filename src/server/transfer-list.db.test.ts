// The Transfers page's list, and what it offers of each Transfer.
import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { archive } from '../../test/categories.ts';
import { confirmRemoval } from '../../test/departures.ts';
import { openFlat } from '../../test/expenses.ts';
import { move, transfersPage } from '../../test/transfers.ts';
import { createCategory } from './categories.ts';
import { createTransfer } from './transfers.ts';

/** Today is 15 April. */
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-04-15T12:00:00Z') });
});

afterEach(() => {
  vi.useRealTimers();
});

type Flat = Awaited<ReturnType<typeof openFlat>>;

/** The Owner records it, from Olga to Mel unless it says otherwise. */
async function recorded(group: Flat, changed: Partial<ReturnType<typeof move>> = {}) {
  const input = { ...move(group), amountCents: 100, ...changed };
  await createTransfer(group.people.Owner.headers, input);
  return input;
}

/** A second category in every month, for everyone. */
async function food(group: Flat): Promise<string> {
  const categoryId = randomUUID();
  await createCategory(group.people.Owner.headers, {
    groupId: group.groupId,
    month: '2026-04-01',
    categoryId,
    name: 'Food',
    icon: 'groceries',
    amountCents: 30_000,
    showsAmountsOwed: false,
    selection: 'everyone',
  });
  return categoryId;
}

/** The dates and amounts of what the page lists. */
async function listed(group: Flat, query: Parameters<typeof transfersPage>[1] = {}) {
  const { transfers } = await transfersPage(group, query);
  return transfers.map(({ date, amountCents }) => [date, amountCents]);
}

describe('the Transfers of a month', () => {
  it('are the newest first, with their category and Members', async () => {
    const group = await openFlat();
    await recorded(group, { date: '2026-04-02', amountCents: 1 });
    await recorded(group, { date: '2026-04-10', amountCents: 2 });
    const last = await recorded(group, { date: '2026-04-10', amountCents: 3 });
    await recorded(group, { date: '2026-03-31' });

    await expect(listed(group)).resolves.toStrictEqual([
      ['2026-04-10', 3],
      ['2026-04-10', 2],
      ['2026-04-02', 1],
    ]);
    const page = await transfersPage(group);
    expect(page.transfers[0]).toStrictEqual({
      id: last.transferId,
      amountCents: 3,
      date: '2026-04-10',
      category: { id: group.rent, name: 'Rent', icon: null },
      giver: { id: group.olga, name: 'Olga Owner', colorIndex: 0, isFormer: false, isSelf: true },
      receiver: {
        id: group.mel,
        name: 'Mel Member',
        colorIndex: 1,
        isFormer: false,
        isSelf: false,
      },
      canDelete: true,
    });
  });

  it('can be filtered by a Member on either side, and by category', async () => {
    const group = await openFlat({ withOtto: true });
    const categoryId = await food(group);
    await recorded(group, { amountCents: 1 });
    await recorded(group, { amountCents: 2, giverId: group.mel, receiverId: group.otto });
    await recorded(group, { amountCents: 3, categoryId, receiverId: group.otto });

    await expect(listed(group, { memberId: group.mel })).resolves.toStrictEqual([
      ['2026-04-10', 2],
      ['2026-04-10', 1],
    ]);
    await expect(listed(group, { categoryId })).resolves.toStrictEqual([['2026-04-10', 3]]);
    await expect(listed(group, { categoryId, memberId: group.mel })).resolves.toStrictEqual([]);
  });

  it('come 25 to a page, counted across pages', async () => {
    const group = await openFlat();
    for (let amountCents = 1; amountCents <= 26; amountCents += 1) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- in the order they are listed
      await recorded(group, { amountCents });
    }

    const first = await transfersPage(group);
    expect(first).toMatchObject({ page: 1, pageSize: 25, count: 26 });
    expect(first.transfers).toHaveLength(25);
    await expect(listed(group, { page: 2 })).resolves.toStrictEqual([['2026-04-10', 1]]);
    await expect(transfersPage(group, { page: 9 })).resolves.toMatchObject({ page: 2 });
  });

  it('can be deleted by either Member in one, and by the Owner', async () => {
    const group = await openFlat({ withOtto: true });
    await recorded(group, { amountCents: 1 });
    await recorded(group, { amountCents: 2, giverId: group.mel, receiverId: group.otto });
    await recorded(group, { amountCents: 3, receiverId: group.otto });
    const deletable = async (asking: 'Owner' | 'Member') => {
      const { transfers } = await transfersPage(group, {}, asking);
      return transfers.map((transfer) => transfer.canDelete);
    };

    await expect(deletable('Owner')).resolves.toStrictEqual([true, true, true]);
    await expect(deletable('Member')).resolves.toStrictEqual([false, true, true]);

    await archive(group.groupId, '2026-04-01');
    await expect(deletable('Owner')).resolves.toStrictEqual([false, false, false]);
  });

  it('marks a Former Member', async () => {
    const group = await openFlat({ withOtto: true });
    await recorded(group, { receiverId: group.otto });
    await confirmRemoval(group.people.Owner.headers, {
      groupId: group.groupId,
      memberId: group.otto,
    });

    const { transfers } = await transfersPage(group);

    expect(transfers[0]?.receiver).toMatchObject({ name: 'Otto Outsider', isFormer: true });
  });
});
