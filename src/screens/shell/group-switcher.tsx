import type { ReactElement } from 'react';
import { Menu } from '@base-ui/react/menu';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from '@tanstack/react-router';
import { ChevronsUpDown, RefreshCw } from 'lucide-react';
import { myGroupsQuery } from '../groups/queries.ts';
import { keepMonth } from '../month/month-search.ts';
import { Skeleton } from '../ui/skeleton.tsx';

const itemClass =
  'flex items-center rounded-xl p-3 text-sm font-medium outline-none transition-colors hover:bg-slate-50 data-highlighted:bg-slate-50 dark:hover:bg-slate-800 dark:data-highlighted:bg-slate-800';
const groupColour = 'text-slate-700 dark:text-slate-200';

/**
 * Stands in for the switcher when the Groups didn't load. A polite `<output>`,
 * because a screen that lists Groups already raises the alarm.
 */
function SwitcherError({ onRetry }: { onRetry: () => void }): ReactElement {
  return (
    <output className="flex items-center gap-2 px-3 py-2 text-xs text-brand-expense rail:justify-center rail:px-0">
      <span className="min-w-0 flex-1 rail:sr-only">Couldn&apos;t load your Groups.</span>
      <button
        type="button"
        onClick={onRetry}
        className="shrink-0 font-semibold text-brand-balance hover:underline focus-visible:ring-2 focus-visible:ring-brand-balance cursor-pointer"
      >
        {/* The collapsed sidebar has room for an icon only. */}
        <RefreshCw size={18} aria-hidden="true" className="hidden rail:block" />
        <span className="rail:sr-only">Retry</span>
      </button>
    </output>
  );
}

/** The section a chosen Group opens at, from the one on screen. */
function sectionFrom({ groupId, month }: { groupId?: string; month?: string }) {
  if (groupId === undefined) {
    return '/dashboard/$groupId';
  }
  // A month's page is about one Group, so the other Group gets its History list.
  // Elsewhere inside a Group, `.` is the same section for the chosen one.
  return month === undefined ? '.' : '/history/$groupId';
}

/** Lists the User's Groups. Choosing one keeps the section on screen. */
export function GroupSwitcher(): ReactElement {
  const { data: groups, isError, refetch } = useQuery(myGroupsQuery);
  const { groupId, month } = useParams({ strict: false });
  const active = groups?.find((group) => group.id === groupId);
  const noneLabel = groups?.length === 0 ? 'No groups yet' : 'Select a group';

  // Older Groups stay listed after a failed reload.
  if (groups === undefined && isError) {
    return <SwitcherError onRetry={() => void refetch()} />;
  }

  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label="Switch group"
        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-700 dark:text-slate-200 outline-none transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:ring-2 focus-visible:ring-brand-balance cursor-pointer rail:justify-center rail:px-0"
      >
        <ChevronsUpDown size={18} aria-hidden="true" className="shrink-0 text-brand-balance" />
        <span className="min-w-0 flex-1 truncate rail:hidden">
          {groups === undefined ? <Skeleton className="h-4 w-24" /> : (active?.name ?? noneLabel)}
        </span>
      </Menu.Trigger>

      <Menu.Portal>
        <Menu.Positioner className="z-50 outline-none" sideOffset={8}>
          <Menu.Popup className="w-64 max-h-(--available-height) overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2 shadow-2xl outline-none">
            {groups?.length === 0 && (
              <p className="px-3 pt-3 text-sm text-slate-500 dark:text-slate-400">
                You are not part of any groups yet.
              </p>
            )}
            {groups?.length === 0 ? (
              <Menu.LinkItem
                closeOnClick
                className={`${itemClass} text-brand-balance`}
                render={<Link to="/groups" />}
              >
                Browse groups
              </Menu.LinkItem>
            ) : (
              groups?.map((group) => (
                <Menu.LinkItem
                  key={group.id}
                  closeOnClick
                  className={`${itemClass} ${groupColour}`}
                  render={
                    <Link
                      to={sectionFrom({ groupId, month })}
                      params={{ groupId: group.id }}
                      // The month stays, for a Group that has it.
                      search={keepMonth}
                    />
                  }
                >
                  <span className="truncate">{group.name}</span>
                </Menu.LinkItem>
              ))
            )}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
