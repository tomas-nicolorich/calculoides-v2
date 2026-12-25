// Budget Categories as they are listed: their order, how spending compares with
// what there is to spend, and each Member's line in one.

import { categoryFigures, type Period, type PeriodCategory } from './period.ts';
import type { QuotaResult } from './results.ts';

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

/** `near` is from 80% up to all of it. */
export type SpendState = 'under' | 'near' | 'over';

/** How spending compares with what there is to spend, both in cents. */
export function spendState(spent: number, budget: number): SpendState {
  if (spent > budget) {
    return 'over';
  }
  // In fifths, to stay in whole numbers.
  return budget > 0 && spent * 5 >= budget * 4 ? 'near' : 'under';
}

export interface CategoryLine {
  /** The Member. */
  id: string;
  /** The category applies to them. */
  isIncluded: boolean;
  /** Their Income Percentage among those it applies to. See `QuotaResult`. */
  percentage: number | null;
  /** After Transfers, so it can be below nothing. */
  quota: number;
  /** What they paid. */
  spent: number;
  /** `quota` minus `spent`: below nothing is over. */
  left: number;
}

/**
 * One line for each Member of the month, in the month's order. `results` are the
 * quotas of the month's results, before Transfers.
 */
export function categoryLines(
  category: PeriodCategory,
  period: Period,
  results: readonly QuotaResult[],
): CategoryLine[] {
  const { appliesTo } = category;
  const own = new Map(
    results.filter((row) => row.categoryId === category.id).map((row) => [row.memberId, row]),
  );
  const before = new Map([...own].map(([id, row]) => [id, row.quota]));
  const { quotas, paid } = categoryFigures(category, period, before);
  return period.members.map(({ id }) => {
    const quota = quotas.get(id) ?? 0;
    const spent = paid.get(id) ?? 0;
    return {
      id,
      isIncluded: appliesTo === 'everyone' || appliesTo.includes(id),
      percentage: own.get(id)?.percentage ?? null,
      quota,
      spent,
      left: quota - spent,
    };
  });
}
