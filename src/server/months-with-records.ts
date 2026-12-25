// Which of a Group's months have an Expense or a Transfer. A screen says "To
// archive" or "No records" by it.
import { eq } from 'drizzle-orm';
import type { database, Transaction } from '../database/database.ts';
import { expenses, transfers } from '../database/schema.ts';

export async function monthsWithRecords(
  connection: typeof database | Transaction,
  groupId: string,
): Promise<Set<string>> {
  const rows = await connection
    .select({ month: expenses.month })
    .from(expenses)
    .where(eq(expenses.groupId, groupId))
    .union(
      connection
        .select({ month: transfers.month })
        .from(transfers)
        .where(eq(transfers.groupId, groupId)),
    );
  return new Set(rows.map((row) => row.month));
}
