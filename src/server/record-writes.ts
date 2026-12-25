// What every write to a record shares, for Expenses and Transfers alike. A record
// counts in the month of its date, so a change holds the month it was in as well
// as the one it moves to.
import { monthOf } from '../calendar/months.ts';
import { today } from '../calendar/today.ts';
import { database, type Transaction } from '../database/database.ts';
import type { Refusal } from '../permissions/change-group.ts';
import type { Actor } from '../permissions/permissions.ts';
import { writeAsMember, type NotWritten } from './month-access.ts';

interface RecordWrite<Kept, Result> {
  groupId: string;
  /** The dates the change sends, if it sends any. */
  dates: string[];
  /** Finds the record as it is, inside a transaction or outside one. */
  look: (reader: Transaction | typeof database) => Promise<Kept | undefined>;
  /** `kept` is the record, or `undefined` if there is none. */
  write: (transaction: Transaction, actor: Actor, kept: Kept | undefined) => Promise<Result>;
}

/**
 * `writeAsMember` on the months of the record and of the dates sent. The record
 * is looked up before the locks to learn its month, and again inside them: if
 * another write moved it to another month in between, this starts over.
 */
export async function writeRecord<Kept extends { date: string }, Result>(
  headers: Headers,
  change: RecordWrite<Kept, Result>,
): Promise<Result | Refusal | NotWritten> {
  const { groupId, dates, look, write } = change;
  const before = await look(database);
  // Without a record or a date, there is nothing to hold but this month.
  const [first = today(), ...rest] = before === undefined ? dates : [...dates, before.date];
  const held = new Set([first, ...rest].map((date) => monthOf(date)));

  const written = await writeAsMember(
    headers,
    { groupId, dates: [first, ...rest] },
    async (transaction, actor) => {
      const kept = await look(transaction);
      return kept !== undefined && !held.has(monthOf(kept.date))
        ? ({ moved: true } as const)
        : ({ moved: false, result: await write(transaction, actor, kept) } as const);
    },
  );
  if ('outcome' in written) {
    return written;
  }
  return written.moved ? writeRecord(headers, change) : written.result;
}
