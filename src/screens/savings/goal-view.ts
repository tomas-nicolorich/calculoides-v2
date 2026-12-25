// What a Savings Goal's card shows. Only what was customised is saved, so the
// rest is worked out here from the Current Period's incomes.
import { monthAndYear } from '../../calendar/months.ts';
import { incomePercentages } from '../../calculations/period.ts';
import { goalFigures } from '../../calculations/savings.ts';
import type { SpendState } from '../../calculations/category.ts';
import type { Member } from '../month/queries.ts';
import type { Goal } from './queries.ts';

type Forecast = ReturnType<typeof goalFigures>['forecast'];

/** One Member's line of a card. */
export interface ContributionRow {
  member: Member;
  /** Their position among the month's Members, which gives their colour. */
  colorIndex: number;
  /** Their Income Percentage among those who haven't left, who share the goal. */
  percentage: number;
  amount: number;
  /** The amount is one they set, instead of what Income Split gives. */
  isCustomised: boolean;
}

/** `members` are the Current Period's, those who have left included. */
export function viewOf(goal: Goal, members: readonly Member[], currentMonth: string) {
  const current = members.filter((member) => !member.isFormer);
  const customised = new Map(goal.customised.map((row) => [row.memberId, row.amountCents]));
  const { contributions, forecast } = goalFigures(
    {
      target: goal.targetCents,
      currentAmount: goal.currentCents,
      targetMonth: goal.targetMonth,
      customised,
    },
    current,
    currentMonth,
  );
  const percentages = incomePercentages(current);
  const rows: ContributionRow[] = current.map((member) => ({
    member,
    colorIndex: members.indexOf(member),
    percentage: percentages.get(member.id) ?? 0,
    amount: contributions.get(member.id) ?? 0,
    // A reached goal asks everyone for nothing, whatever they had set.
    isCustomised: forecast.status !== 'reached' && customised.has(member.id),
  }));
  const total = rows.reduce((sum, row) => sum + row.amount, 0);
  return { rows, total, forecast, contributions };
}

/** How a card shows where its goal is going. */
interface Look {
  badge: string;
  tone: 'income' | 'transfer' | 'expense';
  meter: SpendState;
  /** The colours of the icon's tile. */
  tile: string;
  /** The Projected Date, as written. */
  projected: string;
  projectedColour: string;
}

const onCourse = {
  tone: 'income',
  meter: 'under',
  tile: 'bg-brand-income/10 text-brand-income',
  projectedColour: 'text-emerald-700 dark:text-emerald-400',
} as const;

export function lookOf(forecast: Forecast): Look {
  switch (forecast.status) {
    case 'reached': {
      return {
        ...onCourse,
        badge: 'Reached',
        projected: '—',
        projectedColour: 'text-slate-500 dark:text-slate-400',
      };
    }
    case 'on-track': {
      return { ...onCourse, badge: 'On Track', projected: monthAndYear(forecast.projectedMonth) };
    }
    case 'late': {
      return {
        badge: `Delayed ${forecast.monthsLate}mo`,
        tone: 'transfer',
        meter: 'near',
        tile: 'bg-brand-transfer/10 text-brand-transfer',
        projected: monthAndYear(forecast.projectedMonth),
        projectedColour: 'text-amber-500',
      };
    }
    case 'never': {
      break;
    }
  }
  return {
    badge: 'Never',
    tone: 'expense',
    meter: 'over',
    tile: 'bg-brand-expense/10 text-brand-expense',
    projected: 'Never',
    projectedColour: 'text-red-500',
  };
}
