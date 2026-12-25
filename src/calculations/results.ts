// What a Period's figures come to: the figures an Archive saves (see "Archive and
// History" in the spec). Screens show these, and add up the rest from the
// records. An Open Period's are calculated here; an archived one's are read back
// from what was saved (periods/saved-results.ts).

import { amountsOwed, type AmountOwed, type MarkedPeriod } from './amounts-owed.ts';
import { budgetQuotas, incomePercentages, memberFigures } from './period.ts';

interface MemberResult {
  id: string;
  incomePercentage: number;
  /** What the Member paid in every category. */
  paid: number;
  /** Budget Quotas in every category, after Transfers. */
  quota: number;
}

export interface QuotaResult {
  categoryId: string;
  memberId: string;
  /**
   * Their Income Percentage among the Members the category applies to, and 0 for
   * the others. `null` where it isn't known, because an Archive doesn't save it.
   */
  percentage: number | null;
  /** Before Transfers. */
  quota: number;
}

export interface MonthResults {
  /** One for each Member of the month, in its order. */
  members: MemberResult[];
  /** One for each category and Member of the month. */
  quotas: QuotaResult[];
  amountsOwed: AmountOwed[];
}

function quotaResults(period: MarkedPeriod): QuotaResult[] {
  return period.categories.flatMap((category) => {
    const { appliesTo } = category;
    const percentages = incomePercentages(
      period.members.filter(({ id }) => appliesTo === 'everyone' || appliesTo.includes(id)),
    );
    return [...budgetQuotas(category, period.members)].map(([memberId, quota]) => ({
      categoryId: category.id,
      memberId,
      percentage: percentages.get(memberId) ?? 0,
      quota,
    }));
  });
}

export function resultsOf(period: MarkedPeriod): MonthResults {
  const figures = memberFigures(period);
  return {
    members: [...figures].map(([id, { incomePercentage, paid, quota }]) => ({
      id,
      incomePercentage,
      paid,
      quota,
    })),
    quotas: quotaResults(period),
    amountsOwed: amountsOwed(period),
  };
}

/** A Member's results by their ID. Every Member of the month has one. */
export function memberResults({ members }: MonthResults): (memberId: string) => MemberResult {
  const byId = new Map(members.map((member) => [member.id, member]));
  return (memberId) => {
    const result = byId.get(memberId);
    if (result === undefined) {
      throw new Error('The month has no results for one of its Members.');
    }
    return result;
  };
}
