// The rows of the permissions table that are about records, each in the current
// month, in a past Open Period and in an archived month, for
// src/server/permissions-expense.db.test.ts and permissions-transfer.db.test.ts.
// Import it only from database tests: it loads the app, which reads its settings
// on import.
import { randomUUID } from 'node:crypto';
import { today } from '../src/calendar/today.ts';
import { deleteAll } from '../src/server/delete-all.ts';
import { recordChoices } from '../src/server/record-choices.ts';
import { archive } from './categories.ts';
import { expenseReads, expenseWrites } from './expense-rows.ts';
import { archivedRefusals, seen, type MonthFlat, type Row } from './flat.ts';
import { chooseRecords, record, type RecordFlat, type Records } from './records.ts';
import { transferReads, transferWrites } from './transfer-rows.ts';

/** A flat whose current month has its records, with room for those of the past one. */
type Flat = RecordFlat & { pastRecords: Records };

/** Gives the flat the current month's records. */
export async function withRecords(group: MonthFlat): Promise<Flat> {
  const flat = {
    ...group,
    records: chooseRecords(group.month, today()),
    // A past month's records have its first day.
    pastRecords: chooseRecords(group.pastMonth, group.pastMonth),
    goneId: randomUUID(),
  };
  await record(flat);
  return flat;
}

/** "Delete all" for one of the two kinds of record. */
const emptying = (records: 'expenses' | 'transfers'): Row<RecordFlat> => ({
  action: `delete all the ${records} of a month`,
  allowed: ['Owner'],
  attempt: async ({ groupId, records: { month }, people }, who) =>
    (await deleteAll(people[who].headers, { groupId, month, records })).outcome,
});

/** The row, tried in the past month, which gets records of its own first. */
function inPast(row: Row<RecordFlat>): Row<Flat> {
  const past = (group: Flat) => ({ ...group, records: group.pastRecords });
  return {
    ...row,
    action: `${row.action}, in a past month`,
    prepare: async (group) => {
      await record(past(group));
      await row.prepare?.(past(group));
    },
    attempt: (group, who) => row.attempt(past(group), who),
  };
}

/** The same, once the past month is archived. */
function inArchived(row: Row<RecordFlat>): Row<Flat> {
  const past = inPast(row);
  return {
    ...past,
    action: `${row.action}, in an archived month`,
    prepare: async (group) => {
      await past.prepare?.(group);
      await archive(group.groupId, group.pastMonth);
    },
  };
}

/** Each change and each read, in the three states a month can be in. */
function inEveryMonth(writes: Row<RecordFlat>[], reads: Row<RecordFlat>[]): Row<Flat>[] {
  return [
    ...writes,
    ...reads,
    ...writes.map((row) => inPast(row)),
    ...reads.map((row) => inPast(row)),
    // An archived month refuses every change, and can still be seen.
    ...writes.map((row) =>
      Object.assign(inArchived(row), { allowed: [], refusals: archivedRefusals }),
    ),
    ...reads.map((row) => inArchived(row)),
  ];
}

export const expenseRows: Row<Flat>[] = [
  ...inEveryMonth([...expenseWrites, emptying('expenses')], expenseReads),
  {
    action: 'see what the filters of a search across months offer',
    allowed: ['Owner', 'Member'],
    attempt: async ({ groupId, people }, who) =>
      seen(await recordChoices(people[who].headers, { groupId, month: null })),
  },
];

export const transferRows: Row<Flat>[] = inEveryMonth(
  [...transferWrites, emptying('transfers')],
  transferReads,
);
