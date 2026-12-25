import { describe, expect, it } from 'vitest';
import {
  budgetQuotas,
  categoryFigures,
  groupFigures,
  incomePercentages,
  memberFigures,
  periodTotals,
  type Period,
  type PeriodCategory,
} from './period.ts';

/** Members from their incomes by ID, to keep the cases short. */
const membersOf = (incomes: Record<string, number>) =>
  Object.entries(incomes).map(([id, income]) => ({ id, income }));
const mapOf = <Value>(values: Record<string, Value>) => new Map(Object.entries(values));
const categoryOf = (
  amount: number,
  appliesTo: PeriodCategory['appliesTo'] = 'everyone',
  id = 'groceries',
): PeriodCategory => ({ id, amount, appliesTo });
const periodOf = (parts: Partial<Period>): Period => ({
  members: [],
  categories: [],
  transfers: [],
  expenses: [],
  ...parts,
});
const reverseOf = (appliesTo: PeriodCategory['appliesTo']) =>
  appliesTo === 'everyone' ? appliesTo : appliesTo.toReversed();
const transfer = (giverId: string, receiverId: string, amount: number) => ({
  categoryId: 'groceries',
  giverId,
  receiverId,
  amount,
});
const expense = (payerId: string, amount: number, categoryId = 'groceries') => ({
  categoryId,
  payerId,
  amount,
});

describe('Income Percentages', () => {
  // 36.36, 31.82 and 31.82: the first has lost most to rounding.
  it('have one decimal and add up to exactly 100.0', () => {
    expect(
      incomePercentages([
        { id: 'a', income: 200_000 },
        { id: 'b', income: 175_000 },
        { id: 'c', income: 175_000 },
      ]),
    ).toEqual(
      new Map([
        ['a', 36.4],
        ['b', 31.8],
        ['c', 31.8],
      ]),
    );
  });

  it('give equal remainders and incomes to the lower ID', () => {
    expect(incomePercentages(membersOf({ c: 100_000, b: 100_000, a: 100_000 }))).toEqual(
      mapOf({ a: 33.4, b: 33.3, c: 33.3 }),
    );
    // 50.32, 24.84 and 24.84: the two that lost most are not the highest earner.
    expect(incomePercentages(membersOf({ a: 503_200, b: 248_400, c: 248_400 }))).toEqual(
      mapOf({ a: 50.3, b: 24.9, c: 24.8 }),
    );
  });

  it('give one Member all of it', () => {
    expect(incomePercentages(membersOf({ a: 123_400 }))).toEqual(mapOf({ a: 100 }));
  });

  it('are equal when nobody has an income', () => {
    expect(incomePercentages(membersOf({ a: 0, b: 0 }))).toEqual(mapOf({ a: 50, b: 50 }));
    expect(incomePercentages([])).toEqual(new Map());
  });
});

describe('Budget Quotas', () => {
  it('split the amount by income and add up to it exactly', () => {
    expect(budgetQuotas(categoryOf(100_000), membersOf({ a: 200_000, b: 100_000 }))).toEqual(
      mapOf({ a: 66_667, b: 33_333 }),
    );
    expect(
      budgetQuotas(categoryOf(25_050), membersOf({ a: 200_000, b: 175_000, c: 175_000 })),
    ).toEqual(mapOf({ a: 9109, b: 7971, c: 7970 }));
  });

  // 3636.36, 3181.82 and 3181.82 cents.
  it('give leftover cents to whoever lost most, before the higher income', () => {
    expect(
      budgetQuotas(categoryOf(10_000), membersOf({ a: 200_000, b: 175_000, c: 175_000 })),
    ).toEqual(mapOf({ a: 3636, b: 3182, c: 3182 }));
  });

  // Half a cent and one and a half: both lose the same.
  it('give a tie to the higher income, before the lower ID', () => {
    expect(budgetQuotas(categoryOf(2), membersOf({ a: 100, b: 300 }))).toEqual(
      mapOf({ a: 0, b: 2 }),
    );
  });

  it('give a full tie to the lower ID', () => {
    expect(budgetQuotas(categoryOf(100), membersOf({ c: 5, b: 5, a: 5 }))).toEqual(
      mapOf({ a: 34, b: 33, c: 33 }),
    );
  });

  it('split only among the Member Subset', () => {
    expect(
      budgetQuotas(
        categoryOf(80_000, ['a', 'b']),
        membersOf({ a: 300_000, b: 100_000, c: 500_000 }),
      ),
    ).toEqual(mapOf({ a: 60_000, b: 20_000, c: 0 }));
  });

  it('are €0 for a Member with no income', () => {
    expect(budgetQuotas(categoryOf(100_000), membersOf({ a: 200_000, b: 0 }))).toEqual(
      mapOf({ a: 100_000, b: 0 }),
    );
  });

  it('are equal when nobody in the Group has an income', () => {
    const members = membersOf({ c: 0, b: 0, a: 0 });
    expect(budgetQuotas(categoryOf(10_000), members)).toEqual(mapOf({ a: 3334, b: 3333, c: 3333 }));
    expect(budgetQuotas(categoryOf(10_000, ['b', 'c']), members)).toEqual(
      mapOf({ a: 0, b: 5000, c: 5000 }),
    );
    expect(budgetQuotas(categoryOf(10_000, []), members)).toEqual(mapOf({ a: 0, b: 0, c: 0 }));
  });

  it('are equal when only Members outside the category have an income', () => {
    const members = membersOf({ a: 0, b: 0, c: 200_000 });
    expect(budgetQuotas(categoryOf(10_000, ['a', 'b']), members)).toEqual(
      mapOf({ a: 5000, b: 5000, c: 0 }),
    );
  });

  it('are €0 for everyone when nobody is selected', () => {
    expect(budgetQuotas(categoryOf(100_000, []), membersOf({ a: 200_000 }))).toEqual(
      mapOf({ a: 0 }),
    );
  });
});

