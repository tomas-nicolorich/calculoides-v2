// What the History list loads. The key is under the Group's, so that a save and
// the Reload button load it again.
import { queryOptions } from '@tanstack/react-query';
import { fetchHistory } from '../../server/history.functions.ts';
import { groupsKey } from '../groups/queries.ts';

export type HistoryMonth = NonNullable<Awaited<ReturnType<typeof fetchHistory>>>[number];

export function historyQuery(groupId: string) {
  return queryOptions({
    queryKey: [...groupsKey, groupId, 'history'],
    queryFn: () => fetchHistory({ data: { groupId } }),
  });
}
