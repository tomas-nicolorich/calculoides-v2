// What the date of a record decides while its form is open: the month it counts
// in, what that month has, and whether it takes anything.
import { useQuery } from '@tanstack/react-query';
import { monthAndYear, monthOf } from '../../calendar/months.ts';
import { groupQuery } from '../groups/queries.ts';
import { monthBudgetQuery } from '../month/queries.ts';
import { dateLimits } from './record-date.ts';

export function useRecordMonth(groupId: string, date: string) {
  const { data: group } = useQuery(groupQuery(groupId));
  const month = monthOf(date);
  const budget = useQuery(monthBudgetQuery(groupId, month));
  const isArchived = group?.months.some((kept) => kept.month === month && kept.isArchived) === true;
  return {
    group,
    month,
    budget,
    isArchived,
    /** The first and the last day a record can have. */
    dates: dateLimits(group?.months),
    dateProblem: isArchived
      ? `${monthAndYear(month)} is archived, so nothing in it can change.`
      : null,
  };
}
