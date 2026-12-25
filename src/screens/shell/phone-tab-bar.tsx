import { useState } from 'react';
import type { ReactElement } from 'react';
import { Link, useMatchRoute } from '@tanstack/react-router';
import {
  Ellipsis,
  History,
  LayoutDashboard,
  LogOut,
  PiggyBank,
  Receipt,
  User,
  Users,
  UsersRound,
} from 'lucide-react';
import { keepMonth } from '../month/month-search.ts';
import { ThemeToggle } from '../theme/theme-toggle.tsx';
import { ResponsiveDialog } from '../ui/responsive-dialog.tsx';
import type { ShownUser } from './logged-in-user.ts';
import { useCurrentGroupId } from './use-current-group.ts';
import { SignOutError, useSignOut } from './use-sign-out.tsx';

const tabClass = 'flex flex-1 flex-col items-center gap-1 py-2 text-xs font-medium cursor-pointer';
const activeTab = { className: 'text-brand-balance' };
const inactiveTab = { className: 'text-slate-500 dark:text-slate-400' };
const sheetRow =
  'flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer';

function MoreSheet({
  user,
  open,
  groupId,
  onClose,
}: {
  user: ShownUser;
  open: boolean;
  /** The Group the User is inside, if any. */
  groupId: string | null;
  onClose: () => void;
}): ReactElement {
  const { signOut, disabled, failed } = useSignOut();

  return (
    <ResponsiveDialog open={open} onOpenChange={onClose} title="More">
      {groupId !== null && (
        <>
          <Link to="/members/$groupId" params={{ groupId }} className={sheetRow} onClick={onClose}>
            <UsersRound size={20} aria-hidden="true" />
            Members
          </Link>
          <Link to="/groups" className={sheetRow} onClick={onClose}>
            <Users size={20} aria-hidden="true" />
            Groups
          </Link>
          <div className="my-2 h-px bg-slate-100 dark:bg-slate-800" />
        </>
      )}
      <p className="px-3 py-2 text-xs text-slate-500 dark:text-slate-400 [overflow-wrap:anywhere]">
        {user.name} · {user.email}
      </p>
      <Link to="/profile" className={sheetRow} onClick={onClose}>
        <User size={20} aria-hidden="true" />
        Profile
      </Link>
      <ThemeToggle className="px-3 py-3" />
      <button type="button" className={sheetRow} disabled={disabled} onClick={signOut}>
        <LogOut size={20} aria-hidden="true" />
        Sign Out
      </button>
      <SignOutError failed={failed} className="px-3" />
    </ResponsiveDialog>
  );
}

/** The phone menu: the tabs of the screens that exist, then More. CSS hides it on desktop. */
export function PhoneTabBar({ user }: { user: ShownUser }): ReactElement {
  const groupId = useCurrentGroupId();
  const [open, setOpen] = useState(false);
  const matchRoute = useMatchRoute();
  // Profile is reached through More, so More is the tab that stands for it.
  const onProfile = matchRoute({ to: '/profile' }) !== false;
  // Records links to Expenses, and stands for Transfers too.
  const onTransfers = matchRoute({ to: '/transfers/$groupId' }) !== false;

  return (
    <>
      <nav
        aria-label="Tabs"
        className="fixed inset-x-0 bottom-0 z-40 flex items-stretch border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden dark:border-slate-800 dark:bg-slate-900/95 print:hidden"
      >
        {groupId === null ? (
          <Link
            to="/groups"
            className={tabClass}
            activeProps={activeTab}
            inactiveProps={inactiveTab}
          >
            <Users size={20} aria-hidden="true" />
            Groups
          </Link>
        ) : (
          <Link
            to="/dashboard/$groupId"
            params={{ groupId }}
            search={keepMonth}
            className={tabClass}
            activeProps={activeTab}
            inactiveProps={inactiveTab}
          >
            <LayoutDashboard size={20} aria-hidden="true" />
            Dashboard
          </Link>
        )}
        {groupId !== null && (
          <Link
            to="/expenses/$groupId"
            params={{ groupId }}
            search={keepMonth}
            className={tabClass}
            activeProps={activeTab}
            inactiveProps={
              onTransfers ? { ...activeTab, 'aria-current': 'page' as const } : inactiveTab
            }
          >
            <Receipt size={20} aria-hidden="true" />
            Records
          </Link>
        )}
        {groupId !== null && (
          <Link
            to="/savings/$groupId"
            params={{ groupId }}
            search={keepMonth}
            className={tabClass}
            activeProps={activeTab}
            inactiveProps={inactiveTab}
          >
            <PiggyBank size={20} aria-hidden="true" />
            Savings
          </Link>
        )}
        {groupId !== null && (
          <Link
            to="/history/$groupId"
            params={{ groupId }}
            search={keepMonth}
            className={tabClass}
            activeProps={activeTab}
            inactiveProps={inactiveTab}
          >
            <History size={20} aria-hidden="true" />
            History
          </Link>
        )}
        <button
          type="button"
          aria-haspopup="dialog"
          aria-current={onProfile ? 'page' : undefined}
          className={`${tabClass} ${(onProfile ? activeTab : inactiveTab).className}`}
          onClick={() => {
            setOpen(true);
          }}
        >
          <Ellipsis size={20} aria-hidden="true" />
          More
        </button>
      </nav>
      <MoreSheet
        user={user}
        open={open}
        groupId={groupId}
        onClose={() => {
          setOpen(false);
        }}
      />
    </>
  );
}
