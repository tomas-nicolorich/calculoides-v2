// The month a screen shows, for every screen with a month selector.
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { monthInAddress } from '../../calendar/months.ts';
import { currentMonth } from '../../calendar/today.ts';
import { groupQuery } from '../groups/queries.ts';
import { monthShown } from './month-shown.ts';

/**
 * The Group with its months, which of them is on screen, and how to change it.
 * The month is in the address, so it follows the User to other screens.
 */
export function useMonth(groupId: string) {
  const group = useQuery(groupQuery(groupId));
  const asked = useSearch({ strict: false, select: (search) => search.month });
  const navigate = useNavigate();
  const current = group.data?.currentMonth ?? currentMonth();
  const months = group.data?.months;
  const month = monthShown(asked, { current, months: months?.map((kept) => kept.month) });

  function select(chosen: string): void {
    // The current month has no name in the address, so that it stays current.
    const named = chosen === current ? undefined : monthInAddress(chosen);
    void navigate({ to: '.', search: { month: named } });
  }

  const shown = months?.find((kept) => kept.month === month);
  return {
    group,
    month,
    /** As the address has it, which is nothing for the current month. */
    named: asked,
    isCurrent: month === current,
    isArchived: shown?.isArchived === true,
    /** A past Open Period, which the Owner can correct. Known once the Group is. */
    isPastOpen: month !== current && shown?.isArchived === false,
    select,
  };
}
