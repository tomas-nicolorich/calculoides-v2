// What database tests of Transfers share. Import it only from them: it loads the
// app, which reads its settings on import. Their Group is the one of
// expenses.ts: Rent is €1,000, so Olga's quota is €750 and Mel's €250.
import { randomUUID } from 'node:crypto';
import { listTransfers, type TransferQuery } from '../src/server/transfer-list.ts';
import type { openFlat } from './expenses.ts';
import { quotasOf } from './rent-flat.ts';

type Flat = Awaited<ReturnType<typeof openFlat>>;

/**
 * The Transfers page as a Member gets it: the Owner's, for April and unfiltered,
 * unless a test says otherwise.
 */
export async function transfersPage(
  { groupId, people }: Flat,
  query: Partial<TransferQuery> = {},
  asking: 'Owner' | 'Member' = 'Owner',
) {
  const page = await listTransfers(people[asking].headers, {
    groupId,
    month: '2026-04-01',
    memberId: null,
    categoryId: null,
    page: 1,
    ...query,
  });
  if (page === null) {
    throw new Error('A Member gets the page.');
  }
  return page;
}

/** What the dialog sends for a new Transfer of €100 from Olga to Mel, unless a test says otherwise. */
export function move({ groupId, olga, mel, rent }: Flat) {
  return {
    groupId,
    transferId: randomUUID(),
    categoryId: rent,
    giverId: olga,
    receiverId: mel,
    amountCents: 10_000,
    date: '2026-04-10',
  };
}

/** April's quotas in cents, of Olga and of Mel. */
export async function aprilQuotas({ groupId, olga, mel }: Flat) {
  const [ofOlga, ofMel] = await Promise.all([quotasOf(groupId, olga), quotasOf(groupId, mel)]);
  return [ofOlga.at(-1)?.[1], ofMel.at(-1)?.[1]];
}
