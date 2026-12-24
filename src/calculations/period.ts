// The figures of one Period. Amounts are whole cents.

import { equallyIfNobodyEarns, type PeriodMember, splitByWeight } from './split.ts';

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
  const isResponsible = ({ id }: PeriodMember) =>
    appliesTo === 'everyone' || appliesTo.includes(id);
  const responsible = members.filter((member) => isResponsible(member));
  const weightOf = equallyIfNobodyEarns(responsible, (member) => member.income);
  return splitByWeight(amount, members, (member) => (isResponsible(member) ? weightOf(member) : 0));
}

/** What one category's Records make of its quotas. */
export function categoryFigures(category: PeriodCategory, period: Period): CategoryFigures {
  const quotas = budgetQuotas(category, period.members);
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

interface MemberFigures {
  incomePercentage: number;
  /** What the Member paid in every category. */
  paid: number;
  /** Budget Quotas in every category, after Transfers. */
  quota: number;
  /** `paid` minus `quota`: above 0 is over quota. */
  settlement: number;
  /** Income minus `quota`, which is also the savings ceiling. It can be negative. */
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
          settlement: paid - quota,
          remainingBalance: income - quota,
        },
      ];
    }),
  );
}

/**
 * Each Member's Income Percentage in tenths, adding up to 1000. They are equal
 * when nobody has an income.
 */
export function incomeTenths(members: readonly PeriodMember[]): Map<string, number> {
  return splitByWeight(
    1000,
    members,
    equallyIfNobodyEarns(members, (member) => member.income),
  );
}

/** As `incomeTenths`, but with one decimal, adding up to 100.0. */
export function incomePercentages(members: readonly PeriodMember[]): Map<string, number> {
  return new Map([...incomeTenths(members)].map(([id, value]) => [id, value / 10]));
}
