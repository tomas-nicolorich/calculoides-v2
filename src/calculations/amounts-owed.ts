// The Amounts Owed of one Period: who should send how much to whom, in whole cents.

import { budgetQuotas, categoryFigures, type Period, type PeriodCategory } from './period.ts';
import { splitByWeight } from './split.ts';

/** A Period whose categories say whether they count: "Show who owes whom". */
interface MarkedPeriod extends Period {
  categories: readonly (PeriodCategory & { showsAmountsOwed: boolean })[];
}

interface AmountOwed {
  senderId: string;
  receiverId: string;
  amount: number;
}

/**
 * What a Member counts as having paid, minus their part: above 0 they receive,
 * below 0 they send.
 */
interface Difference {
  id: string;
  cents: number;
}

const byId = (a: string, b: string): number => (a < b ? -1 : Number(a > b));

/** What each Member counts as having paid in one category, and their part. */
function paidAndParts(category: PeriodCategory, period: Period) {
  const { spent, paid, quotas } = categoryFigures(category, period);
  // What the quotas cover. Both results add up to exactly this.
  const covered = Math.min(spent, category.amount);
  // Over budget, the extra stays with whoever paid, in proportion to what each paid.
  const countedPaid = splitByWeight(covered, period.members, ({ id }) => paid.get(id) ?? 0);
  // Under budget, every part shrinks in proportion to what was spent.
  const parts = splitByWeight(covered, period.members, ({ id }) => quotas.get(id) ?? 0);
  return { countedPaid, parts };
}

/**
 * Whether anybody has a Budget Quota: not with "No Members selected", incomes only
 * outside the category, or an amount of €0. Transfers don't make one.
 */
function hasQuotas(category: PeriodCategory, period: Period): boolean {
  return [...budgetQuotas(category, period.members).values()].some((quota) => quota > 0);
}

/** Each Member's difference across the marked categories, by ID. They add up to 0. */
function differencesOf(period: MarkedPeriod): Difference[] {
  const counted = period.categories
    .filter((category) => category.showsAmountsOwed && hasQuotas(category, period))
    .map((category) => paidAndParts(category, period));
  return period.members
    .map(({ id }) => ({
      id,
      cents: counted.reduce(
        (sum, { countedPaid, parts }) => sum + (countedPaid.get(id) ?? 0) - (parts.get(id) ?? 0),
        0,
      ),
    }))
    .toSorted((a, b) => byId(a.id, b.id));
}

/** Payments that settle differences adding up to 0: for n of them, n − 1 at most. */
function settle(differences: readonly Difference[]): AmountOwed[] {
  const receivers = differences
    .filter(({ cents }) => cents > 0)
    .map(({ id, cents }) => ({ id, cents }));
  const payments: AmountOwed[] = [];
  for (const sender of differences.filter(({ cents }) => cents < 0)) {
    let left = -sender.cents;
    for (const receiver of receivers) {
      const amount = Math.min(left, receiver.cents);
      if (amount > 0) {
        payments.push({ senderId: sender.id, receiverId: receiver.id, amount });
        left -= amount;
        receiver.cents -= amount;
      }
    }
  }
  return payments;
}

/**
 * For every set of differences: its sum, and the most groups adding up to 0 that
 * close while its differences are added one at a time, in the best order. A set
 * is a number whose bit i says that `differences[i]` is in it. Time and memory
 * double with each difference.
 */
function measureSets(differences: readonly Difference[]) {
  const sets = 2 ** differences.length;
  const sums = new Float64Array(sets);
  const most = new Uint8Array(sets);
  for (let set = 1; set < sets; set += 1) {
    const lowest = set & -set;
    sums[set] = sums[set - lowest] + differences[31 - Math.clz32(lowest)].cents;
    let best = 0;
    for (let rest = set; rest > 0; rest &= rest - 1) {
      best = Math.max(best, most[set - (rest & -rest)]);
    }
    most[set] = best + Number(sums[set] === 0);
  }
  return { sums, most };
}

/** The first difference to take from `set` that leaves `target` groups to close. */
function indexToTake(most: Uint8Array, set: number, target: number): number {
  let index = 0;
  while ((set & (1 << index)) === 0 || most[set - (1 << index)] !== target) {
    index += 1;
  }
  return index;
}

/**
 * Splits differences adding up to 0 into as many groups as possible that each add
 * up to 0. A group of n settles in n − 1 payments, so this gives the fewest.
 */
function zeroSumGroups(differences: readonly Difference[]): Difference[][] {
  const { sums, most } = measureSets(differences);
  // Take them out again in a best order: a group ends at each sum of 0.
  const groups: Difference[][] = [];
  let group: Difference[] = [];
  let set = 2 ** differences.length - 1;
  while (set > 0) {
    const index = indexToTake(most, set, most[set] - Number(sums[set] === 0));
    group.push(differences[index]);
    set -= 1 << index;
    if (sums[set] === 0) {
      groups.push(group);
      group = [];
    }
  }
  return groups;
}

/**
 * Up to this many Members who owe or are owed, the payments are the fewest
 * possible, which takes a look at a million sets. Above it they settle as one
 * group, in fewer payments than Members, though not always the fewest.
 */
const exactLimit = 20;

/**
 * The payments that make a Period's marked categories follow the quotas, by
 * sender and then receiver. The order of the input never changes them.
 */
export function amountsOwed(period: MarkedPeriod): AmountOwed[] {
  const open = differencesOf(period).filter(({ cents }) => cents !== 0);
  const groups = open.length > exactLimit ? [open] : zeroSumGroups(open);
  return groups
    .flatMap((group) => settle(group))
    .toSorted((a, b) => byId(a.senderId, b.senderId) || byId(a.receiverId, b.receiverId));
}
