import { describe, expect, it } from 'vitest';
import { amountsOwed } from './amounts-owed.ts';

/** Members from their incomes by ID, to keep the cases short. */
const membersOf = (incomes: Record<string, number>) =>
  Object.entries(incomes).map(([id, income]) => ({ id, income }));
const marked = (id: string, amount: number, appliesTo: 'everyone' | string[] = 'everyone') => ({
  id,
  amount,
  appliesTo,
  showsAmountsOwed: true,
});
type MarkedPeriod = Parameters<typeof amountsOwed>[0];
const periodOf = (parts: Partial<MarkedPeriod>): MarkedPeriod => ({
  members: [],
  categories: [],
  transfers: [],
  expenses: [],
  ...parts,
});
const expense = (payerId: string, amount: number, categoryId = 'rent') => ({
  categoryId,
  payerId,
  amount,
});
const sends = (senderId: string, receiverId: string, amount: number) => ({
  senderId,
  receiverId,
  amount,
});

// The spec's example: a 50/30/20 split, and each bill paid in full by one Member.
const example = periodOf({
  members: membersOf({ a: 500_000, b: 300_000, c: 200_000 }),
  categories: [marked('rent', 150_000), marked('utilities', 20_000), marked('netflix', 2000)],
  expenses: [
    expense('a', 150_000),
    expense('b', 20_000, 'utilities'),
    expense('c', 2000, 'netflix'),
  ],
});

describe('the Amounts Owed of a Period', () => {
  it("are those of the spec's worked example", () => {
    expect(amountsOwed(example)).toEqual([sends('b', 'a', 31_600), sends('c', 'a', 32_400)]);
  });

  it('leave out the categories that are not marked', () => {
    const groceries = { ...marked('groceries', 40_000), showsAmountsOwed: false };
    const period = {
      ...example,
      categories: [...example.categories, groceries],
      expenses: [...example.expenses, expense('b', 39_000, 'groceries')],
      transfers: [{ categoryId: 'groceries', giverId: 'c', receiverId: 'a', amount: 1000 }],
    };
    expect(amountsOwed(period)).toEqual(amountsOwed(example));
  });
});

/** Three Members who split a €1,000 rent 50/30/20, all of it paid by `a` unless said. */
const rentOf = (parts: Partial<MarkedPeriod>) =>
  periodOf({
    members: membersOf({ a: 500_000, b: 300_000, c: 200_000 }),
    categories: [marked('rent', 100_000)],
    ...parts,
  });

describe('a category under budget', () => {
  it('shrinks every part in proportion to what was spent', () => {
    expect(amountsOwed(rentOf({ expenses: [expense('a', 80_000)] }))).toEqual([
      sends('b', 'a', 24_000),
      sends('c', 'a', 16_000),
    ]);
  });

  // Parts of 3333.33 cents each: the leftover cent goes to the lowest ID, `a`.
  it('keeps the parts adding up to what was spent, to the cent', () => {
    const period = periodOf({
      members: membersOf({ a: 100_000, b: 100_000, c: 100_000 }),
      categories: [marked('rent', 30_000)],
      expenses: [expense('a', 10_000)],
    });
    expect(amountsOwed(period)).toEqual([sends('b', 'a', 3333), sends('c', 'a', 3333)]);
  });

  it('owes nothing when nothing has been spent', () => {
    expect(amountsOwed(rentOf({}))).toEqual([]);
  });
});

describe('a category over budget', () => {
  it('leaves the extra with whoever paid it, so nobody owes more than their quota', () => {
    expect(amountsOwed(rentOf({ expenses: [expense('a', 130_000)] }))).toEqual([
      sends('b', 'a', 30_000),
      sends('c', 'a', 20_000),
    ]);
  });

  // €1,200 against €900: the €300 extra falls 5:1 on `a` and `b`, so `a` counts
  // as paying €750 and `b` €150, against parts of €300 each.
  it('shares the extra in proportion to what each paid', () => {
    const period = periodOf({
      members: membersOf({ a: 100_000, b: 100_000, c: 100_000 }),
      categories: [marked('rent', 90_000)],
      expenses: [expense('a', 100_000), expense('b', 20_000)],
    });
    expect(amountsOwed(period)).toEqual([sends('b', 'a', 15_000), sends('c', 'a', 30_000)]);
  });
});

const transfer = (giverId: string, receiverId: string, amount: number) => ({
  categoryId: 'rent',
  giverId,
  receiverId,
  amount,
});

