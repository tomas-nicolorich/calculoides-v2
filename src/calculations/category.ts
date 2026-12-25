// What the dashboard shows of one Budget Category.

import { categoryFigures, incomePercentages, type Period, type PeriodCategory } from './period.ts';

interface Listed {
  id: string;
  name: string;
  amount: number;
}

/** Largest amount first, then by name and ID. */
export function byAmount(first: Listed, second: Listed): number {
  return (
    second.amount - first.amount ||
    first.name.localeCompare(second.name, 'en') ||
    first.id.localeCompare(second.id)
  );
}

/** `blocked` is over, and `behind` is from 80% up. */
export type SpendState = 'on-track' | 'behind' | 'blocked';

/** How spending compares with what there is to spend, both in cents. */
export function spendState(spent: number, budget: number): SpendState {
  if (spent > budget) {
    return 'blocked';
  }
  // In fifths, to stay in whole numbers.
  return budget > 0 && spent * 5 >= budget * 4 ? 'behind' : 'on-track';
}

export interface CategoryLine {
  /** The Member. */
  id: string;
  /** The category applies to them. */
  isIncluded: boolean;
  /** Their Income Percentage among those it applies to. */
  percentage: number;
  /** After Transfers, so it can be below nothing. */
  quota: number;
  /** What they paid. */
  spent: number;
  /** `quota` minus `spent`: below nothing is over. */
  left: number;
}

/** One line for each Member of the month, in the month's order. */
export function categoryLines(category: PeriodCategory, period: Period): CategoryLine[] {
  const { appliesTo } = category;
  const included = period.members.filter(
    (member) => appliesTo === 'everyone' || appliesTo.includes(member.id),
  );
  const percentages = incomePercentages(included);
  const { quotas, paid } = categoryFigures(category, period);
  return period.members.map(({ id }) => {
    const quota = quotas.get(id) ?? 0;
    const spent = paid.get(id) ?? 0;
    return {
      id,
      isIncluded: percentages.has(id),
      percentage: percentages.get(id) ?? 0,
      quota,
      spent,
      left: quota - spent,
    };
  });
}
