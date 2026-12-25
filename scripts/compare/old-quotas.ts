// The Budget Quotas of the old app's `develop` calculation, run without Transfers
// (`calculateCategoryBalances` and `largestRemainderAllocate` there). It is
// written anew, in whole cents, and on purpose shares no code with the new app's
// quotas, which the comparison checks against it.

interface Earner {
  id: string;
  /** In cents. */
  income: number;
}

/**
 * Splits `amount`, in cents, between the Members responsible for a category. The
 * old app split it by income between those who had one: rounded down, and the
 * cents left over to who lost the most by that, then the higher income, then the
 * lower ID. Where nobody had an income it gave everyone €0, and here they get
 * equal parts instead, which is the one difference the new app intends.
 */
export function oldQuotas(amount: number, responsible: readonly Earner[]): Map<string, number> {
  const earners = responsible.filter((member) => member.income > 0);
  const equally = earners.length === 0;
  const parts = (equally ? responsible : earners).map(({ id, income }) => ({
    id,
    weight: BigInt(equally ? 1 : income),
  }));
  const totalWeight = parts.reduce((sum, part) => sum + part.weight, 0n);
  const shares = parts.map(({ id, weight }) => {
    const product = BigInt(amount) * weight;
    return { id, weight, share: product / totalWeight, rest: product % totalWeight };
  });
  const leftOver = BigInt(amount) - shares.reduce((sum, part) => sum + part.share, 0n);
  const ranked = shares.toSorted(
    (a, b) => Number(b.rest - a.rest) || Number(b.weight - a.weight) || (a.id < b.id ? -1 : 1),
  );
  const quotas = new Map(responsible.map(({ id }) => [id, 0]));
  for (const [rank, { id, share }] of ranked.entries()) {
    quotas.set(id, Number(share) + (rank < leftOver ? 1 : 0));
  }
  return quotas;
}
