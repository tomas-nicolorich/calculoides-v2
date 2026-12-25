// What the import skipped, for Tomas to check: the old rows that the new database
// doesn't have and the rules leave behind. A row that had to move and isn't there
// is a difference instead.
import type { Pool } from 'pg';
import { inOldDatabase } from '../import/old-database.ts';
import type { OldData } from '../import/old-database.ts';
import type { NewData } from './new-database.ts';
import type { RowNames } from './rows.ts';

// The tables whose rows never move.
const counts = `select
  (select count(*) from calculoides.expenses)::int as "Expenses",
  (select count(*) from calculoides.transfers)::int as "Transfers",
  (select count(*) from calculoides.settlements)::int as "Settlements",
  (select count(*) from calculoides.invitations)::int as "Invitations"`;

interface Side {
  data: OldData;
  moving: OldData;
  next: NewData;
  names: RowNames;
}

function listed(heading: string, names: string[]): string[] {
  return names.length === 0 ? [] : [`${heading}: ${names.join(', ')}`];
}

function idsIn(tables: { id: string }[][]): Set<string> {
  return new Set(tables.flat().map((row) => row.id));
}

/** Says whether a row is neither in the new database nor meant to be. */
function staysBehind({ moving, next }: Side) {
  const there = idsIn([next.users, next.groups, next.members, next.categories, next.goals]);
  const meant = idsIn([
    moving.users,
    moving.groups,
    moving.members,
    moving.categories,
    moving.goals,
  ]);
  return ({ id }: { id: string }) => !there.has(id) && !meant.has(id);
}

function demoGroupLines(side: Side): string[] {
  const { data, next, names } = side;
  const left = staysBehind(side);
  const inIt = (rows: { id: string }[]) =>
    rows.filter((row) => left(row)).map((row) => names.label(row.id));
  const [demoGroup] = inIt(data.groups);
  if (demoGroup === undefined) {
    return [];
  }
  const goals = new Set(data.goals.filter((goal) => left(goal)).map((goal) => goal.id));
  const copied = new Set(next.customised.map((row) => `${row.goalId} ${row.memberId}`));
  const customised = data.contributions.filter(
    ({ goalId, memberId }) => goals.has(goalId) && !copied.has(`${goalId} ${memberId}`),
  );
  return [
    `The Demo Group: ${demoGroup}`,
    ...listed('Its Members', inIt(data.members)),
    ...listed('Its categories', inIt(data.categories)),
    ...listed('Its Savings Goals', inIt(data.goals)),
    `Its customised Contributions: ${customised.length}`,
  ];
}

/** A link to a Member of another Group never moves, as the old app ignores it. */
function otherGroupLinks({ data, moving, next, names }: Side): string[] {
  const groupOf = new Map(data.members.map((member) => [member.id, member.groupId]));
  const categoryGroups = new Map(moving.categories.map((row) => [row.id, row.groupId]));
  const copied = new Set(next.subsets.map((row) => `${row.categoryId} ${row.memberId}`));
  return moving.categoryLinks
    .filter(
      ({ categoryId, memberId }) =>
        groupOf.get(memberId) !== categoryGroups.get(categoryId) &&
        !copied.has(`${categoryId} ${memberId}`),
    )
    .map(({ categoryId, memberId }) => `${names.label(memberId)} to ${names.label(categoryId)}`);
}

export async function leftBehind(from: Pool, side: Side): Promise<string[]> {
  const { data, names } = side;
  const { rows } = await inOldDatabase(from, (client) =>
    client.query<Record<string, number>>(counts),
  );
  const left = staysBehind(side);
  const users = new Set(data.users.map((user) => user.id));
  return [
    ...demoGroupLines(side),
    ...listed(
      'Users only in the Demo Group',
      data.users.filter((user) => left(user)).map((user) => names.label(user.id)),
    ),
    ...listed(
      'Logins without a User',
      data.logins
        .filter((login) => !users.has(login.id) && left(login))
        .map((login) => `${login.email ?? 'no email'} (${login.id})`),
    ),
    ...listed("Links to another Group's Member", otherGroupLinks(side)),
    ...rows.flatMap((row) => Object.entries(row).map(([table, count]) => `${table}: ${count}`)),
  ];
}
