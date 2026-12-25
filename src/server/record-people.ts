// The Members a list of records names, as the month of each record counts them.
import type { Transaction } from '../database/database.ts';
import { membersIn } from '../periods/read.ts';

export interface RecordMember {
  id: string;
  name: string;
  /** Their position among the month's Members, which gives their colour. */
  colorIndex: number;
  isFormer: boolean;
  /** The User who is asking. */
  isSelf: boolean;
}

/** Finds a Member of one of these months, for the Member who is asking. */
export async function recordMembers(
  transaction: Transaction,
  { groupId, months, selfId }: { groupId: string; months: string[]; selfId: string },
): Promise<(month: string, memberId: string) => RecordMember> {
  const byMonth = new Map<string, Map<string, RecordMember>>();
  for (const month of new Set(months)) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- one connection runs one query at a time
    const members = await membersIn(transaction, groupId, month);
    byMonth.set(
      month,
      new Map(
        members.map(({ id, name, isFormer }, colorIndex) => [
          id,
          { id, name, colorIndex, isFormer, isSelf: id === selfId },
        ]),
      ),
    );
  }
  return (month, memberId) => {
    const member = byMonth.get(month)?.get(memberId);
    if (member === undefined) {
      // The database keeps a record to its month's Members.
      throw new Error('A record names a Member its month does not count.');
    }
    return member;
  };
}
