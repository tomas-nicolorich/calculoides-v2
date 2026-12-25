// The comparison: whether the new database holds what the import should have made
// of the old one. It only reads from both.
import type { Pool } from 'pg';
import { monthAndYear } from '../../src/calendar/months.ts';
import { currentMonth } from '../../src/calendar/today.ts';
import { answerProblems } from '../import/answers.ts';
import type { Answers } from '../import/answers.ts';
import { readOldDatabase } from '../import/old-database.ts';
import type { OldData } from '../import/old-database.ts';
import { actualRows } from './actual.ts';
import { expectedRows } from './expected.ts';
import { leftBehind } from './left-behind.ts';
import { mustMove } from './must-move.ts';
import { readNewDatabase } from './new-database.ts';
import type { NewData } from './new-database.ts';
import { comparePasswords } from './passwords.ts';
import { differences, rowNames } from './rows.ts';
import type { RowNames } from './rows.ts';

export interface Comparison {
  /** Any one of them stops the switch. */
  differences: string[];
  /** The Period compared for each Group, with its month. */
  periods: string[];
  leftBehind: string[];
}

/**
 * The month of each Group's only Period, and what is wrong with the Periods. That
 * month must be this one, which the import took.
 */
function onlyPeriods(moving: OldData, data: NewData, names: RowNames) {
  const months = new Map<string, string>();
  const problems: string[] = [];
  const periods: string[] = [];
  const thisMonth = currentMonth();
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
    if (only.month !== thisMonth) {
      problems.push(
        `The Period of the Group ${names.label(id)} is for ${monthAndYear(only.month)}, and it is now ${monthAndYear(thisMonth)}. The comparison must run in the month of the import.`,
      );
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

function compareRows(next: NewData, old: { moving: OldData; answers: Answers; names: RowNames }) {
  const { months, problems, periods } = onlyPeriods(old.moving, next, old.names);
  const expected = expectedRows({ ...old, months });
  const actual = actualRows({ data: next, names: old.names, months });
  return {
    differences: [
      ...expected.problems,
      ...problems,
      ...records(next),
      ...differences(expected.rows, actual),
      ...comparePasswords(expected.hashes, next.accounts, old.names),
    ],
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
  const next = await readNewDatabase(to);
  const moving = mustMove(data, answers.demoGroup);
  const names = rowNames(data);
  const skipped = await leftBehind(from, { data, moving, next, names });
  const unanswered = answerProblems(data, answers);
  if (unanswered.length > 0) {
    return { differences: unanswered, periods: [], leftBehind: skipped };
  }
  const compared = compareRows(next, { moving, answers, names });
  return { ...compared, leftBehind: skipped };
}
