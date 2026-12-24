// Savings Goals. Amounts are whole cents, and a month is its first day, for
// example `2026-03-01`.

import { roundedUpQuotient } from '../money/money.ts';
import { incomeTenths, memberFigures, type Period } from './period.ts';
import { type PeriodMember, splitByWeight } from './split.ts';

interface SavingsGoal {
  target: number;
  /** What is already saved, this month's saving included. */
  currentAmount: number;
  targetMonth: string;
  /** The customised Contributions, by Member ID. */
  customised: ReadonlyMap<string, number>;
}

/** Months since year 0, to count and add them. */
const monthNumber = (month: string) =>
  Number(month.slice(0, -6)) * 12 + Number(month.slice(-5, -3));

function monthAfter(month: string, months: number): string {
  const number = monthNumber(month) + months - 1;
  const inYear = String((number % 12) + 1).padStart(2, '0');
  return `${(number - (number % 12)) / 12}-${inYear}-01`;
}

/** `monthly` split by Income Percentage, or equally when nobody has an income. */
function incomeSplit(monthly: number, members: readonly PeriodMember[]): Map<string, number> {
  const nobodyEarns = members.every((member) => member.income === 0);
  const tenths = incomeTenths(members);
  return splitByWeight(monthly, members, (member) =>
    nobodyEarns ? 1 : (tenths.get(member.id) ?? 0),
  );
}

type Forecast =
  | { status: 'reached' }
  | { status: 'never' }
  | { status: 'on-track'; projectedMonth: string }
  | { status: 'late'; projectedMonth: string; monthsLate: number };

/** When `remaining` is reached at `monthly`, starting next month. */
function forecastOf(
  remaining: number,
  monthly: number,
  targetMonth: string,
  currentMonth: string,
): Forecast {
  if (monthly === 0) {
    return { status: 'never' };
  }
  const projectedMonth = monthAfter(currentMonth, roundedUpQuotient(remaining, monthly));
  const monthsLate = monthNumber(projectedMonth) - monthNumber(targetMonth);
  return monthsLate > 0
    ? { status: 'late', projectedMonth, monthsLate }
    : { status: 'on-track', projectedMonth };
}

interface GoalFigures {
  /** Each Member's Contribution, customised or from Income Split. */
  contributions: Map<string, number>;
  forecast: Forecast;
}

/**
 * One goal's figures. `members` are those who haven't left, with their incomes in
 * the Current Period, and `currentMonth` is that Period's month.
 */
export function goalFigures(
  goal: SavingsGoal,
  members: readonly PeriodMember[],
  currentMonth: string,
): GoalFigures {
  const remaining = goal.target - goal.currentAmount;
  if (remaining <= 0) {
    const contributions = new Map(members.map((member) => [member.id, 0]));
    return { contributions, forecast: { status: 'reached' } };
  }
  // Neither this month nor the target month is left to save in.
  const monthsLeft = monthNumber(goal.targetMonth) - monthNumber(currentMonth) - 1;
  const monthly = monthsLeft > 0 ? roundedUpQuotient(remaining, monthsLeft) : remaining;
  const contributions = new Map(
    [...incomeSplit(monthly, members)].map(([id, amount]) => [
      id,
      goal.customised.get(id) ?? amount,
    ]),
  );
  const total = [...contributions.values()].reduce((sum, amount) => sum + amount, 0);
  return { contributions, forecast: forecastOf(remaining, total, goal.targetMonth, currentMonth) };
}

/**
 * The IDs of the Members whose Contributions to all goals together exceed their
 * Remaining Balance. `currentPeriod` is the Current Period, whichever month is
 * on screen.
 */
export function membersOverCeiling(
  contributionsOfEveryGoal: readonly ReadonlyMap<string, number>[],
  currentPeriod: Period,
): Set<string> {
  const over = [...memberFigures(currentPeriod)].filter(([id, { remainingBalance }]) => {
    const saved = contributionsOfEveryGoal.reduce((sum, goal) => sum + (goal.get(id) ?? 0), 0);
    return saved > remainingBalance;
  });
  return new Set(over.map(([id]) => id));
}
