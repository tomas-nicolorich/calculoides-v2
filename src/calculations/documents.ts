// The figures of the two printed documents. They come from the month's results,
// which an Archive saves, so that an archived month prints what it saved. The
// Monthly Plan is the month before any spending; the Monthly Report has it all.

import { byAmount } from './category.ts';
import {
  categoryFigures,
  type Period,
  type PeriodCategory,
  remainingBalanceOf,
  settlementOf,
} from './period.ts';
import { memberResults, type MonthResults } from './results.ts';

interface ListedCategory extends PeriodCategory {
  name: string;
}

type DocumentMonth = Period & {
  categories: readonly ListedCategory[];
  results: MonthResults;
};

const total = <Row>(rows: readonly Row[], cents: (row: Row) => number) =>
  rows.reduce((sum, row) => sum + cents(row), 0);

/** A category's quota for one of the month's Members. Each has one, if only €0. */
function quotaIn(quotas: ReadonlyMap<string, number>, memberId: string): number {
  const quota = quotas.get(memberId);
  if (quota === undefined) {
    throw new Error('The month has no quota for one of its Members.');
  }
  return quota;
}

/** The month's categories, the largest first, with their quotas before Transfers. */
function listed(month: DocumentMonth) {
  return month.categories.toSorted(byAmount).map((category) => {
    const rows = month.results.quotas.filter((row) => row.categoryId === category.id);
    const saved = new Map(rows.map((row) => [row.memberId, row.quota]));
    // Looked up at once, so that a Transfer can't stand in for a missing one.
    const before = new Map(month.members.map(({ id }) => [id, quotaIn(saved, id)]));
    return { category, before };
  });
}

/** Both tables, from each Member's quota in each category and in all of them. */
function tables<Row extends ListedCategory>(
  month: DocumentMonth,
  quotaOf: (memberId: string) => number,
  categories: readonly { category: Row; quotas: Map<string, number> }[],
) {
  const resultOf = memberResults(month.results);
  const members = month.members.map(({ id, income }) => {
    const { incomePercentage } = resultOf(id);
    const quota = quotaOf(id);
    const remainingBalance = remainingBalanceOf({ income, quota });
    return { id, income, incomePercentage, quota, remainingBalance };
  });
  const rows = categories.map(({ category, quotas }) => ({
    ...category,
    quotas: month.members.map(({ id }) => quotaIn(quotas, id)),
  }));
  return {
    members,
    memberTotals: {
      income: total(members, (member) => member.income),
      incomePercentage: total(members, (member) => member.incomePercentage),
      quota: total(members, (member) => member.quota),
      remainingBalance: total(members, (member) => member.remainingBalance),
    },
    categories: rows,
    categoryTotals: {
      amount: total(rows, (category) => category.amount),
      quotas: month.members.map(({ id }) => total(categories, ({ quotas }) => quotaIn(quotas, id))),
    },
  };
}

/** Each Member's quotas before any Transfer. */
export function monthlyPlan(month: DocumentMonth) {
  const categories = listed(month).map(({ category, before }) => ({ category, quotas: before }));
  const quotaOf = (memberId: string) =>
    total(categories, ({ quotas }) => quotaIn(quotas, memberId));
  return tables(month, quotaOf, categories);
}

/** Quotas after Transfers, what was spent, and where each Member stands. */
export function monthlyReport(month: DocumentMonth) {
  const resultOf = memberResults(month.results);
  const categories = listed(month).map(({ category, before }) => {
    const { spent, quotas } = categoryFigures(category, month, before);
    return { category: { ...category, spent }, quotas };
  });
  const plan = tables(month, (memberId) => resultOf(memberId).quota, categories);
  const members = plan.members.map((member) => {
    const { paid } = resultOf(member.id);
    return { ...member, paid, settlement: settlementOf({ paid, quota: member.quota }) };
  });
  return {
    members,
    memberTotals: {
      ...plan.memberTotals,
      paid: total(members, (member) => member.paid),
      settlement: total(members, (member) => member.settlement),
    },
    categories: plan.categories,
    categoryTotals: {
      ...plan.categoryTotals,
      spent: total(plan.categories, (category) => category.spent),
    },
  };
}
