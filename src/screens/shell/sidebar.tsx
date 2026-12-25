import type { ReactElement, ReactNode } from 'react';
import { Tooltip } from '@base-ui/react/tooltip';
import { Link } from '@tanstack/react-router';
import type { LinkComponentProps } from '@tanstack/react-router';
import {
  LayoutDashboard,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  User,
  Users,
  UsersRound,
} from 'lucide-react';
import { ThemeToggle } from '../theme/theme-toggle.tsx';
import { Logo } from '../ui/logo.tsx';
import { GroupSwitcher } from './group-switcher.tsx';
import { toggleSidebar } from './sidebar-state.ts';
import { useCurrentGroupId } from './use-current-group.ts';
import { SignOutError, useSignOut } from './use-sign-out.tsx';

const rowClass =
  'flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors rail:justify-center rail:px-0';
const inactiveClass =
  'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800';

/** A menu row. Collapsed, it is its icon, with the label in a tooltip. */
function NavRow({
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

/** The desktop menu. CSS hides it on phones. */
export function Sidebar(): ReactElement {
  const groupId = useCurrentGroupId();
  const { signOut, disabled, failed } = useSignOut();

  return (
    <aside
      data-rail=""
      className="sticky top-0 hidden h-dvh w-[232px] flex-none flex-col overflow-x-hidden border-r border-slate-200 bg-white transition-[width] md:flex dark:border-slate-800 dark:bg-slate-900 rail:w-[68px]"
    >
      <div className="flex h-16 items-center px-4 rail:justify-center rail:px-0">
        <Link
          to="/groups"
          className="flex items-center gap-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-brand-balance"
        >
          <Logo className="h-8 w-8" />
          <span className="text-lg font-bold text-slate-900 dark:text-white rail:sr-only">
            Calculoides
          </span>
        </Link>
      </div>

      <div className="px-2 pt-4">
        <GroupSwitcher />
      </div>

      <nav aria-label="Primary" className="flex flex-1 flex-col gap-1 overflow-y-auto px-2 py-4">
        {groupId !== null && (
          <NavRow
            link={{ to: '/dashboard/$groupId', params: { groupId } }}
            label="Dashboard"
            icon={<LayoutDashboard size={20} aria-hidden="true" />}
            activeClass="bg-brand-balance/10 text-blue-700 dark:text-blue-400"
          />
        )}
        {groupId !== null && (
          <NavRow
            link={{ to: '/members/$groupId', params: { groupId } }}
            label="Members"
            icon={<UsersRound size={20} aria-hidden="true" />}
            activeClass="bg-brand-balance/10 text-blue-700 dark:text-blue-400"
          />
        )}
        <NavRow
          link={{ to: '/groups' }}
          label="Groups"
          icon={<Users size={20} aria-hidden="true" />}
          activeClass="bg-brand-category/10 text-violet-600 dark:text-violet-400"
        />
        <NavRow
          link={{ to: '/profile' }}
          label="Profile"
          icon={<User size={20} aria-hidden="true" />}
          activeClass="bg-brand-balance/10 text-blue-700 dark:text-blue-400"
        />
      </nav>

      <div className="flex flex-col gap-1 border-t border-slate-100 px-2 py-3 dark:border-slate-800">
        <ThemeToggle />
        <button
          type="button"
          onClick={toggleSidebar}
          className="flex items-center gap-3 rounded-xl p-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer rail:justify-center"
        >
          <PanelLeftClose size={18} aria-hidden="true" className="rail:hidden" />
          <PanelLeftOpen size={18} aria-hidden="true" className="hidden rail:block" />
          {/* One of the two names the button. */}
          <span className="rail:hidden">
            Collapse<span className="sr-only"> sidebar</span>
          </span>
          <span className="hidden rail:block rail:sr-only">Expand sidebar</span>
        </button>
        <button
          type="button"
          onClick={signOut}
          disabled={disabled}
          className="flex items-center gap-3 rounded-xl p-2 text-sm font-medium text-slate-600 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-slate-300 dark:hover:bg-red-900/20 cursor-pointer rail:justify-center"
        >
          <LogOut size={18} aria-hidden="true" />
          <span className="rail:sr-only">Sign Out</span>
        </button>
        <SignOutError failed={failed} className="px-2" />
      </div>
    </aside>
  );
}
