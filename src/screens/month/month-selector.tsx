import type { ReactElement } from 'react';
import { Menu } from '@base-ui/react/menu';
import { Link } from '@tanstack/react-router';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { monthAndYear } from '../../calendar/months.ts';
import { cn } from '../ui/cn.ts';
import { IconButton } from '../ui/icon-button.tsx';
import { keepMonth } from './month-search.ts';

const itemClass =
  'cursor-pointer rounded-xl px-3 py-2.5 text-sm text-slate-700 outline-none data-checked:font-semibold data-checked:text-slate-900 data-highlighted:bg-slate-50 dark:text-slate-200 dark:data-checked:text-white dark:data-highlighted:bg-slate-800';

/** Arrows on either side of the month's name, which opens a menu of all months. */
export function MonthSelector({
  groupId,
  months,
  selected,
  onSelect,
  instead,
}: {
  /** Whose History "See all months" opens. */
  groupId: string;
  /** The Group's months, oldest first. Missing until they are loaded. */
  months: readonly string[] | undefined;
  selected: string;
  onSelect: (month: string) => void;
  /** Shown in place of the month, when the screen doesn't list by it. */
  instead?: string;
}): ReactElement {
  const position = months?.indexOf(selected) ?? -1;
  const previous = position > 0 ? months?.[position - 1] : undefined;
  const next = position === -1 ? undefined : months?.[position + 1];
  const title = instead ?? monthAndYear(selected);

  return (
    <div className="flex items-center rounded-xl border border-slate-200 bg-card dark:border-slate-800">
      <IconButton
        aria-label="Previous month"
        disabled={previous === undefined}
        onClick={() => {
          if (previous !== undefined) {
            onSelect(previous);
          }
        }}
      >
        <ChevronLeft size={18} aria-hidden="true" />
      </IconButton>

      <Menu.Root>
        <Menu.Trigger
          aria-label={`${title}, choose a month`}
          disabled={months === undefined}
          className="inline-flex h-9 min-w-40 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-slate-900 outline-none hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-brand-balance disabled:cursor-default dark:text-white dark:hover:bg-slate-800/50"
        >
          {title}
          <ChevronDown size={14} aria-hidden="true" className="text-slate-400" />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner className="z-50 outline-none" sideOffset={8}>
            <Menu.Popup className="max-h-72 w-64 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl outline-none dark:border-slate-800 dark:bg-slate-900">
              <Menu.RadioGroup
                // With something else shown, choosing the same month brings it back.
                value={instead === undefined ? selected : ''}
                onValueChange={(month: string) => {
                  onSelect(month);
                }}
              >
                {months?.toReversed().map((month) => (
                  <Menu.RadioItem key={month} value={month} closeOnClick className={itemClass}>
                    {monthAndYear(month)}
                  </Menu.RadioItem>
                ))}
              </Menu.RadioGroup>
              <Menu.Separator className="my-2 h-px bg-slate-100 dark:bg-slate-800" />
              <Menu.LinkItem
                closeOnClick
                className={cn(itemClass, 'block font-medium text-brand-balance')}
                render={<Link to="/history/$groupId" params={{ groupId }} search={keepMonth} />}
              >
                See all months
              </Menu.LinkItem>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>

      <IconButton
        aria-label="Next month"
        disabled={next === undefined}
        onClick={() => {
          if (next !== undefined) {
            onSelect(next);
          }
        }}
      >
        <ChevronRight size={18} aria-hidden="true" />
      </IconButton>
    </div>
  );
}
