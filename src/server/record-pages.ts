// How lists of records are filtered and cut into pages.
import { isUuid, type Transaction } from '../database/database.ts';
import { roundedUpQuotient } from '../money/money.ts';
import type { Actor } from '../permissions/permissions.ts';
import { recordMembers } from './record-people.ts';

export const recordsPerPage = 25;

/** A filter that can't be an ID is no filter. */
export const idOrNone = (text: string | null): string | null =>
  text !== null && isUuid(text) ? text : null;

/**
 * The page to show for the one asked for: from 1, and the last one for a number
 * past it, as after deleting the only record of a later page.
 */
function pageOf(asked: number, count: number): number {
  const last = Math.max(1, roundedUpQuotient(count, recordsPerPage));
  return Number.isInteger(asked) ? Math.min(Math.max(asked, 1), last) : 1;
}

/** All the records of one month that `query` finds, and a way to name their Members. */
export async function readAll<Row extends { month: string }>(
  transaction: Transaction,
  actor: Actor,
  { groupId, month, query }: { groupId: string; month: string; query: PromiseLike<Row[]> },
) {
  const rows = await query;
  const memberOf = await recordMembers(transaction, {
    groupId,
    months: [month],
    selfId: actor.memberId,
  });
  return { rows, memberOf: (memberId: string) => memberOf(month, memberId) };
}

/**
 * The rows of the page to show of `count` matches, a way to name their Members,
 * and what every list says about itself.
 */
export async function readPage<Row extends { month: string }>(
  transaction: Transaction,
  actor: Actor,
  {
    groupId,
    asked,
    count,
    rowsAt,
  }: {
    groupId: string;
    asked: number;
    count: number;
    rowsAt: (page: number) => Promise<Row[]>;
  },
) {
  const page = pageOf(asked, count);
  const rows = await rowsAt(page);
  const memberOf = await recordMembers(transaction, {
    groupId,
    months: rows.map((row) => row.month),
    selfId: actor.memberId,
  });
  return { rows, memberOf, head: { role: actor.role, page, pageSize: recordsPerPage, count } };
}
