// Who pays whom, from what was saved through the server functions to the figures
// the dashboard shows. The calculation's own cases are in calculations/.
import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flat } from '../../test/flat.ts';
import { makeGroup } from '../../test/groups.ts';
import { amountsOwed } from '../calculations/amounts-owed.ts';
import { createCategory } from './categories.ts';
import { createExpense } from './expenses.ts';
import { changeIncomes } from './incomes.ts';
import { monthBudget } from './months.ts';
import { createTransfer } from './transfers.ts';

const today = '2026-04-15';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${today}T12:00:00Z`) });
});

afterEach(() => {
  vi.useRealTimers();
});

/**
 * The spec's worked example: A, B and C with a 50/30/20 split, where A pays Rent
 * (€1,500), B Utilities (€200) and C Netflix (€20). Groceries isn't marked, and
 * C has paid €90 in it.
 */
async function workedExample() {
  const { people } = await flat();
  const users = { A: people.Owner, B: people.Member, C: people.outsider };
  const { groupId, memberIds } = await makeGroup({
    month: '2026-04-01',
    members: Object.entries(users).map(([name, { userId }]) => ({
      name,
      userId,
      incomeCents: 0,
    })),
  });
  const { A = '', B = '', C = '' } = memberIds;
  await changeIncomes(users.A.headers, {
    groupId,
    month: '2026-04-01',
    incomes: [
      { memberId: A, incomeCents: 500_000 },
      { memberId: B, incomeCents: 300_000 },
      { memberId: C, incomeCents: 200_000 },
    ],
  });

  const addCategory = async (name: string, amountCents: number, showsAmountsOwed: boolean) => {
    const categoryId = randomUUID();
    await createCategory(users.A.headers, {
      groupId,
      month: '2026-04-01',
      categoryId,
      name,
      icon: 'other',
      amountCents,
      showsAmountsOwed,
      selection: 'everyone',
    });
    return categoryId;
  };
  const rent = await addCategory('Rent', 150_000, true);
  const utilities = await addCategory('Utilities', 20_000, true);
  const netflix = await addCategory('Netflix', 2000, true);
  const groceries = await addCategory('Groceries', 40_000, false);

  const pay = (who: 'A' | 'B' | 'C', categoryId: string, amountCents: number) =>
    createExpense(users[who].headers, {
      groupId,
      expenseId: randomUUID(),
      description: 'Bill',
      amountCents,
      date: today,
      categoryId,
      payerId: { A, B, C }[who],
    });
  await pay('A', rent, 150_000);
  await pay('B', utilities, 20_000);
  await pay('C', netflix, 2000);
  await pay('C', groceries, 9000);

  const names = new Map([
    [A, 'A'],
    [B, 'B'],
    [C, 'C'],
  ]);
  /** April's payments as B's dashboard works them out, like "B to A 31600". */
  const payments = async () => {
    const budget = await monthBudget(users.B.headers, { groupId, month: '2026-04-01' });
    if (budget === null) {
      throw new Error('A Member gets the month.');
    }
    return amountsOwed(budget)
      .map(
        ({ senderId, receiverId, amount }) =>
          `${names.get(senderId)} to ${names.get(receiverId)} ${amount}`,
      )
      .toSorted();
  };
  return { groupId, users, A, B, rent, netflix, groceries, pay, payments };
}

describe('the Amounts Owed of a month', () => {
  it("are those of the spec's worked example", async () => {
    const { payments } = await workedExample();

    await expect(payments()).resolves.toStrictEqual(['B to A 31600', 'C to A 32400']);
  });

  it('change with an Expense in a marked category, and in no other', async () => {
    const { netflix, groceries, pay, payments } = await workedExample();

    await pay('B', groceries, 5000);

    await expect(payments()).resolves.toStrictEqual(['B to A 31600', 'C to A 32400']);

    // Over budget: B and C paid the same, so each keeps half of the extra.
    await pay('B', netflix, 2000);

    await expect(payments()).resolves.toStrictEqual(['B to A 30600', 'C to A 33400']);
  });

  it('change with a Transfer in a marked category', async () => {
    const { groupId, users, A, B, rent, payments } = await workedExample();

    // B gives A €100 of Rent.
    await createTransfer(users.B.headers, {
      groupId,
      transferId: randomUUID(),
      categoryId: rent,
      giverId: B,
      receiverId: A,
      amountCents: 10_000,
      date: today,
    });

    await expect(payments()).resolves.toStrictEqual(['B to A 21600', 'C to A 32400']);
  });
});
