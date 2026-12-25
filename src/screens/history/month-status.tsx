// Where a month stands, in the History list and on its page.
import type { ReactElement } from 'react';
import { Badge } from '../ui/badge.tsx';

export function MonthStatus({
  isCurrent,
  isArchived,
  hasRecords,
}: {
  isCurrent: boolean;
  isArchived: boolean;
  hasRecords: boolean;
}): ReactElement | null {
  if (isCurrent) {
    return <Badge tone="balance">Current</Badge>;
  }
  if (isArchived) {
    return <Badge>Archived</Badge>;
  }
  if (hasRecords) {
    return <Badge tone="transfer">To archive</Badge>;
  }
  return <span className="text-xs text-slate-400 dark:text-slate-500">No records</span>;
}
