// The figures of one Period. Amounts are whole cents.

import { type PeriodMember, splitByIncome } from './split.ts';

/** A Budget Category's amount and selection in one Period. */
export interface PeriodCategory {
  id: string;
  amount: number;
  /** `'everyone'`, or the Member Subset. An empty one is "No Members selected". */
  appliesTo: 'everyone' | readonly string[];
}

/** A move of quota between two Members in one category. */
interface Transfer {
  categoryId: string;
  giverId: string;
  receiverId: string;
  amount: number;
}

interface Expense {
  categoryId: string;
  payerId: string;
  amount: number;
}

/** One month of a Group. Every Record's Members are in `members`. */
export interface Period {
  members: readonly PeriodMember[];
  categories: readonly PeriodCategory[];
  transfers: readonly Transfer[];
  expenses: readonly Expense[];
}

/** Cents by Member ID. */
type MemberCents = Map<string, number>;

interface CategoryFigures {
  /** Every Expense in the category, whoever paid it. */
  spent: number;
  /** What each Member paid. */
  paid: MemberCents;
  /** Each Member's Budget Quota after Transfers. It can be negative. */
  quotas: MemberCents;
}

function add(cents: MemberCents, memberId: string, amount: number): void {
  cents.set(memberId, (cents.get(memberId) ?? 0) + amount);
}

/**
 * Every Member's Budget Quota in one category before Transfers. The quotas add up
 * to the amount: by income, or equally when nobody responsible has one. They are
 * all €0 with "No Members selected".
 */
export function budgetQuotas(
  category: PeriodCategory,
  members: readonly PeriodMember[],
): MemberCents {
  const { appliesTo, amount } = category;
  const responsible = members.filter(
    ({ id }) => appliesTo === 'everyone' || appliesTo.includes(id),
  );
  const quotas = splitByIncome(amount, responsible);
  return new Map(members.map(({ id }) => [id, quotas.get(id) ?? 0]));
}

/**
 * What one category's Records make of its quotas. `before` gives the quotas
 * before Transfers, and is calculated when left out.
 */
export function categoryFigures(
  category: PeriodCategory,
  period: Period,
  before: MemberCents = budgetQuotas(category, period.members),
): CategoryFigures {
  const quotas = new Map(before);
  for (const { categoryId, giverId, receiverId, amount } of period.transfers) {
    if (categoryId === category.id) {
      add(quotas, giverId, -amount);
      add(quotas, receiverId, amount);
    }
  }
  const paid = new Map(period.members.map((member) => [member.id, 0]));
  let spent = 0;
  for (const { categoryId, payerId, amount } of period.expenses) {
    if (categoryId === category.id) {
      add(paid, payerId, amount);
      spent += amount;
    }
  }
  return { spent, paid, quotas };
}

/** A Member's Settlement: what they paid minus their Budget Quotas. Above 0 is over quota. */
export function settlementOf({ paid, quota }: { paid: number; quota: number }): number {
  return paid - quota;
}

/** A Member's Remaining Balance: their income minus their Budget Quotas. It can be negative. */
export function remainingBalanceOf({ income, quota }: { income: number; quota: number }): number {
  return income - quota;
}

interface MemberFigures {
  incomePercentage: number;
  /** What the Member paid in every category. */
  paid: number;
  /** Budget Quotas in every category, after Transfers. */
  quota: number;
  /** See `settlementOf`. */
  settlement: number;
  /** See `remainingBalanceOf`. It is also the savings ceiling. */
  remainingBalance: number;
}

/** Each Member's figures across every category, by Member ID. */
export function memberFigures(period: Period): Map<string, MemberFigures> {
  const categories = period.categories.map((category) => categoryFigures(category, period));
  const percentages = incomePercentages(period.members);
  return new Map(
    period.members.map(({ id, income }) => {
      const paid = categories.reduce((sum, category) => sum + (category.paid.get(id) ?? 0), 0);
      const quota = categories.reduce((sum, category) => sum + (category.quotas.get(id) ?? 0), 0);
      return [
        id,
        {
          incomePercentage: percentages.get(id) ?? 0,
          paid,
          quota,
          settlement: settlementOf({ paid, quota }),
          remainingBalance: remainingBalanceOf({ income, quota }),
        },
      ];
    }),
  );
}

/**
 * The Group's total income, and what is left of it once every category has its
 * amount. A category with "No Members selected" keeps its amount in the budget,
 * so the Members' Remaining Balances can add up to more than this.
 */
export function groupFigures(period: Period): { income: number; remainingBalance: number } {
  const income = period.members.reduce((sum, member) => sum + member.income, 0);
  return { income, remainingBalance: income - periodTotals(period).budget };
}

/** Every category's amount, and every Expense. */
export function periodTotals({ categories, expenses }: Period): { budget: number; spent: number } {
  return {
    budget: categories.reduce((sum, category) => sum + category.amount, 0),
    spent: expenses.reduce((sum, expense) => sum + expense.amount, 0),
  };
}

/**
 * Each Member's Income Percentage, with one decimal, adding up to 100.0. They are
 * as equal as one decimal allows when nobody has an income. They are for showing:
 * amounts are split by income, so that equal incomes give equal amounts.
 */
export function incomePercentages(members: readonly PeriodMember[]): Map<string, number> {
  const tenths = splitByIncome(1000, members);
  return new Map([...tenths].map(([id, value]) => [id, value / 10]));
}
