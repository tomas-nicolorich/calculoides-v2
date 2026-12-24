import type { ReactElement } from 'react';
import { Avatar } from '../ui/avatar.tsx';
import { Badge } from '../ui/badge.tsx';
import { Card } from '../ui/card.tsx';
import { Skeleton } from '../ui/skeleton.tsx';
import type { MembersPageData } from './queries.ts';

const rowClass =
  'flex items-center gap-3 border-b border-slate-100 py-3 last:border-0 dark:border-slate-800';

export function MemberList({ members }: { members: MembersPageData['members'] }): ReactElement {
  return (
    <Card className="py-3">
      <ul aria-label="Members">
        {members.map((member, index) => (
          <li key={member.id} className={rowClass}>
            {/* The Members come in the order they joined, which gives each their colour. */}
            <span className="flex-none">
              <Avatar name={member.name} colorIndex={index} />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 font-medium text-slate-900 dark:text-white">
                <span className="[overflow-wrap:anywhere]">
                  {member.name}
                  {member.isSelf && ' (you)'}
                </span>
                {member.isOwner && <Badge tone="balance">Owner</Badge>}
              </div>
              <div className="truncate text-sm text-slate-500 dark:text-slate-400">
                {member.email}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Three rows in the shape of the list. */
export function MemberListSkeleton(): ReactElement {
  return (
    <Card className="py-3" aria-hidden="true" data-testid="members-skeleton">
      {[0, 1, 2].map((row) => (
        <div key={row} className={rowClass}>
          <Skeleton className="h-[34px] w-[34px] flex-none rounded-full" />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3.5 w-48" />
          </div>
        </div>
      ))}
    </Card>
  );
}
