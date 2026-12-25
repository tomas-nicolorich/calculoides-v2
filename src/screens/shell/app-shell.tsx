import type { ReactElement, ReactNode } from 'react';
import type { ShownUser } from './logged-in-user.ts';
import { PhoneTabBar } from './phone-tab-bar.tsx';
import { PhoneTopBar } from './phone-top-bar.tsx';
import { Sidebar } from './sidebar.tsx';
import { useLeaveAfterSignOut } from './signed-out.ts';

/**
 * The frame around every screen of a logged-in User. Desktop and phone parts
 * both render, and CSS picks, so the first frame is already right.
 */
export function AppShell({
  user,
  children,
}: {
  user: ShownUser;
  children: ReactNode;
}): ReactElement {
  useLeaveAfterSignOut();
  return (
    // On paper it is plain blocks, which break across pages, with no menus.
    <div className="flex min-h-dvh bg-slate-50 dark:bg-slate-950 print:block print:min-h-0 print:bg-white">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col print:block">
        <PhoneTopBar />
        <main className="min-w-0 flex-1 pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0 print:pb-0">
          {children}
        </main>
        <PhoneTabBar user={user} />
      </div>
    </div>
  );
}
