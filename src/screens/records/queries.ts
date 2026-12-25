// What the lists of records load together. Their keys are under the Group's, so
// that a save and the Reload button load them again. A list's own query goes
// beside its screen, keyed by the Group, month, filters and page.
import { queryOptions } from '@tanstack/react-query';
import { fetchRecordChoices } from '../../server/records.functions.ts';
import { groupsKey } from '../groups/queries.ts';

/** What the Member and category filters offer. `month` is `null` across months. */
export function recordChoicesQuery(groupId: string, month: string | null) {
  return queryOptions({
    queryKey: [...groupsKey, groupId, 'record-choices', month],
    queryFn: () => fetchRecordChoices({ data: { groupId, month } }),
  });
}
