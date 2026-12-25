// The sidebar's rows for the screens of the Group the User is inside.
import type { ReactElement } from 'react';
import { LayoutDashboard, UsersRound } from 'lucide-react';
import { keepMonth } from '../month/month-search.ts';
import { activeBalance, NavRow } from './nav-row.tsx';
import { useCurrentGroupId } from './use-current-group.ts';

export function GroupRows(): ReactElement | null {
  const groupId = useCurrentGroupId();
  if (groupId === null) {
    return null;
  }
  return (
    <>
      <NavRow
        link={{ to: '/dashboard/$groupId', params: { groupId }, search: keepMonth }}
        label="Dashboard"
        icon={<LayoutDashboard size={20} aria-hidden="true" />}
        activeClass={activeBalance}
      />
      <NavRow
        link={{ to: '/members/$groupId', params: { groupId } }}
        label="Members"
        icon={<UsersRound size={20} aria-hidden="true" />}
        activeClass={activeBalance}
      />
    </>
  );
}