describe('a category with Transfers', () => {
  // `c` handed `a` their €200, so `c` has no part left.
  it('takes the parts from the quotas after Transfers', () => {
    const period = rentOf({
      transfers: [transfer('c', 'a', 20_000)],
      expenses: [expense('a', 100_000)],
    });
    expect(amountsOwed(period)).toEqual([sends('b', 'a', 30_000)]);
  });

  it('gives a part to a receiver outside the category', () => {
    const period = rentOf({
      categories: [marked('rent', 100_000, ['a'])],
      transfers: [transfer('a', 'b', 10_000)],
      expenses: [expense('a', 100_000)],
    });
    expect(amountsOwed(period)).toEqual([sends('b', 'a', 10_000)]);
  });

  // `b` gave €50 and was then removed: a quota of −€50, which `a` sends back.
  it('returns a negative quota to its Member', () => {
    const period = rentOf({
      categories: [marked('rent', 100_000, ['a'])],
      transfers: [transfer('b', 'a', 5000)],
      expenses: [expense('a', 100_000)],
    });
    expect(amountsOwed(period)).toEqual([sends('a', 'b', 5000)]);
  });

  it('shrinks a negative quota under budget too', () => {
    const period = rentOf({
      categories: [marked('rent', 100_000, ['a'])],
      transfers: [transfer('b', 'a', 5000)],
      expenses: [expense('a', 50_000)],
    });
    expect(amountsOwed(period)).toEqual([sends('a', 'b', 2500)]);
  });
});

describe('the Members of the Period', () => {
  // A Former Member is one of the Period's Members until the month after they leave.
  it('all count, including one who left during the month', () => {
    const period = rentOf({
      members: membersOf({ a: 500_000, left: 500_000 }),
      expenses: [expense('left', 100_000)],
    });
    expect(amountsOwed(period)).toEqual([sends('a', 'left', 50_000)]);
  });
});

// Differences by Member, so a test can ask for the payments that settle them: each
// pays an equal quota of one bill, plus or minus their difference.
const differing = (differences: Record<string, number>) => {
  const ids = Object.keys(differences);
  return periodOf({
    members: ids.map((id) => ({ id, income: 100_000 })),
    categories: [marked('rent', 100_000 * ids.length)],
    expenses: Object.entries(differences).map(([id, cents]) => expense(id, 100_000 + cents)),
  });
};

describe('the number of payments', () => {
  // Largest to largest takes 4: c→a 400, d→b 300, e→a 200, e→b 100. Here `b` and
  // `c` settle between themselves, and the other three too.
  it('is the smallest, also where paying the largest first is not', () => {
    const period = differing({ a: 60_000, b: 40_000, c: -40_000, d: -30_000, e: -30_000 });
    expect(amountsOwed(period)).toEqual([
      sends('c', 'b', 40_000),
      sends('d', 'a', 30_000),
      sends('e', 'a', 30_000),
    ]);
  });

  // The same five differences four times, at scales that don't mix: 3 payments each.
  it('is still the smallest for 20 Members who owe or are owed', () => {
    expect(amountsOwed(differing(copies(4)))).toHaveLength(12);
  });

  // The limit counts who owes or is owed, not everyone in the Group.
  it('is still the smallest when more Members are even', () => {
    const even = { x: 0, y: 0, z: 0 };
    expect(amountsOwed(differing({ ...copies(4), ...even }))).toHaveLength(12);
  });

  it('is below their number for 25 Members, and settles every difference', () => {
    const differences = copies(5);
    const payments = amountsOwed(differing(differences));
    expect(payments.length).toBeLessThanOrEqual(24);
    for (const [id, cents] of Object.entries(differences)) {
      const received = payments.filter(({ receiverId }) => receiverId === id);
      const sent = payments.filter(({ senderId }) => senderId === id);
      expect(totalOf(received) - totalOf(sent)).toBe(cents);
    }
  });
});

const totalOf = (payments: readonly { amount: number }[]) =>
  payments.reduce((sum, { amount }) => sum + amount, 0);

/** Five differences that add up to 0, repeated with each copy a tenth of the last. */
function copies(count: number): Record<string, number> {
  const five = [6, 4, -4, -3, -3];
  return Object.fromEntries(
    Array.from({ length: count }, (_, copy) => 10 ** copy).flatMap((scale) =>
      five.map((value, i) => [`${scale}-${i}`, value * scale]),
    ),
  );
}

