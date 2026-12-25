// The warning on a Member who saves more, across all Savings Goals, than they have
// left this month. It never stands in the way of a save.
import type { ReactElement } from 'react';
import { Popover } from '@base-ui/react/popover';
import { monthAndYear } from '../../calendar/months.ts';
import { Badge } from '../ui/badge.tsx';

export function OverBalance({
  name,
  month,
}: {
  /** Whose warning it is. */
  name: string;
  /** The current month, whose Remaining Balance it is. */
  month: string;
}): ReactElement {
  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label={`Over Balance: ${name} saves more than their Remaining Balance`}
        className="flex-none cursor-pointer rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-transfer focus-visible:ring-offset-1"
      >
        <Badge tone="transfer" uppercase>
          Over Balance
        </Badge>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          positionMethod="fixed"
          className="z-50"
          sideOffset={4}
          collisionPadding={16}
        >
          <Popover.Popup className="w-64 rounded-2xl border border-slate-200 bg-white p-3 text-xs text-slate-600 shadow-xl outline-none transition-[transform,opacity] duration-150 ease-out data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
            <Popover.Title className="sr-only">Over Balance</Popover.Title>
            What this Member saves across all Savings Goals is more than their Remaining Balance for{' '}
            {monthAndYear(month)}. You can still save.
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
