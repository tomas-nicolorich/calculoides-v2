import { describe, expect, it } from 'vitest';
import { resultsOf } from './results.ts';

/**
 * The spec's worked example, with a 50/30/20 split, and a Transfer of €10 from
 * Ana to Bea in Utilities.
 */
const period = {
  members: [
    { id: 'ana', income: 500_000 },
    { id: 'bea', income: 300_000 },
    { id: 'cem', income: 200_000 },
  ],
  categories: [
    { id: 'rent', amount: 150_000, appliesTo: 'everyone' as const, showsAmountsOwed: true },
    { id: 'utilities', amount: 20_000, appliesTo: 'everyone' as const, showsAmountsOwed: true },
    { id: 'netflix', amount: 2000, appliesTo: 'everyone' as const, showsAmountsOwed: true },
  ],
  transfers: [{ categoryId: 'utilities', giverId: 'ana', receiverId: 'bea', amount: 1000 }],
  expenses: [
    { categoryId: 'rent', payerId: 'ana', amount: 150_000 },
    { categoryId: 'utilities', payerId: 'bea', amount: 20_000 },
    { categoryId: 'netflix', payerId: 'cem', amount: 2000 },
  ],
};

describe('the results of a Period', () => {
  it('hold each Member’s Income Percentage, paid amount and quota after Transfers', () => {
    expect(resultsOf(period).members).toStrictEqual([
      { id: 'ana', incomePercentage: 50, paid: 150_000, quota: 85_000 },
      { id: 'bea', incomePercentage: 30, paid: 20_000, quota: 52_600 },
      { id: 'cem', incomePercentage: 20, paid: 2000, quota: 34_400 },
    ]);
  });

  it('hold each category’s quotas before Transfers, with the percentage inside it', () => {
    const utilities = resultsOf(period).quotas.filter((row) => row.categoryId === 'utilities');

    expect(utilities).toStrictEqual([
      { categoryId: 'utilities', memberId: 'ana', percentage: 50, quota: 10_000 },
      { categoryId: 'utilities', memberId: 'bea', percentage: 30, quota: 6000 },
      { categoryId: 'utilities', memberId: 'cem', percentage: 20, quota: 4000 },
    ]);
    expect(resultsOf(period).quotas).toHaveLength(9);
  });

  it('give Members outside a Member Subset 0% and no quota in it', () => {
    const food = { id: 'food', amount: 800, appliesTo: ['bea', 'cem'], showsAmountsOwed: false };

    const { quotas } = resultsOf({ ...period, categories: [food], transfers: [], expenses: [] });

    expect(quotas.map((row) => [row.memberId, row.percentage, row.quota])).toStrictEqual([
      ['ana', 0, 0],
      ['bea', 60, 480],
      ['cem', 40, 320],
    ]);
  });

  it('hold the Amounts Owed', () => {
    expect(resultsOf(period).amountsOwed).toStrictEqual([
      { senderId: 'bea', receiverId: 'ana', amount: 32_600 },
      { senderId: 'cem', receiverId: 'ana', amount: 32_400 },
    ]);
  });
});
