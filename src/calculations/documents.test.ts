import { describe, expect, it } from 'vitest';
import { monthlyPlan, monthlyReport } from './documents.ts';
import { resultsOf } from './results.ts';

const category = (id: string, name: string, amount: number) => ({
  id,
  name,
  amount,
  appliesTo: 'everyone' as const,
  showsAmountsOwed: true,
});

/**
 * The spec's worked example, with a 50/30/20 split, and a Transfer of €10 from
 * Ana to Bea in Utilities. The categories are listed out of order.
 */
const period = {
  members: [
    { id: 'ana', income: 500_000 },
    { id: 'bea', income: 300_000 },
    { id: 'cem', income: 200_000 },
  ],
  categories: [
    category('netflix', 'Netflix', 2000),
    category('rent', 'Rent', 150_000),
    category('utilities', 'Utilities', 20_000),
  ],
  transfers: [{ categoryId: 'utilities', giverId: 'ana', receiverId: 'bea', amount: 1000 }],
  expenses: [
    { categoryId: 'rent', payerId: 'ana', amount: 150_000 },
    { categoryId: 'utilities', payerId: 'bea', amount: 20_000 },
    { categoryId: 'netflix', payerId: 'cem', amount: 2000 },
  ],
};
const month = { ...period, results: resultsOf(period) };

describe('the figures of a Monthly Plan', () => {
  it('give each Member’s quota before any Transfer, and what is left after it', () => {
    const { members, memberTotals } = monthlyPlan(month);

    expect(members).toStrictEqual([
      {
        id: 'ana',
        income: 500_000,
        incomePercentage: 50,
        quota: 86_000,
        remainingBalance: 414_000,
      },
      {
        id: 'bea',
        income: 300_000,
        incomePercentage: 30,
        quota: 51_600,
        remainingBalance: 248_400,
      },
      {
        id: 'cem',
        income: 200_000,
        incomePercentage: 20,
        quota: 34_400,
        remainingBalance: 165_600,
      },
    ]);
    expect(memberTotals).toStrictEqual({
      income: 1_000_000,
      incomePercentage: 100,
      quota: 172_000,
      remainingBalance: 828_000,
    });
  });

  it('give each category’s amount and quotas, the largest first', () => {
    const { categories, categoryTotals } = monthlyPlan(month);

    expect(categories.map(({ name, amount, quotas }) => [name, amount, quotas])).toStrictEqual([
      ['Rent', 150_000, [75_000, 45_000, 30_000]],
      ['Utilities', 20_000, [10_000, 6000, 4000]],
      ['Netflix', 2000, [1000, 600, 400]],
    ]);
    expect(categoryTotals).toStrictEqual({ amount: 172_000, quotas: [86_000, 51_600, 34_400] });
  });
});

describe('the figures of a Monthly Report', () => {
  it('add each Member’s paid amount and Settlement, with quotas after Transfers', () => {
    const { members, memberTotals } = monthlyReport(month);

    expect(
      members.map(({ id, quota, remainingBalance, paid, settlement }) => [
        id,
        quota,
        remainingBalance,
        paid,
        settlement,
      ]),
    ).toStrictEqual([
      ['ana', 85_000, 415_000, 150_000, 65_000],
      ['bea', 52_600, 247_400, 20_000, -32_600],
      ['cem', 34_400, 165_600, 2000, -32_400],
    ]);
    expect(memberTotals).toStrictEqual({
      income: 1_000_000,
      incomePercentage: 100,
      quota: 172_000,
      remainingBalance: 828_000,
      paid: 172_000,
      settlement: 0,
    });
  });

  it('add what was spent in each category, with quotas after Transfers', () => {
    const { categories, categoryTotals } = monthlyReport(month);

    expect(categories.map(({ name, spent, quotas }) => [name, spent, quotas])).toStrictEqual([
      ['Rent', 150_000, [75_000, 45_000, 30_000]],
      ['Utilities', 20_000, [9000, 7000, 4000]],
      ['Netflix', 2000, [1000, 600, 400]],
    ]);
    expect(categoryTotals).toStrictEqual({
      amount: 172_000,
      spent: 172_000,
      quotas: [85_000, 52_600, 34_400],
    });
  });
});

describe('the figures of an archived month', () => {
  // Saved by a calculation that no longer gives the same: nobody would get these now.
  const archived = {
    members: period.members.slice(0, 2),
    categories: [category('rent', 'Rent', 1000)],
    transfers: [],
    expenses: [],
    results: {
      members: [
        { id: 'ana', incomePercentage: 40, paid: 100, quota: 300 },
        { id: 'bea', incomePercentage: 60, paid: 500, quota: 700 },
      ],
      quotas: [
        { categoryId: 'rent', memberId: 'ana', percentage: null, quota: 111 },
        { categoryId: 'rent', memberId: 'bea', percentage: null, quota: 889 },
      ],
      amountsOwed: [],
    },
  };

  it('refuse a quota that wasn’t saved, rather than print €0.00 for it', () => {
    const anasOnly = archived.results.quotas.slice(0, 1);
    const missing = { ...archived, results: { ...archived.results, quotas: anasOnly } };

    expect(() => monthlyPlan(missing)).toThrow('no quota');
    expect(() => monthlyReport(missing)).toThrow('no quota');
  });

  it('are the saved ones, in both documents', () => {
    expect(monthlyPlan(archived).categories[0]?.quotas).toStrictEqual([111, 889]);
    expect(monthlyPlan(archived).members.map((member) => member.incomePercentage)).toStrictEqual([
      40, 60,
    ]);
    const report = monthlyReport(archived);
    expect(report.categories[0]?.quotas).toStrictEqual([111, 889]);
    expect(report.members.map(({ paid, quota }) => [paid, quota])).toStrictEqual([
      [100, 300],
      [500, 700],
    ]);
  });
});
