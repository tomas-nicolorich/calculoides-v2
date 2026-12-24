// The one split by largest remainder, so every screen rounds the same way.

import { roundedDownShare } from '../money/money.ts';

/** A Member in one Period. `income` is in whole cents. */
export interface PeriodMember {
  id: string;
  income: number;
}

/**
 * `weightOf`, or the same weight for everyone when no Member has an income, so
 * that the split is then exactly equal.
 */
export function equallyIfNobodyEarns(
  members: readonly PeriodMember[],
  weightOf: (member: PeriodMember) => number,
): (member: PeriodMember) => number {
  return members.every((member) => member.income === 0) ? () => 1 : weightOf;
}

/**
 * Splits `total`, in whole units, in proportion to each Member's weight. The
 * parts add up to exactly `total`: the units left over after rounding down go to
 * whoever lost most, then the higher income, then the lower ID.
 *
 * The weights add up to 0 or more. With no weight at all, everyone gets 0.
 */
export function splitByWeight(
  total: number,
  members: readonly PeriodMember[],
  weightOf: (member: PeriodMember) => number,
): Map<string, number> {
  const totalWeight = members.reduce((sum, member) => sum + weightOf(member), 0);
  if (totalWeight === 0) {
    return new Map(members.map((member) => [member.id, 0]));
  }
  const parts = members.map((member) => ({
    id: member.id,
    income: member.income,
    ...roundedDownShare(total, weightOf(member), totalWeight),
  }));
  const leftover = total - parts.reduce((sum, part) => sum + part.share, 0);
  const ranked = parts.toSorted(
    (a, b) => b.lost - a.lost || b.income - a.income || (a.id < b.id ? -1 : 1),
  );
  return new Map(ranked.map((part, rank) => [part.id, part.share + (rank < leftover ? 1 : 0)]));
}