describe('the same input', () => {
  it('gives the same payments in any order, also where others would be as few', () => {
    // Settled in this order, `b` before `a`, it would give other payments.
    const period = differing({ b: 10_000, a: 30_000, c: -20_000, d: -20_000 });
    const reversed = {
      members: period.members.toReversed(),
      categories: period.categories,
      transfers: period.transfers,
      expenses: period.expenses.toReversed(),
    };
    const payments = [sends('c', 'a', 20_000), sends('d', 'a', 10_000), sends('d', 'b', 10_000)];
    expect(amountsOwed(period)).toEqual(payments);
    expect(amountsOwed(reversed)).toEqual(payments);
  });

  it('gives them by sender, then receiver', () => {
    const period = periodOf({
      members: membersOf({ c: 100_000, b: 100_000, a: 100_000 }),
      categories: [marked('rent', 30_000)],
      expenses: [expense('c', 30_000)],
    });
    expect(amountsOwed(period)).toEqual([sends('a', 'c', 10_000), sends('b', 'c', 10_000)]);
  });

  it('puts the sender before the receiver when their orders differ', () => {
    const period = differing({ a: -10_000, b: 20_000, c: -20_000, z: 10_000 });
    expect(amountsOwed(period)).toEqual([sends('a', 'z', 10_000), sends('c', 'b', 20_000)]);
  });
});

describe('to the cent', () => {
  // Rent splits 34, 33, 33 and water 67, 67, 66: `a` takes a leftover cent twice.
  it('sends exactly what is received, whatever each category rounds', () => {
    const period = periodOf({
      members: membersOf({ a: 100_000, b: 100_000, c: 100_000 }),
      categories: [marked('rent', 100), marked('water', 200)],
      expenses: [expense('a', 100), expense('b', 200, 'water')],
    });
    expect(amountsOwed(period)).toEqual([sends('a', 'b', 1), sends('c', 'b', 99)]);
  });

  const largest = 2_147_483_647;
  const atTheLimit = (expenses: ReturnType<typeof expense>[]) =>
    amountsOwed(
      periodOf({
        members: membersOf({ a: largest, b: largest, c: largest }),
        categories: [marked('rent', largest)],
        expenses,
      }),
    );

  it('holds under budget at the largest amounts and incomes', () => {
    expect(atTheLimit([expense('a', largest - 1)])).toEqual([
      sends('b', 'a', 715_827_882),
      sends('c', 'a', 715_827_882),
    ]);
  });

  it('holds over budget at the largest amounts and incomes', () => {
    expect(atTheLimit([expense('a', largest), expense('b', largest)])).toEqual([
      sends('c', 'a', 357_913_941),
      sends('c', 'b', 357_913_941),
    ]);
  });
});

describe('a Group where nobody has an income', () => {
  it('shares a bill equally among the Members responsible for it', () => {
    const period = periodOf({
      members: membersOf({ a: 0, b: 0, c: 0 }),
      categories: [marked('rent', 90_000), marked('water', 10_000, ['a', 'b'])],
      expenses: [expense('a', 90_000), expense('b', 10_000, 'water')],
    });
    expect(amountsOwed(period)).toEqual([sends('b', 'a', 25_000), sends('c', 'a', 30_000)]);
  });
});

/** The result when `b` paid a second category, on top of a rent that `a` paid. */
const withSecondBill = (category: ReturnType<typeof marked>, parts: Partial<MarkedPeriod> = {}) =>
  amountsOwed(
    periodOf({
      members: membersOf({ a: 100_000, b: 100_000, c: 0 }),
      categories: [marked('rent', 100_000), category],
      expenses: [expense('a', 100_000), expense('b', 40_000, category.id)],
      ...parts,
    }),
  );
/** The result of the rent alone, so a skipped category leaves it. */
const rentAlone = [sends('b', 'a', 50_000)];

describe('a category that is skipped', () => {
  it('has no Members selected, even with an Expense', () => {
    expect(withSecondBill(marked('water', 80_000, []))).toEqual(rentAlone);
  });

  it('has an amount of €0, whatever its Transfers left', () => {
    const transfers = [{ ...transfer('b', 'a', 5000), categoryId: 'water' }];
    expect(withSecondBill(marked('water', 0))).toEqual(rentAlone);
    expect(withSecondBill(marked('water', 0), { transfers })).toEqual(rentAlone);
  });
});

describe('a category whose responsible Members have no income', () => {
  // `c` owes the €400 that `b` paid for water, and `b` owes `a` €500 of the rent.
  it('counts, also while others in the Group have one', () => {
    expect(withSecondBill(marked('water', 80_000, ['c']))).toEqual([
      sends('b', 'a', 10_000),
      sends('c', 'a', 40_000),
    ]);
  });
});
