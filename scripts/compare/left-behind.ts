// What the import skipped, for Tomas to check: the old database's rows without
// those that move.
import type { Pool } from 'pg';
import { inOldDatabase } from '../import/old-database.ts';
import type { OldData } from '../import/old-database.ts';
import type { Moving } from '../import/who-moves.ts';
import type { RowNames } from './rows.ts';

// The tables whose rows never move.
const counts = `select
  (select count(*) from calculoides.expenses)::int as "Expenses",
  (select count(*) from calculoides.transfers)::int as "Transfers",
  (select count(*) from calculoides.settlements)::int as "Settlements",
  (select count(*) from calculoides.invitations)::int as "Invitations"`;

function listed(heading: string, names: string[]): string[] {
  return names.length === 0 ? [] : [`${heading}: ${names.join(', ')}`];
}

function demoGroupLines(data: OldData, { demoGroup }: Moving, names: RowNames): string[] {
  if (demoGroup === undefined) {
    return [];
  }
  const inIt = (rows: { id: string; groupId: string }[]) =>
    rows.filter((row) => row.groupId === demoGroup.id).map((row) => names.label(row.id));
  const goals = new Set(
    data.goals.filter((goal) => goal.groupId === demoGroup.id).map((goal) => goal.id),
  );
  const customised = data.contributions.filter((contribution) => goals.has(contribution.goalId));
  return [
    `The Demo Group: ${names.label(demoGroup.id)}`,
    ...listed('Its Members', inIt(data.members)),
    ...listed('Its categories', inIt(data.categories)),
    ...listed('Its Savings Goals', inIt(data.goals)),
    `Its customised Contributions: ${customised.length}`,
  ];
}

export async function leftBehind(
  from: Pool,
  { data, moving, names }: { data: OldData; moving: Moving; names: RowNames },
): Promise<string[]> {
  const { rows } = await inOldDatabase(from, (client) =>
    client.query<Record<string, number>>(counts),
  );
  const users = new Set(data.users.map((user) => user.id));
  return [
    ...demoGroupLines(data, moving, names),
    ...listed(
      'Users only in the Demo Group',
      moving.onlyInDemo.map((user) => names.label(user.id)),
    ),
    ...listed(
      'Logins without a User',
      data.logins
        .filter((login) => !users.has(login.id))
        .map((login) => `${login.email ?? 'no email'} (${login.id})`),
    ),
    ...listed(
      "Links to another Group's Member",
      moving.ignoredLinks.map(
        ({ category, memberId }) => `${names.label(memberId)} to ${names.label(category.id)}`,
      ),
    ),
    ...rows.flatMap((row) => Object.entries(row).map(([table, count]) => `${table}: ${count}`)),
  ];
}
