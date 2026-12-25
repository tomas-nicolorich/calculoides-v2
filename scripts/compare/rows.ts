// How the comparison holds what each database says, so that the two can be set
// side by side: rows of values, each under a name that both sides give it.
import { goalFigures } from '../../src/calculations/savings.ts';
import type { PeriodMember } from '../../src/calculations/split.ts';
import { formatMoney } from '../../src/money/money.ts';
import type { OldData } from '../import/old-database.ts';

/** A row's values, by what a difference calls them. Every number is in cents. */
type Values = Record<string, string | number | boolean | null>;

export type Rows = Map<string, Values>;

/** An instant written as the old tables hold one: in UTC, without saying so. */
export function utcText(instant: Date): string {
  return instant.toISOString().replace('T', ' ').replace('Z', '');
}

/** The old database's name for an ID, followed by the ID, or only the ID. */
function labeller(data: OldData) {
  const users = new Map(
    data.users.map((user) => {
      const name = user.name?.trim() ?? '';
      return [user.id, name === '' ? user.email : name];
    }),
  );
  const groups = new Map(data.groups.map((group) => [group.id, group.name]));
  const names = new Map([
    ...users,
    ...groups,
    ...data.members.map(
      (member) =>
        [member.id, `${users.get(member.userId)} in ${groups.get(member.groupId)}`] as const,
    ),
    ...data.categories.map((category) => [category.id, category.name] as const),
    ...data.goals.map((goal) => [goal.id, goal.name] as const),
  ]);
  return (id: string) => {
    const name = names.get(id);
    return name === undefined ? id : `${name} (${id})`;
  };
}

/** What each row is called, on both sides. */
export function rowNames(data: OldData) {
  const label = labeller(data);
  const password = (userId: string) => `The password of the User ${label(userId)}`;
  return {
    label,
    password,
    user: (id: string) => `The User ${label(id)}`,
    /** A User's own `credential` account is their password. */
    account: (provider: string, accountId: string, userId: string) =>
      provider === 'credential' && accountId === userId
        ? password(userId)
        : `The ${provider} account ${accountId} of the User ${label(userId)}`,
    group: (id: string) => `The Group ${label(id)}`,
    member: (id: string) => `The Member ${label(id)}`,
    income: (memberId: string) => `The income of the Member ${label(memberId)}`,
    category: (id: string) => `The category ${label(id)}`,
    periodCategory: (id: string) => `The category ${label(id)} in the Period`,
    quota: (memberId: string, categoryId: string) =>
      `The Budget Quota of the Member ${label(memberId)} in the category ${label(categoryId)}`,
    goal: (id: string) => `The Savings Goal ${label(id)}`,
    customised: (memberId: string, goalId: string) =>
      `The customised Contribution of the Member ${label(memberId)} to the Savings Goal ${label(goalId)}`,
    contribution: (memberId: string, goalId: string) =>
      `The Contribution of the Member ${label(memberId)} to the Savings Goal ${label(goalId)}`,
    /** Who a category is for: everyone, or those in its subset. */
    selection(everyone: boolean, subset: readonly string[]): string {
      const listed = subset
        .toSorted()
        .map((id) => label(id))
        .join(', ');
      if (everyone) {
        return listed === '' ? 'everyone' : `everyone, and ${listed}`;
      }
      return listed === '' ? 'nobody' : listed;
    },
  };
}

export type RowNames = ReturnType<typeof rowNames>;

interface Goal {
  id: string;
  target: number;
  currentAmount: number;
  targetMonth: string;
  customised: ReadonlyMap<string, number>;
}

/**
 * Each Member's Contribution under the new app's rules. Both sides run them, each
 * on its own database's amounts, because the old rules round differently.
 */
export function addContributions(
  rows: Rows,
  names: RowNames,
  { goal, members, month }: { goal: Goal; members: readonly PeriodMember[]; month: string },
): void {
  for (const [memberId, amount] of goalFigures(goal, members, month).contributions) {
    rows.set(names.contribution(memberId, goal.id), { amount });
  }
}

function shown(value: Values[string] | undefined): string {
  if (typeof value === 'number') {
    return formatMoney(value);
  }
  if (typeof value === 'boolean') {
    return value ? 'yes' : 'no';
  }
  return value == null ? 'none' : `"${value}"`;
}

/** Every way in which the new rows aren't the old ones. */
export function differences(old: Rows, next: Rows): string[] {
  const changed = [...old].flatMap(([name, values]) => {
    const found = next.get(name);
    if (found === undefined) {
      return [`${name} is missing from the new database.`];
    }
    return Object.entries(values)
      .filter(([field, value]) => found[field] !== value)
      .map(
        ([field, value]) =>
          `${name}: ${field} is ${shown(found[field])} in the new database, and should be ${shown(value)}.`,
      );
  });
  const added = [...next.keys()]
    .filter((name) => !old.has(name))
    .map((name) => `${name} is in the new database, and shouldn't be.`);
  return [...changed, ...added];
}
