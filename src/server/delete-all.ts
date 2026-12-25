// "Delete all": empties one Open Period of its Expenses, or of its Transfers.
import { and, eq } from 'drizzle-orm';
import { isMonth } from '../calendar/months.ts';
import { expenses, transfers } from '../database/schema.ts';
import type { Refusal } from '../permissions/change-group.ts';
import { may } from '../permissions/permissions.ts';
import { writeAsMember, type NotWritten } from './month-access.ts';

const tables = { expenses, transfers };

export interface DeleteAll {
  groupId: string;
  /** Its first day, like `2026-03-01`. */
  month: string;
  records: keyof typeof tables;
}

export async function deleteAll(
  headers: Headers,
  { groupId, month, records }: DeleteAll,
): Promise<{ outcome: 'done' } | Refusal | NotWritten> {
  if (!isMonth(month)) {
    throw new Error('A month is written as its first day.');
  }
  const table = tables[records];
  const deleted = await writeAsMember(
    headers,
    { groupId, dates: [month] },
    async (transaction, actor) => {
      if (!may(actor, 'delete-all-records')) {
        return { outcome: 'refused', role: actor.role } as const;
      }
      await transaction
        .delete(table)
        .where(and(eq(table.groupId, groupId), eq(table.month, month)));
      return { outcome: 'done' } as const;
    },
  );
  return deleted;
}
