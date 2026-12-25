// What screens load about Transfers. The key is under the Group's, so that a save
// and the Reload button load it again, and it holds everything that was asked
// for, so that one month's Transfers never show under another's name.
import { queryOptions } from '@tanstack/react-query';
import { fetchTransfers } from '../../server/transfers.functions.ts';
import { groupsKey } from '../groups/queries.ts';

export type TransferPage = NonNullable<Awaited<ReturnType<typeof fetchTransfers>>>;
export type ListedTransfer = TransferPage['transfers'][number];

interface Asked {
  month: string;
  memberId: string | null;
  categoryId: string | null;
  page: number;
}

export function transfersQuery(groupId: string, { month, memberId, categoryId, page }: Asked) {
  const asked = { month, memberId, categoryId, page };
  return queryOptions({
    queryKey: [...groupsKey, groupId, 'transfers', asked],
    queryFn: () => fetchTransfers({ data: { groupId, ...asked } }),
  });
}

/** The first page of a month, unfiltered: the dashboard takes the latest from it. */
export function monthTransfersQuery(groupId: string, month: string) {
  return transfersQuery(groupId, { month, memberId: null, categoryId: null, page: 1 });
}
