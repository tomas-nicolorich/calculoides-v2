// The same rows as `expected.ts`, as the new database holds them. Its Budget
// Quotas and Contributions are what the app's own calculations make of it.
import { budgetQuotas } from '../../src/calculations/period.ts';
import type { NewData } from './new-database.ts';
import { addContributions, utcText } from './rows.ts';
import type { RowNames, Rows } from './rows.ts';

interface Side {
  data: NewData;
  names: RowNames;
  /** The month of each Group's only Period. A Group with more or none has no entry. */
  months: ReadonlyMap<string, string>;
  rows: Rows;
}

/** Who counts in the Group's Period, with their incomes. */
function periodMembers({ data, months }: Side, groupId: string) {
  return data.periodMembers
    .filter((row) => row.groupId === groupId && row.month === months.get(groupId))
    .map(({ memberId, incomeCents }) => ({ id: memberId, income: incomeCents }));
}

function addPeople({ data, names, rows }: Side): void {
  for (const { id, email, name, confirmed, createdAt } of data.users) {
    rows.set(names.user(id), {
      email,
      name,
      'confirmed email': confirmed,
      'created (UTC)': utcText(createdAt),
    });
  }
  for (const { providerId, accountId, userId } of data.accounts) {
    rows.set(names.account(providerId, accountId, userId), {});
  }
}

function addGroups(side: Side): void {
  const { data, names, months, rows } = side;
  for (const group of data.groups) {
    rows.set(names.group(group.id), {
      name: group.name,
      'created (UTC)': utcText(group.createdAt),
    });
  }
  for (const member of data.members) {
    rows.set(names.member(member.id), {
      Group: names.label(member.groupId),
      User: names.label(member.userId),
      Owner: member.isOwner,
      'join date (UTC)': member.joinedAt,
      'Former Member': member.left,
    });
  }
  for (const groupId of months.keys()) {
    for (const { id, income } of periodMembers(side, groupId)) {
      rows.set(names.income(id), { amount: income });
    }
  }
}

function addCategories(side: Side): void {
  const { data, names, months, rows } = side;
  for (const category of data.categories) {
    rows.set(names.category(category.id), { Group: names.label(category.groupId) });
  }
  const shown = data.periodCategories.filter((row) => row.month === months.get(row.groupId));
  for (const category of shown) {
    const { categoryId, groupId, month, appliesToEveryone, amountCents } = category;
    const subset = data.subsets
      .filter((row) => row.categoryId === categoryId && row.month === month)
      .map((row) => row.memberId);
    rows.set(names.periodCategory(categoryId), {
      name: category.name,
      icon: category.icon,
      amount: amountCents,
      'who it is for': names.selection(appliesToEveryone, subset),
      'shows who owes whom': category.showsAmountsOwed,
      ending: category.isEnding,
    });
    const quotas = budgetQuotas(
      {
        id: categoryId,
        amount: amountCents,
        appliesTo: appliesToEveryone ? 'everyone' : subset,
      },
      periodMembers(side, groupId),
    );
    for (const [memberId, amount] of quotas) {
      rows.set(names.quota(memberId, categoryId), { amount });
    }
  }
}

function addGoals(side: Side): void {
  const { data, names, months, rows } = side;
  for (const { memberId, goalId, amountCents } of data.customised) {
    rows.set(names.customised(memberId, goalId), { amount: amountCents });
  }
  const left = new Set(data.members.filter((member) => member.left).map((member) => member.id));
  for (const goal of data.goals) {
    const { id, groupId, targetCents, currentCents, targetMonth } = goal;
    rows.set(names.goal(id), {
      Group: names.label(groupId),
      name: goal.name,
      icon: goal.icon,
      target: targetCents,
      'Current Amount': currentCents,
      'Target Date': targetMonth,
      'created (UTC)': utcText(goal.createdAt),
    });
    const month = months.get(groupId);
    if (month !== undefined) {
      const customised = new Map(
        data.customised
          .filter((row) => row.goalId === id)
          .map((row) => [row.memberId, row.amountCents]),
      );
      addContributions(rows, names, {
        goal: { id, target: targetCents, currentAmount: currentCents, targetMonth, customised },
        members: periodMembers(side, groupId).filter((member) => !left.has(member.id)),
        month,
      });
    }
  }
}

export function actualRows(given: Omit<Side, 'rows'>): Rows {
  const side: Side = { ...given, rows: new Map() };
  addPeople(side);
  addGroups(side);
  addCategories(side);
  addGoals(side);
  return side.rows;
}
