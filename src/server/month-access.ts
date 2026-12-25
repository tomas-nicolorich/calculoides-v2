// The two ways into a Group's months, both for a current Member only: reading
// them, and writing to them. Server functions about a month go through these.
import { currentMonth } from '../calendar/today.ts';
import { database, isUuid, type Transaction } from '../database/database.ts';
import { createMissingPeriods } from '../periods/create.ts';
import { writeToArchivedPeriod, writeToPeriods } from '../periods/write.ts';
import { actorIn, type Refusal } from '../permissions/change-group.ts';
import { may, type Actor } from '../permissions/permissions.ts';
import { signedInUserId } from './groups.ts';

/**
 * Runs `read` on one state of the Group, after creating the missing months.
 * Nothing for someone who isn't a Member of it.
 */
export async function readAsMember<Result>(
  headers: Headers,
  groupId: string,
  read: (transaction: Transaction, actor: Actor) => Promise<Result>,
): Promise<Result | null> {
  const userId = await signedInUserId(headers);
  if (!isUuid(groupId)) {
    return null;
  }
  await createMissingPeriods([groupId]);
  return database.transaction(
    async (transaction) => {
      const actor = await actorIn(transaction, groupId, userId);
      return actor !== null && may(actor, 'see-months') ? read(transaction, actor) : null;
    },
    // One state of the Group, although it takes several queries to read.
    { isolationLevel: 'repeatable read' },
  );
}

/** A Budget Category of a Group, in one month. */
export interface CategoryInMonth {
  groupId: string;
  /** Like `2026-03-01`. */
  month: string;
  categoryId: string;
}

/** Nothing was written, because of `month`. See periods/write.ts. */
export interface NotWritten {
  outcome: 'archived' | 'missing' | 'future';
  month: string;
}

/** Nothing was written, because `month` is over: see `ifEnded`. */
export interface Ended {
  outcome: 'ended';
  month: string;
}

/**
 * For a change from the Current Period on, whose form names the month it had on
 * screen. Ask inside the write, where the months are held: that month can end
 * while the change waits for them. A departure counts from when it was asked for
 * instead, so it gives the month it was then as `current`.
 */
export function ifEnded(month: string, current: string = currentMonth()): Ended | null {
  return month === current ? null : { outcome: 'ended', month };
}

const notInGroup: Refusal = { outcome: 'refused', role: null };

/**
 * One of the writes of periods/write.ts, for a current Member only, who is looked
 * up inside it: they may have left, or stopped being the Owner, while it waited.
 */
async function asMember<Result, Unwritten extends { outcome: string }>(
  headers: Headers,
  groupId: string,
  {
    hold,
    write,
  }: {
    hold: (
      inside: (transaction: Transaction) => Promise<Result | Refusal>,
    ) => Promise<{ outcome: 'written'; result: Result | Refusal } | Unwritten>;
    write: (transaction: Transaction, actor: Actor) => Promise<Result>;
  },
): Promise<Result | Refusal | Unwritten> {
  const userId = await signedInUserId(headers);
  if (!isUuid(groupId)) {
    return notInGroup;
  }
  const written = await hold(async (transaction) => {
    const actor = await actorIn(transaction, groupId, userId);
    return actor === null ? notInGroup : write(transaction, actor);
  });
  if ('result' in written) {
    return written.result;
  }
  // A deleted Group has no months either, and the User is no longer in it.
  return (await actorIn(database, groupId, userId)) === null ? notInGroup : written;
}

/**
 * `writeToPeriods` for a current Member. `write` asks the permissions module what
 * they may do, and returns a `Refusal` if they may not.
 */
export function writeAsMember<Result>(
  headers: Headers,
  {
    groupId,
    dates,
    holdsEveryMonth,
  }: { groupId: string; dates: [string, ...string[]]; holdsEveryMonth?: boolean },
  write: (transaction: Transaction, actor: Actor) => Promise<Result>,
): Promise<Result | Refusal | NotWritten> {
  return asMember(headers, groupId, {
    hold: (inside) => writeToPeriods(groupId, dates, inside, { holdsEveryMonth }),
    write,
  });
}

/** Nothing was undone, because of `month`. See periods/write.ts. */
export type NotUndone =
  | { outcome: 'not-archived'; month: string }
  | { outcome: 'missing' | 'future'; month: string };

/** `writeAsMember` for an archived month: `writeToArchivedPeriod`. */
export function writeToArchiveAsMember<Result>(
  headers: Headers,
  { groupId, month }: { groupId: string; month: string },
  write: (transaction: Transaction, actor: Actor) => Promise<Result>,
): Promise<Result | Refusal | NotUndone> {
  return asMember(headers, groupId, {
    hold: (inside) => writeToArchivedPeriod(groupId, month, inside),
    write,
  });
}