describe('a Budget Category in one Period', () => {
  const members = membersOf({ a: 100_000, b: 100_000 });
  const groceries = categoryOf(100_000);

  it('moves quota from the giver to the receiver with each Transfer', () => {
    const one = periodOf({ members, transfers: [transfer('a', 'b', 10_000)] });
    expect(categoryFigures(groceries, one).quotas).toEqual(mapOf({ a: 40_000, b: 60_000 }));

    const two = periodOf({
      members,
      transfers: [transfer('a', 'b', 10_000), transfer('b', 'a', 5000)],
    });
    expect(categoryFigures(groceries, two).quotas).toEqual(mapOf({ a: 45_000, b: 55_000 }));
  });

  it('raises the quota of a receiver outside the category', () => {
    const period = periodOf({ members, transfers: [transfer('a', 'b', 10_000)] });
    expect(categoryFigures(categoryOf(100_000, ['a']), period).quotas).toEqual(
      mapOf({ a: 90_000, b: 10_000 }),
    );
  });

  // Bea gave €50 and was then removed from the category: the others owe it to her.
  it('lets a quota become negative after a change of selection', () => {
    const period = periodOf({ members, transfers: [transfer('b', 'a', 5000)] });
    expect(categoryFigures(categoryOf(100_000, ['a']), period).quotas).toEqual(
      mapOf({ a: 105_000, b: -5000 }),
    );
  });

  it('counts an Expense from outside the category, whose payer has no quota', () => {
    const period = periodOf({ members, expenses: [expense('a', 2000), expense('b', 3000)] });
    expect(categoryFigures(categoryOf(100_000, ['a']), period)).toEqual({
      spent: 5000,
      paid: mapOf({ a: 2000, b: 3000 }),
      quotas: mapOf({ a: 100_000, b: 0 }),
    });
  });

  it('ignores the Expenses and Transfers of other categories', () => {
    const period = periodOf({
      members,
      transfers: [{ ...transfer('a', 'b', 10_000), categoryId: 'rent' }],
      expenses: [expense('a', 2000, 'rent')],
    });
    expect(categoryFigures(groceries, period)).toEqual({
      spent: 0,
      paid: mapOf({ a: 0, b: 0 }),
      quotas: mapOf({ a: 50_000, b: 50_000 }),
    });
  });
});

/** Two Members who paid €100 each in one category, one of them on €1,000. */
const figuresWith = (incomeOfA: number) =>
  memberFigures(
    periodOf({
      members: membersOf({ a: incomeOfA, b: 100_000 }),
      categories: [categoryOf(40_000)],
      expenses: [expense('a', 10_000), expense('b', 10_000)],
    }),
  );

