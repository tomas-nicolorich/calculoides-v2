// What the new database should hold, worked out from the old one and Tomas's
// answers. It converts the values itself, and uses nothing of `new-rows.ts`, so
// that the comparison can catch a wrong conversion there.
import { monthOf } from '../../src/calendar/months.ts';
import { centsOf } from '../../src/money/money.ts';
import type { Answers } from '../import/answers.ts';
import type { OldCategory, OldData, OldLogin, OldUser } from '../import/old-database.ts';
import { oldQuotas } from './old-quotas.ts';
import { addContributions, utcText } from './rows.ts';
import type { RowNames, Rows } from './rows.ts';

interface Side {
  /** The old rows that the new database must hold. */
  moving: OldData;
  answers: Answers;
  names: RowNames;
  /** The month of each Group's Period in the new database. */
  months: ReadonlyMap<string, string>;
  rows: Rows;
  problems: string[];
}

/** An amount in euros, as cents. */
function cents({ problems }: Side, amount: string, what: string): number {
  const found = centsOf(amount);
  if (found === null) {
    problems.push(`${what} is ${amount} in the old database, which is not an amount.`);
  }
  return found ?? 0;
}

function emailOf(user: OldUser, login: OldLogin | undefined): string {
  return (login?.email ?? user.email).toLowerCase();
}

function nameOf(user: OldUser, email: string): string {
  const name = user.name?.trim() ?? '';
  return name === '' ? email.slice(0, email.indexOf('@')) : name;
}

/** Adds the people, and returns the password hash of each who has one. */
function addPeople({ moving, names, rows, problems }: Side): Map<string, string> {
  const logins = new Map(moving.logins.map((login) => [login.id, login]));
  const hashes = new Map<string, string>();
  for (const user of moving.users) {
    const login = logins.get(user.id);
    const email = emailOf(user, login);
    if (email.trim() === '') {
      problems.push(
        `${names.user(user.id)} has no email in the old database, so they could not log in.`,
      );
    }
    rows.set(names.user(user.id), {
      email,
      name: nameOf(user, email),
      'confirmed email': login !== undefined && login.confirmedAt !== null,
      // The login's, or else the User's own.
      'created (UTC)': login?.createdAt ? utcText(login.createdAt) : user.createdAt,
    });
    if (login?.passwordHash) {
      hashes.set(user.id, login.passwordHash);
      rows.set(names.account('credential', user.id, user.id), {});
    }
  }
  return hashes;
}

function addGroups(side: Side): void {
  const { moving, names, months, rows } = side;
  const owners = new Map(moving.groups.map((group) => [group.id, group.ownerId]));
  for (const group of moving.groups) {
    rows.set(names.group(group.id), {
      name: group.name.trim(),
      'created (UTC)': group.createdAt,
    });
  }
  for (const member of moving.members) {
    rows.set(names.member(member.id), {
      Group: names.label(member.groupId),
      User: names.label(member.userId),
      Owner: owners.get(member.groupId) === member.userId,
      'join date (UTC)': member.joinedAt,
      'former Member': false,
    });
    if (months.has(member.groupId)) {
      const what = `The income of the Member ${names.label(member.id)}`;
      rows.set(names.income(member.id), { amount: cents(side, member.income, what) });
    }
  }
}

/** The old links of a category to Members of its Group, or none where the answer is everyone. */
function subsetOf({ moving, answers }: Side, category: OldCategory) {
  const links = moving.categoryLinks.filter((link) => link.categoryId === category.id);
  if (links.length === 0 || answers.categories.get(category.id) === 'everyone') {
    return { everyone: true, subset: [] };
  }
  const linked = new Set(links.map((link) => link.memberId));
  const subset = moving.members
    .filter((member) => member.groupId === category.groupId && linked.has(member.id))
    .map((member) => member.id);
  return { everyone: false, subset };
}

function addCategory(side: Side, category: OldCategory): void {
  const { moving, names, months, rows } = side;
  rows.set(names.category(category.id), { Group: names.label(category.groupId) });
  if (!months.has(category.groupId)) {
    return;
  }
  const what = `The amount of the category ${names.label(category.id)}`;
  const amount = cents(side, category.monthlyBudget, what);
  const { everyone, subset } = subsetOf(side, category);
  rows.set(names.periodCategory(category.id), {
    name: category.name.trim(),
    icon: category.icon,
    amount,
    'who it is for': names.selection(everyone, subset),
    'shows who owes whom': false,
    ending: false,
  });
  const ofGroup = moving.members.filter((member) => member.groupId === category.groupId);
  const responsible = ofGroup
    .filter((member) => everyone || subset.includes(member.id))
    .map(({ id, income }) => ({ id, income: centsOf(income) ?? 0 }));
  const quotas = oldQuotas(amount, responsible);
  for (const { id } of ofGroup) {
    rows.set(names.quota(id, category.id), { amount: quotas.get(id) ?? 0 });
  }
}

function addGoals(side: Side): void {
  const { moving, names, months, rows } = side;
  for (const goal of moving.goals) {
    const what = `of the Savings Goal ${names.label(goal.id)}`;
    const target = cents(side, goal.targetAmount, `The target ${what}`);
    const currentAmount = cents(side, goal.currentAmount, `The Current Amount ${what}`);
    const targetMonth = monthOf(goal.targetDate);
    rows.set(names.goal(goal.id), {
      Group: names.label(goal.groupId),
      name: goal.name.trim(),
      icon: goal.icon,
      target,
      'Current Amount': currentAmount,
      'Target Date': targetMonth,
      'created (UTC)': goal.createdAt,
    });
    const customised = new Map(
      moving.contributions
        .filter((contribution) => contribution.goalId === goal.id)
        .map(({ memberId, customAmount }) => {
          const whose = `The Contribution of the Member ${names.label(memberId)} ${what}`;
          return [memberId, cents(side, customAmount, whose)];
        }),
    );
    for (const [memberId, amount] of customised) {
      rows.set(names.customised(memberId, goal.id), { amount });
    }
    const month = months.get(goal.groupId);
    if (month !== undefined) {
      const members = moving.members
        .filter((member) => member.groupId === goal.groupId)
        .map(({ id, income }) => ({ id, income: centsOf(income) ?? 0 }));
      addContributions(rows, names, {
        goal: { id: goal.id, target, currentAmount, targetMonth, customised },
        members,
        month,
      });
    }
  }
}

/**
 * The rows that the new database should give, the password hash of each User, and
 * what in the old database can't be compared.
 */
export function expectedRows(given: Omit<Side, 'rows' | 'problems'>) {
  const side: Side = { ...given, rows: new Map(), problems: [] };
  const hashes = addPeople(side);
  addGroups(side);
  for (const category of side.moving.categories) {
    addCategory(side, category);
  }
  addGoals(side);
  return { rows: side.rows, hashes, problems: side.problems };
}
