// The Transfers of one month that a current Member sees, a page at a time.
import { and, desc, eq, or } from 'drizzle-orm';
import { isMonth } from '../calendar/months.ts';
import type { Transaction } from '../database/database.ts';
import { periodCategories, periods, transfers } from '../database/schema.ts';
import { may, type Actor, type Role } from '../permissions/permissions.ts';
import { readAsMember } from './month-access.ts';
import { idOrNone, readAll, readPage, recordsPerPage } from './record-pages.ts';
import type { RecordMember } from './record-people.ts';

export interface TransferQuery {
  groupId: string;
  month: string;
  /** Who gives or receives. */
  memberId: string | null;
  categoryId: string | null;
  /** From 1. */
  page: number;
}

interface ListedTransfer {
  id: string;
  amountCents: number;
  date: string;
  category: { id: string; name: string; icon: string | null };
  giver: RecordMember;
  receiver: RecordMember;
  /** Whether the User may delete it. */
  canDelete: boolean;
}

interface TransferPage {
  /** Of the User who is asking. */
  role: Role;
  /** Newest first. */
  transfers: ListedTransfer[];
  /** The one shown, which is the last one for a number past it. */
  page: number;
  pageSize: number;
  /** Every match, on whatever page. */
  count: number;
}

/** Which Transfers the query asks for, in a month. */
function matching(query: TransferQuery) {
  const memberId = idOrNone(query.memberId);
  const categoryId = idOrNone(query.categoryId);
  return and(
    eq(transfers.groupId, query.groupId),
    eq(transfers.month, query.month),
    memberId === null
      ? undefined
      : or(eq(transfers.giverId, memberId), eq(transfers.receiverId, memberId)),
    categoryId === null ? undefined : eq(transfers.categoryId, categoryId),
  );
}

type Wanted = ReturnType<typeof matching>;

/** The rows, newest first, each with what its own month says about it. */
function rowsOf(transaction: Transaction, wanted: Wanted) {
  return transaction
    .select({
      id: transfers.id,
      amountCents: transfers.amountCents,
      date: transfers.date,
      month: transfers.month,
      categoryId: transfers.categoryId,
      categoryName: periodCategories.name,
      icon: periodCategories.icon,
      giverId: transfers.giverId,
      receiverId: transfers.receiverId,
      archivedAt: periods.archivedAt,
    })
    .from(transfers)
    .innerJoin(
      periodCategories,
      and(
        eq(periodCategories.groupId, transfers.groupId),
        eq(periodCategories.month, transfers.month),
        eq(periodCategories.categoryId, transfers.categoryId),
      ),
    )
    .innerJoin(
      periods,
      and(eq(periods.groupId, transfers.groupId), eq(periods.month, transfers.month)),
    )
    .where(wanted)
    .orderBy(desc(transfers.date), desc(transfers.createdAt), desc(transfers.id));
}

/** A row as a list shows it. */
function listed(
  actor: Actor,
  row: Awaited<ReturnType<typeof rowsOf>>[number],
  memberOf: (memberId: string) => RecordMember,
): ListedTransfer {
  return {
    id: row.id,
    amountCents: row.amountCents,
    date: row.date,
    category: { id: row.categoryId, name: row.categoryName, icon: row.icon },
    giver: memberOf(row.giverId),
    receiver: memberOf(row.receiverId),
    canDelete:
      row.archivedAt === null && may(actor, 'delete-transfer', [row.giverId, row.receiverId]),
  };
}

/** Every Transfer of one month, newest first. */
export async function monthTransfers(
  transaction: Transaction,
  actor: Actor,
  { groupId, month }: { groupId: string; month: string },
): Promise<ListedTransfer[]> {
  const wanted = and(eq(transfers.groupId, groupId), eq(transfers.month, month));
  const query = rowsOf(transaction, wanted);
  const { rows, memberOf } = await readAll(transaction, actor, { groupId, month, query });
  return rows.map((row) => listed(actor, row, memberOf));
}

async function read(
  transaction: Transaction,
  actor: Actor,
  query: TransferQuery,
): Promise<TransferPage> {
  const wanted = matching(query);
  const { rows, memberOf, head } = await readPage(transaction, actor, {
    groupId: query.groupId,
    asked: query.page,
    count: await transaction.$count(transfers, wanted),
    rowsAt: (page) =>
      rowsOf(transaction, wanted)
        .limit(recordsPerPage)
        .offset((page - 1) * recordsPerPage),
  });
  return {
    ...head,
    transfers: rows.map((row) => listed(actor, row, (memberId) => memberOf(row.month, memberId))),
  };
}

export function listTransfers(
  headers: Headers,
  query: TransferQuery,
): Promise<TransferPage | null> {
  return readAsMember(headers, query.groupId, (transaction, actor) =>
    isMonth(query.month) ? read(transaction, actor, query) : Promise.resolve(null),
  );
}
