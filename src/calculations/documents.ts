// The figures of the two printed documents. They come from the month's results,
// which an Archive saves, so that an archived month prints what it saved. The
// Monthly Plan is the month before any spending; the Monthly Report has it all.

import { byAmount } from './category.ts';
import { categoryFigures, type Period, type PeriodCategory } from './period.ts';
import { memberResults, type MonthResults } from './results.ts';

interface ListedCategory extends PeriodCategory {
  name: string;
}

type DocumentMonth<Category> = Period & {
  categories: readonly Category[];
  results: MonthResults;
};

const total = <Row>(rows: readonly Row[], cents: (row: Row) => number) =>
  rows.reduce((sum, row) => sum + cents(row), 0);

/** The month's categories, the largest first, with their quotas before Transfers. */
function listed<Category extends ListedCategory>(month: DocumentMonth<Category>) {
  return month.categories.toSorted(byAmount).map((category) => {
    const rows = month.results.quotas.filter((row) => row.categoryId === category.id);
    return { category, before: new Map(rows.map((row) => [row.memberId, row.quota])) };
  });
}

/** Both tables, from each Member's quota in each category and in all of them. */
function tables<Row extends ListedCategory>(
  month: DocumentMonth<ListedCategory>,
  quotaOf: (memberId: string) => number,
  categories: readonly { category: Row; quotas: Map<string, number> }[],
) {
  const resultOf = memberResults(month.results);
  const members = month.members.map(({ id, income }) => {
    const { incomePercentage } = resultOf(id);
    const quota = quotaOf(id);
    return { id, income, incomePercentage, quota, left: income - quota };
  });
  const rows = categories.map(({ category, quotas }) => ({
    ...category,
    quotas: month.members.map(({ id }) => quotas.get(id) ?? 0),
  }));
  return {
    members,
    memberTotals: {
      income: total(members, (member) => member.income),
      incomePercentage: total(members, (member) => member.incomePercentage),
      quota: total(members, (member) => member.quota),
      left: total(members, (member) => member.left),
    },
    categories: rows,
    categoryTotals: {
      amount: total(rows, (category) => category.amount),
      quotas: month.members.map((_member, index) =>
        total(rows, (category) => category.quotas[index] ?? 0),
      ),
    },
  };
}

/** Each Member's quotas before any Transfer. */
export function monthlyPlan<Category extends ListedCategory>(month: DocumentMonth<Category>) {
  const categories = listed(month).map(({ category, before }) => ({ category, quotas: before }));
  const quotaOf = (memberId: string) =>
    total(categories, ({ quotas }) => quotas.get(memberId) ?? 0);
  return tables(month, quotaOf, categories);
}

/** Quotas after Transfers, what was spent, and where each Member stands. */
export function monthlyReport<Category extends ListedCategory>(month: DocumentMonth<Category>) {
  const resultOf = memberResults(month.results);
  const categories = listed(month).map(({ category, before }) => {
    const { spent, quotas } = categoryFigures(category, month, before);
    return { category: { ...category, spent }, quotas };
  });
  const plan = tables(month, (memberId) => resultOf(memberId).quota, categories);
  const members = plan.members.map((member) => {
    const { paid } = resultOf(member.id);
    return { ...member, paid, settlement: paid - member.quota };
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
