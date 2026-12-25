import type { ReactElement, ReactNode } from 'react';
import { Tooltip } from '@base-ui/react/tooltip';
import { Link } from '@tanstack/react-router';
import type { LinkComponentProps } from '@tanstack/react-router';

const rowClass =
  'flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors rail:justify-center rail:px-0';
const inactiveClass =
  'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800';

/** The colour of the row of a Group's screen, while it is open. */
export const activeBalance = 'bg-brand-balance/10 text-blue-700 dark:text-blue-400';

/** A menu row of the sidebar. Collapsed, it is its icon, with the label in a tooltip. */
export function NavRow({
  link,
  label,
  icon,
  activeClass,
}: {
  link: LinkComponentProps;
  label: string;
  icon: ReactNode;
  activeClass: string;
}): ReactElement {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger
        render={
          <Link
            {...link}
            className={rowClass}
            activeProps={{ className: activeClass }}
            inactiveProps={{ className: inactiveClass }}
          />
        }
      >
        {icon}
        <span className="rail:sr-only">{label}</span>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Positioner side="right" sideOffset={8} data-rail="">
          <Tooltip.Popup className="hidden rounded-lg bg-slate-900 px-2 py-1 text-xs text-white shadow-lg dark:bg-slate-700 rail:block">
            {label}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
