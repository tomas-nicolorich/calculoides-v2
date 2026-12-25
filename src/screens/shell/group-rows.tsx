// The sidebar's rows for the screens of the Group the User is inside.
import type { ReactElement } from 'react';
import {
  ArrowLeftRight,
  History,
  LayoutDashboard,
  PiggyBank,
  Receipt,
  UsersRound,
} from 'lucide-react';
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
        link={{ to: '/expenses/$groupId', params: { groupId }, search: keepMonth }}
        label="Expenses"
        icon={<Receipt size={20} aria-hidden="true" />}
        activeClass="bg-brand-expense/10 text-red-700 dark:text-red-400"
      />
      <NavRow
        link={{ to: '/transfers/$groupId', params: { groupId }, search: keepMonth }}
        label="Transfers"
        icon={<ArrowLeftRight size={20} aria-hidden="true" />}
        activeClass="bg-brand-transfer/10 text-amber-700 dark:text-amber-400"
      />
      <NavRow
        link={{ to: '/savings/$groupId', params: { groupId }, search: keepMonth }}
        label="Savings"
        icon={<PiggyBank size={20} aria-hidden="true" />}
        activeClass="bg-brand-income/10 text-emerald-700 dark:text-emerald-400"
      />
      <NavRow
        link={{ to: '/history/$groupId', params: { groupId }, search: keepMonth }}
        label="History"
        icon={<History size={20} aria-hidden="true" />}
        activeClass="bg-brand-category/10 text-violet-700 dark:text-violet-400"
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
