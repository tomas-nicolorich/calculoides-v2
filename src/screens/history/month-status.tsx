// Where a month stands, in the History list and on its page. An archived month
// has no badge of its own yet.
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
    return null;
  }
  if (hasRecords) {
    return <Badge tone="transfer">To archive</Badge>;
  }
  return <span className="text-xs text-slate-400 dark:text-slate-500">No records</span>;
}
