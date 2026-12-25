// Archiving a month that has ended, and undoing it: both for the Owner.
import { isMonth } from '../calendar/months.ts';
import { currentMonth } from '../calendar/today.ts';
import { archivePeriod, reopenPeriod } from '../periods/archive.ts';
import type { Refusal } from '../permissions/change-group.ts';
import { may } from '../permissions/permissions.ts';
import {
  writeAsMember,
  writeToArchiveAsMember,
  type NotUndone,
  type NotWritten,
} from './month-access.ts';

interface Chosen {
  groupId: string;
  /** Its first day, like `2026-03-01`. */
  month: string;
}

type Archived =
  | { outcome: 'done' }
  /** The month is still running. */
  | { outcome: 'not-ended'; month: string }
  | Refusal
  | NotWritten;

function monthOfRequest({ month }: Chosen): string {
  if (!isMonth(month)) {
    throw new Error('A month is written like 2026-03-01.');
  }
  return month;
}

/**
 * Closes one month, with the figures it has at this moment. An archived month
 * answers `archived`.
 */
export async function archiveMonth(headers: Headers, chosen: Chosen): Promise<Archived> {
  const month = monthOfRequest(chosen);
  const { groupId } = chosen;
  const dates: [string] = [month];
  const closed = await writeAsMember(headers, { groupId, dates }, async (transaction, actor) => {
    if (!may(actor, 'archive-month')) {
      return { outcome: 'refused', role: actor.role } as const;
    }
    if (month >= currentMonth()) {
      return { outcome: 'not-ended', month } as const;
    }
    await archivePeriod(transaction, groupId, month);
    return { outcome: 'done' } as const;
  });
  return closed;
}

/**
 * Deletes what the Archive saved, so that the month is an Open Period again. An
 * Open Period answers `not-archived`.
 */
export async function undoArchive(
  headers: Headers,
  chosen: Chosen,
): Promise<{ outcome: 'done' } | Refusal | NotUndone> {
  const month = monthOfRequest(chosen);
  const { groupId } = chosen;
  const asked = { groupId, month };
  const opened = await writeToArchiveAsMember(headers, asked, async (transaction, actor) => {
    if (!may(actor, 'undo-archive')) {
      return { outcome: 'refused', role: actor.role } as const;
    }
    await reopenPeriod(transaction, groupId, month);
    return { outcome: 'done' } as const;
  });
  return opened;
}
