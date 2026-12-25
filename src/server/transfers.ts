// Recording and deleting Transfers, in any Open Period that has the category and
// counts both Members. A Transfer counts in the month of its date, and nothing
// changes one: a wrong one is deleted and recorded again.
import { and, eq } from 'drizzle-orm';
import { isRealDay } from '../calendar/months.ts';
import { isUuid, type database, type Transaction } from '../database/database.ts';
import { transfers } from '../database/schema.ts';
import { isStorableCents } from '../money/money.ts';
import type { Refusal } from '../permissions/change-group.ts';
import { may, type Actor } from '../permissions/permissions.ts';
import type { NotWritten } from './month-access.ts';
import { writeRecord } from './record-writes.ts';
import { unfit } from './transfer-fit.ts';

export interface TransferInput {
  groupId: string;
  /** The browser chooses a new one, so that trying again can't record it twice. */
  transferId: string;
  categoryId: string;
  giverId: string;
  receiverId: string;
  amountCents: number;
  date: string;
}

type TransferSave =
  | { outcome: 'done' }
  /** It was saved before, with something else than what was sent now. */
  | { outcome: 'recorded'; amountCents: number; date: string }
  /** The Group has no Transfer under this ID. */
  | { outcome: 'deleted' }
  /** See transfer-fit.ts. */
  | NonNullable<Awaited<ReturnType<typeof unfit>>>
  | Refusal
  | NotWritten;

function checked(input: TransferInput): TransferInput {
  const { transferId, categoryId, giverId, receiverId, amountCents, date } = input;
  if (![transferId, categoryId, giverId, receiverId].every((id) => isUuid(id))) {
    throw new Error('A Transfer needs UUIDs for itself, its category and its Members.');
  }
  if (giverId === receiverId || !isRealDay(date)) {
    throw new Error('A Transfer needs two Members and a date.');
  }
  if (!isStorableCents(amountCents) || amountCents === 0) {
    throw new Error('A Transfer is a whole number of cents above 0.');
  }
  return input;
}

/** The Group's Transfer under this ID, which has to be a UUID. */
function looking(groupId: string, transferId: string) {
  return async (reader: Transaction | typeof database) => {
    const found =
      isUuid(groupId) && isUuid(transferId)
        ? await reader
            .select({
              categoryId: transfers.categoryId,
              giverId: transfers.giverId,
              receiverId: transfers.receiverId,
              amountCents: transfers.amountCents,
              date: transfers.date,
            })
            .from(transfers)
            .where(and(eq(transfers.groupId, groupId), eq(transfers.id, transferId)))
        : [];
    return found[0];
  };
}

type Kept = NonNullable<Awaited<ReturnType<ReturnType<typeof looking>>>>;

/** The Members a Transfer is in the name of. */
const namedIn = ({ giverId, receiverId }: { giverId: string; receiverId: string }) => [
  giverId,
  receiverId,
];

/** For a Transfer sent again, because the first answer got lost. */
function again(input: TransferInput, kept: Kept): TransferSave {
  const same =
    input.categoryId === kept.categoryId &&
    input.giverId === kept.giverId &&
    input.receiverId === kept.receiverId &&
    input.amountCents === kept.amountCents &&
    input.date === kept.date;
  return same
    ? { outcome: 'done' }
    : { outcome: 'recorded', amountCents: kept.amountCents, date: kept.date };
}

async function store(
  transaction: Transaction,
  actor: Actor,
  { input, kept }: { input: TransferInput; kept: Kept | undefined },
): Promise<TransferSave> {
  const records = [input, ...(kept === undefined ? [] : [kept])];
  if (!records.every((record) => may(actor, 'record-transfer', namedIn(record)))) {
    return { outcome: 'refused', role: actor.role };
  }
  if (kept !== undefined) {
    return again(input, kept);
  }
  const why = await unfit(transaction, actor, input);
  if (why !== null) {
    return why;
  }
  const { transferId: id, groupId, categoryId, giverId, receiverId, amountCents, date } = input;
  const added = await transaction
    .insert(transfers)
    .values({ id, groupId, categoryId, giverId, receiverId, amountCents, date })
    // The ID is taken by a Transfer elsewhere.
    .onConflictDoNothing()
    .returning({ id: transfers.id });
  return { outcome: added.length > 0 ? 'done' : 'deleted' };
}

export async function createTransfer(headers: Headers, sent: TransferInput): Promise<TransferSave> {
  const input = checked(sent);
  const saved = await writeRecord(headers, {
    groupId: input.groupId,
    dates: [input.date],
    look: looking(input.groupId, input.transferId),
    write: (transaction, actor, kept) => store(transaction, actor, { input, kept }),
  });
  return saved;
}

export async function deleteTransfer(
  headers: Headers,
  { groupId, transferId }: { groupId: string; transferId: string },
): Promise<TransferSave> {
  const deleted = await writeRecord(headers, {
    groupId,
    dates: [],
    look: looking(groupId, transferId),
    write: async (transaction, actor, kept): Promise<TransferSave> => {
      // Gone already, maybe by a try whose answer got lost: that is what was asked.
      if (kept === undefined) {
        return { outcome: 'done' };
      }
      if (!may(actor, 'delete-transfer', namedIn(kept))) {
        return { outcome: 'refused', role: actor.role };
      }
      await transaction
        .delete(transfers)
        .where(and(eq(transfers.groupId, groupId), eq(transfers.id, transferId)));
      return { outcome: 'done' };
    },
  });
  return deleted;
}
