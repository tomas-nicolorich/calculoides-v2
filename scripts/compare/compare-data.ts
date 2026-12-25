// The comparison: whether the new database holds what the import should have made
// of the old one. It only reads from both.
import type { Pool } from 'pg';
import { monthAndYear } from '../../src/calendar/months.ts';
import { answerProblems } from '../import/answers.ts';
import type { Answers } from '../import/answers.ts';
import { readOldDatabase } from '../import/old-database.ts';
import type { OldData } from '../import/old-database.ts';
import { whoMoves } from '../import/who-moves.ts';
import type { Moving } from '../import/who-moves.ts';
import { actualRows } from './actual.ts';
import { expectedRows } from './expected.ts';
import { leftBehind } from './left-behind.ts';
import { readNewDatabase } from './new-database.ts';
import type { NewData } from './new-database.ts';
import { comparePasswords } from './passwords.ts';
import { differences, rowNames } from './rows.ts';
import type { RowNames } from './rows.ts';

export interface Comparison {
  /** Any one of them stops the switch. */
  differences: string[];
  /** What may have changed since the import, and doesn't stop it. */
  changed: string[];
  /** The Period compared for each Group, for Tomas to check its month. */
  periods: string[];
  leftBehind: string[];
}

/** The month of each Group's only Period, and what is wrong with the Periods. */
function onlyPeriods(moving: Moving, data: NewData, names: RowNames) {
  const months = new Map<string, string>();
  const problems: string[] = [];
  const periods: string[] = [];
  for (const { id, name } of moving.groups) {
    const found = data.periods.filter((period) => period.groupId === id);
    const [only] = found;
    if (only === undefined || found.length > 1) {
      problems.push(
        `The Group ${names.label(id)} has ${found.length} Periods in the new database, and should have one.`,
      );
      continue;
    }
    if (only.archivedAt !== null) {
      problems.push(`The Period of the Group ${names.label(id)} is archived.`);
    }
    months.set(id, only.month);
    periods.push(`${name}: ${monthAndYear(only.month)}`);
  }
  return { months, problems, periods };
}

/** No Expense or Transfer moves. */
function records({ expenses, transfers }: NewData): string[] {
  return Object.entries({ Expenses: expenses, Transfers: transfers })
    .filter(([, count]) => count > 0)
    .map(([what, count]) => `The new database has ${what}: ${count}. It should have none of them.`);
}

async function compareRows(
  to: Pool,
  old: { data: OldData; moving: Moving; answers: Answers; names: RowNames },
) {
  const next = await readNewDatabase(to);
  const { months, problems, periods } = onlyPeriods(old.moving, next, old.names);
  const expected = expectedRows({ ...old, months });
  const actual = actualRows({ data: next, names: old.names, months });
  const passwords = comparePasswords(expected.hashes, next.accounts, old.names);
  return {
    differences: [
      ...expected.problems,
      ...problems,
      ...records(next),
      ...differences(expected.rows, actual),
      ...passwords.differences,
    ],
    changed: passwords.changed,
    periods,
  };
}

/**
 * Compares the database `from`, the old app's, with `to`, the new one. It takes
 * the answers that the import took, and stops where they are incomplete.
 */
export async function compareData({
  from,
  to,
  answers,
}: {
  from: Pool;
  to: Pool;
  answers: Answers;
}): Promise<Comparison> {
  const data = await readOldDatabase(from);
  const moving = whoMoves(data, answers.demoGroup);
  const names = rowNames(data);
  const skipped = await leftBehind(from, { data, moving, names });
  const unanswered = answerProblems(data, moving, answers);
  if (unanswered.length > 0) {
    return { differences: unanswered, changed: [], periods: [], leftBehind: skipped };
  }
  const compared = await compareRows(to, { data, moving, answers, names });
  return { ...compared, leftBehind: skipped };
}