describe("each Member's figures for a Period", () => {
  it('add up every category: paid, quota, Settlement and Remaining Balance', () => {
    const period = periodOf({
      members: membersOf({ a: 60_000, b: 40_000, c: 0 }),
      categories: [categoryOf(50_000), categoryOf(20_000, ['a'], 'rent')],
      transfers: [transfer('b', 'a', 2000)],
      expenses: [expense('a', 5000), expense('b', 3000)],
    });
    expect(memberFigures(period)).toEqual(
      mapOf({
        a: {
          incomePercentage: 60,
          paid: 5000,
          quota: 52_000,
          settlement: -47_000,
          remainingBalance: 8000,
        },
        b: {
          incomePercentage: 40,
          paid: 3000,
          quota: 18_000,
          settlement: -15_000,
          remainingBalance: 22_000,
        },
        c: { incomePercentage: 0, paid: 0, quota: 0, settlement: 0, remainingBalance: 0 },
      }),
    );
  });

  it('give a positive Settlement to a Member who paid over their quota', () => {
    const period = periodOf({
      members: membersOf({ a: 100_000, b: 100_000 }),
      categories: [categoryOf(10_000)],
      expenses: [expense('a', 10_000)],
    });
    const figures = memberFigures(period);
    expect(figures.get('a')?.settlement).toBe(5000);
    expect(figures.get('b')?.settlement).toBe(-5000);
  });

  it('leave the whole income when there are no categories', () => {
    const figures = memberFigures(periodOf({ members: membersOf({ a: 1000, b: 500 }) }));
    expect(figures.get('a')?.remainingBalance).toBe(1000);
    expect(figures.get('b')?.remainingBalance).toBe(500);
  });

  it('give a negative Remaining Balance when the quotas exceed the income', () => {
    const period = periodOf({
      members: membersOf({ a: 10_000 }),
      categories: [categoryOf(50_000)],
    });
    expect(memberFigures(period).get('a')?.remainingBalance).toBe(-40_000);
  });

  // A change applies to the whole Current Period, so the figures follow it.
  it('follow an income change, with the same Expenses', () => {
    expect(figuresWith(100_000).get('a')).toMatchObject({
      incomePercentage: 50,
      settlement: -10_000,
    });
    expect(figuresWith(300_000).get('a')).toMatchObject({
      incomePercentage: 75,
      settlement: -20_000,
    });
    expect(figuresWith(300_000).get('b')).toMatchObject({
      incomePercentage: 25,
      settlement: 0,
    });
  });

  it('do not depend on the order of the input', () => {
    const period = periodOf({
      members: membersOf({ a: 100_000, b: 100_000, c: 100_000 }),
      categories: [categoryOf(100), categoryOf(20_000, ['c', 'b'], 'rent')],
      transfers: [transfer('a', 'b', 10), transfer('b', 'c', 20)],
      expenses: [expense('a', 30), expense('c', 40, 'rent')],
    });
    const reversed: Period = {
      members: period.members.toReversed(),
      categories: period.categories
        .toReversed()
        .map(({ id, amount, appliesTo }) => categoryOf(amount, reverseOf(appliesTo), id)),
      transfers: period.transfers.toReversed(),
      expenses: period.expenses.toReversed(),
    };
    expect(memberFigures(reversed)).toEqual(memberFigures(period));
    expect(memberFigures(period).get('a')?.quota).toBe(24);
  });
});

describe('the figures of a whole Group', () => {
  const members = membersOf({ a: 200_000, b: 100_000 });

  it('are its total income, and what is left once every category has its amount', () => {
    const period = periodOf({
      members,
      categories: [categoryOf(90_000), categoryOf(10_000, ['a'], 'gym')],
    });

    expect(groupFigures(period)).toEqual({ income: 300_000, remainingBalance: 200_000 });
  });

  // Its amount stays in the budget, although no Member has a quota of it.
  it('count the amount of a category with "No Members selected"', () => {
    const period = periodOf({ members, categories: [categoryOf(90_000, [])] });

    expect(groupFigures(period).remainingBalance).toBe(210_000);
  });

  it('are not changed by Transfers or Expenses', () => {
    const period = periodOf({
      members,
      categories: [categoryOf(90_000)],
      transfers: [transfer('a', 'b', 5000)],
      expenses: [expense('a', 120_000)],
    });

    expect(groupFigures(period).remainingBalance).toBe(210_000);
  });

  it('can be below nothing', () => {
    const period = periodOf({ members, categories: [categoryOf(350_000)] });

    expect(groupFigures(period).remainingBalance).toBe(-50_000);
  });
});

describe('a Period’s budget and spending', () => {
  it('add up every category’s amount and every Expense', () => {
    const period = periodOf({
      members: membersOf({ a: 100 }),
      categories: [categoryOf(90_000), categoryOf(10_000, [], 'gym')],
      expenses: [expense('a', 1200), expense('a', 300)],
    });

    expect(periodTotals(period)).toStrictEqual({ budget: 100_000, spent: 1500 });
  });
});

// The products of these amounts and incomes are past what a number holds exactly.
describe('at the largest amounts and incomes', () => {
  const largest = 2_147_483_647;

  it('splits to the cent', () => {
    const members = membersOf({ a: largest, b: largest, c: largest });
    expect(budgetQuotas(categoryOf(largest), members)).toEqual(
      mapOf({ a: 715_827_883, b: 715_827_882, c: 715_827_882 }),
    );
    expect(incomePercentages(members)).toEqual(mapOf({ a: 33.4, b: 33.3, c: 33.3 }));
  });

  // `a` loses one 3,221,225,471th of a cent more than `b`, who earns more. With
  // floating point, `b` would seem to lose more and would take the leftover cent.
  it('compares what two Members lost exactly', () => {
    expect(
      budgetQuotas(categoryOf(largest), membersOf({ a: 1_610_612_734, b: 1_610_612_737 })),
    ).toEqual(mapOf({ a: 1_073_741_823, b: 1_073_741_824 }));
  });
});
