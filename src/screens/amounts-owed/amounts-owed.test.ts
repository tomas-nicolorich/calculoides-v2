import { describe, expect, it } from 'vitest';
import { resultsOf } from '../../calculations/results.ts';
import type { Budget } from '../month/queries.ts';
import { listedAmountsOwed } from './amounts-owed.ts';

interface Given {
  /** Who is asking. */
  self: string;
  /** "Show who owes whom" on the one category. */
  marked?: boolean;
  /** Cents each Member paid in it. */
  paid: Record<string, number>;
}

/** Ana, Bea and Cem, in the order they joined, with equal parts of a €300 category. */
function month({ self, marked = true, paid }: Given): Budget {
  const members = ['Ana', 'Bea', 'Cem'].map((name) => ({
    id: name.toLowerCase(),
    name,
    income: 100_000,
    isFormer: false,
    isSelf: name === self,
  }));
  const period = {
    members,
    categories: [
      {
        id: 'rent',
        name: 'Rent',
        icon: null,
        amount: 30_000,
        appliesTo: 'everyone' as const,
        showsAmountsOwed: marked,
        isEnding: false,
      },
    ],
    transfers: [],
    expenses: Object.entries(paid).map(([payerId, amount]) => ({
      categoryId: 'rent',
      payerId,
      amount,
    })),
  };
  return { role: 'member', ...period, results: resultsOf(period) };
}

/** Each Amount Owed as "Bea to Ana 10000". */
function read(budget: Budget): string[] | null {
  return (
    listedAmountsOwed(budget)?.map(
      ({ sender, receiver, amount }) => `${sender.name} to ${receiver.name} ${amount}`,
    ) ?? null
  );
}

describe('the Amounts Owed the dashboard lists', () => {
  it('are in the order the Members joined', () => {
    expect(read(month({ self: 'Ana', paid: { ana: 30_000 } }))).toStrictEqual([
      'Bea to Ana 10000',
      'Cem to Ana 10000',
    ]);
  });

  it("put the User's own first", () => {
    expect(read(month({ self: 'Cem', paid: { ana: 30_000 } }))).toStrictEqual([
      'Cem to Ana 10000',
      'Bea to Ana 10000',
    ]);
  });

  it('are none when everything is even', () => {
    const paid = { ana: 10_000, bea: 10_000, cem: 10_000 };

    expect(read(month({ self: 'Ana', paid }))).toStrictEqual([]);
  });

  it('are not listed at all while no category is marked', () => {
    expect(read(month({ self: 'Ana', marked: false, paid: { ana: 30_000 } }))).toBeNull();
  });

  it('give each Member the colour of their place in the month', () => {
    const owed = listedAmountsOwed(month({ self: 'Ana', paid: { cem: 30_000 } }));

    expect(owed).toMatchObject([
      { sender: { colorIndex: 0 }, receiver: { colorIndex: 2 } },
      { sender: { colorIndex: 1 }, receiver: { colorIndex: 2 } },
    ]);
  });
});
