import type { ReactElement } from 'react';
import { Link } from '@tanstack/react-router';
import { ChevronRight, Users } from 'lucide-react';
import { formatMoney, formatMoneyCompact } from '../../money/money.ts';
import type { fetchMyGroups } from '../../server/groups.functions.ts';
import { Avatar, AvatarGroup } from '../ui/avatar.tsx';
import { Button } from '../ui/button.tsx';
import { Card } from '../ui/card.tsx';
import { Skeleton } from '../ui/skeleton.tsx';

type GroupSummary = Awaited<ReturnType<typeof fetchMyGroups>>[number];

const cardLayout = 'flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between sm:gap-4';

function GroupCard({ group }: { group: GroupSummary }): ReactElement {
  const count = group.members.length;
  return (
    <Link
      to="/dashboard/$groupId"
      params={{ groupId: group.id }}
      className="block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-balance"
    >
      <Card hover className={`${cardLayout} hover:-translate-y-0.5 hover:border-brand-balance/50`}>
        <div className="flex min-w-0 items-center gap-4">
          <span className="grid h-[52px] w-[52px] flex-none place-items-center rounded-2xl bg-brand-balance/10 text-brand-balance">
            <Users size={24} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white [overflow-wrap:anywhere]">
              {group.name}
            </h2>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
              <span className="capitalize">{group.role}</span>
              <span className="h-[3px] w-[3px] rounded-full bg-slate-300 dark:bg-slate-600" />
              <span>
                {count} {count === 1 ? 'member' : 'members'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-none items-center justify-between gap-4 sm:justify-end">
          <div className="text-right">
            <div className="text-[0.625rem] uppercase tracking-[0.12em] text-slate-400">
              Group Income
            </div>
            <div
              className="font-mono text-sm font-semibold tabular-nums text-slate-600 dark:text-slate-300"
              title={formatMoney(group.totalIncomeCents)}
            >
              {formatMoneyCompact(group.totalIncomeCents)}
            </div>
          </div>
          <AvatarGroup max={3}>
            {group.members.map((member, index) => (
              <Avatar key={member.id} name={member.name} colorIndex={index} />
            ))}
          </AvatarGroup>
          <ChevronRight
            size={20}
            aria-hidden="true"
            className="ml-auto text-slate-300 dark:text-slate-600 sm:ml-0"
          />
        </div>
      </Card>
    </Link>
  );
}

/** The User's Groups as cards, or the offer to create the first one. */
export function GroupList({
  groups,
  onCreate,
}: {
  groups: GroupSummary[];
  onCreate: () => void;
}): ReactElement {
  if (groups.length === 0) {
    return (
      <Card className="py-12 text-center">
        <p className="text-slate-500 dark:text-slate-400 mb-6">
          You are not part of any groups yet.
        </p>
        <Button variant="cta" onClick={onCreate}>
          Create your first group
        </Button>
      </Card>
    );
  }
  return (
    <ul className="flex flex-col gap-4">
      {groups.map((group) => (
        <li key={group.id}>
          <GroupCard group={group} />
        </li>
      ))}
    </ul>
  );
}

/** Three rows in the shape of the cards. */
export function GroupListSkeleton(): ReactElement {
  return (
    <div className="flex flex-col gap-4" aria-hidden="true" data-testid="groups-skeleton">
      {[0, 1, 2].map((row) => (
        <Card key={row} className={cardLayout}>
          <div className="flex items-center gap-4">
            <Skeleton className="h-[52px] w-[52px] flex-none rounded-2xl" />
            <div className="flex flex-col gap-2">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-3.5 w-28" />
            </div>
          </div>
          <div className="flex items-center justify-between gap-4 sm:justify-end">
            <div className="flex flex-col items-end gap-2">
              <Skeleton className="h-2.5 w-20" />
              <Skeleton className="h-4 w-16" />
            </div>
            <Skeleton className="h-[34px] w-[34px] rounded-full" />
          </div>
        </Card>
      ))}
    </div>
  );
}
