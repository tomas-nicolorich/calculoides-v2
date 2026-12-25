import { describe, expect, it } from 'vitest';
import { byAmount, categoryLines as linesOf, spendState } from './category.ts';
import type { Period, PeriodCategory } from './period.ts';
import { resultsOf } from './results.ts';

/** Ana earns €3,000, Bea €1,000 and Carl nothing. */
const members = [
  { id: 'ana', income: 300_000 },
  { id: 'bea', income: 100_000 },
  { id: 'carl', income: 0 },
];

function month(extra: Partial<Period>): Period {
  return { members, categories: [], transfers: [], expenses: [], ...extra };
}

describe('the categories on the dashboard', () => {
  it('are listed by amount, largest first, then by name and ID', () => {
    const categories = [
      { id: '3', name: 'Water', amount: 100 },
      { id: '2', name: 'Food', amount: 100 },
      { id: '4', name: 'Rent', amount: 900 },
      { id: '1', name: 'Food', amount: 100 },
    ];

    expect(categories.toSorted(byAmount).map((category) => category.id)).toStrictEqual([
      '4',
      '1',
      '2',
      '3',
    ]);
  });
});

describe('how spending compares with what there is to spend', () => {
  it.each([
    [0, 10_000, 'under'],
    [7999, 10_000, 'under'],
    [8000, 10_000, 'near'],
    [10_000, 10_000, 'near'],
    [10_001, 10_000, 'over'],
    [0, 0, 'under'],
    [1, 0, 'over'],
    // Transfers can leave a quota below nothing.
    [0, -100, 'over'],
  ] as const)('%i of %i is %s', (spent, budget, state) => {
    expect(spendState(spent, budget)).toBe(state);
  });
});

/** A category's lines, from the results of the month it is in. */
function categoryLines(category: PeriodCategory, period: Period) {
  const categories = period.categories.map((one) => ({ ...one, showsAmountsOwed: false }));
  return linesOf(category, period, resultsOf({ ...period, categories }).quotas);
}

describe('a category’s Members', () => {
  it('have the quotas and percentages of the month’s results, whatever incomes it holds', () => {
    const rent = { id: 'rent', amount: 100_000, appliesTo: 'everyone' as const };
    const transfers = [{ categoryId: 'rent', giverId: 'ana', receiverId: 'bea', amount: 100 }];
    // As an Archive has them: the percentage inside a category isn't saved.
    const quotas = [
      { categoryId: 'rent', memberId: 'ana', percentage: null, quota: 10_000 },
      { categoryId: 'rent', memberId: 'bea', percentage: null, quota: 90_000 },
      { categoryId: 'food', memberId: 'ana', percentage: null, quota: 5 },
    ];

    const lines = linesOf(rent, month({ categories: [rent], transfers }), quotas);

    expect(lines.map((line) => [line.percentage, line.quota])).toStrictEqual([
      [null, 9900],
      [null, 90_100],
      [null, 0],
    ]);
  });

  it('have their percentage among those it applies to, quota, spending and what is left', () => {
    const rent = { id: 'rent', amount: 100_000, appliesTo: 'everyone' as const };
    const expenses = [{ categoryId: 'rent', payerId: 'ana', amount: 80_000 }];

    const lines = categoryLines(rent, month({ categories: [rent], expenses }));

    expect(lines).toStrictEqual([
      { id: 'ana', isIncluded: true, percentage: 75, quota: 75_000, spent: 80_000, left: -5000 },
      { id: 'bea', isIncluded: true, percentage: 25, quota: 25_000, spent: 0, left: 25_000 },
      { id: 'carl', isIncluded: true, percentage: 0, quota: 0, spent: 0, left: 0 },
    ]);
  });

  it('outside a Member Subset have no quota, and are over by what they paid', () => {
    const food = { id: 'food', amount: 30_000, appliesTo: ['bea', 'carl'] };
    const expenses = [{ categoryId: 'food', payerId: 'ana', amount: 1000 }];

    const [ana, bea] = categoryLines(food, month({ categories: [food], expenses }));

    expect(ana).toMatchObject({ isIncluded: false, percentage: 0, quota: 0, left: -1000 });
    expect(bea).toMatchObject({ isIncluded: true, percentage: 100, quota: 30_000 });
  });

  it('have equal quotas when none of those it applies to has an income', () => {
    const food = { id: 'food', amount: 1000, appliesTo: ['carl', 'dan'] };
    const both = [...members, { id: 'dan', income: 0 }];

    const lines = categoryLines(food, month({ members: both, categories: [food] }));

    expect(lines.map((line) => [line.percentage, line.quota])).toStrictEqual([
      [0, 0],
      [0, 0],
      [50, 500],
      [50, 500],
    ]);
  });

  it('have their quota after Transfers', () => {
    const rent = { id: 'rent', amount: 100_000, appliesTo: 'everyone' as const };
    const transfers = [{ categoryId: 'rent', giverId: 'ana', receiverId: 'carl', amount: 500 }];

    const lines = categoryLines(rent, month({ categories: [rent], transfers }));

    expect(lines.map((line) => line.quota)).toStrictEqual([74_500, 25_000, 500]);
  });
});
