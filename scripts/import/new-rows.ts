// The rows of the new database that the moving rows of the old one become, and
// what stops them from being written. Only the import converts values this way.
import { sql } from 'drizzle-orm';
import { monthOf } from '../../src/calendar/months.ts';
import { centsOf } from '../../src/money/money.ts';
import type { Answers } from './answers.ts';
import type { OldData, OldLogin, OldUser } from './old-database.ts';
import type { Moving } from './who-moves.ts';

/** An instant of the old tables, which is in UTC without saying so. */
const utc = (stored: string) => sql`${stored}::timestamp at time zone 'UTC'`;

// What `bcryptjs` can check, whole: the version, a cost from 4 to 31, then 53
// characters of salt and hash. Supabase writes `$2a$`.
const bcryptHash = /^\$2[aby]\$(?:0[4-9]|[12]\d|3[01])\$[./\dA-Za-z]{53}$/u;

/** The email a User logs in with: the login's, or without one the User's own. */
export function emailOf(user: OldUser, login: OldLogin | undefined): string | null {
  const email = login === undefined ? user.email : login.email;
  return email === null ? null : email.toLowerCase();
}

/** A blank name counts as none, and then the part of the email before the @ is it. */
export function nameOf(user: OldUser, email: string): string {
  const [beforeAt = ''] = email.toLowerCase().split('@');
  const name = user.name?.trim() ?? '';
  return name === '' ? beforeAt : name;
}

/** Missing, empty or all spaces: nobody can log in with it. */
function isBlank(email: string | null): boolean {
  return (email?.trim() ?? '') === '';
}

function loginProblems(userId: string, login: OldLogin): string[] {
  const states = [
    { found: login.deletedAt !== null, state: 'is deleted' },
    { found: login.bannedUntil !== null, state: 'is banned' },
    { found: login.isSso, state: 'is an SSO login' },
    { found: login.isAnonymous, state: 'is anonymous' },
    { found: isBlank(login.email), state: 'has no email' },
    {
      // The hash itself is never part of a message.
      found: Boolean(login.passwordHash) && !bcryptHash.test(login.passwordHash ?? ''),
      state: "has a password hash that isn't bcrypt",
    },
  ];
  return states
    .filter(({ found }) => found)
    .map(({ state }) => `The login of the User ${userId} ${state}.`);
}

function sharedEmails(rows: { id: string; email: string }[]): string[] {
  const owners = Map.groupBy(rows, (row) => row.email);
  return [...owners]
    .filter(([email, shared]) => email !== '' && shared.length > 1)
    .map(([, shared]) => {
      const ids = shared.map((row) => row.id).join(' and ');
      return `The Users ${ids} have emails that differ only in capitals, or not at all.`;
    });
}

function peopleRows(data: OldData, moving: Moving, problems: string[]) {
  const logins = new Map(data.logins.map((login) => [login.id, login]));
  const people = moving.users.map((user) => ({ user, login: logins.get(user.id) }));
  problems.push(
    ...people.flatMap(({ user, login }) => {
      if (login !== undefined) {
        return loginProblems(user.id, login);
      }
      return isBlank(user.email) ? [`The User ${user.id} has no email.`] : [];
    }),
  );
  const users = people.map(({ user, login }) => {
    const email = emailOf(user, login) ?? '';
    return {
      id: user.id,
      email,
      name: nameOf(user, email),
      emailVerified: login !== undefined && login.confirmedAt !== null,
      createdAt: login?.createdAt ?? utc(user.createdAt),
      updatedAt: login?.updatedAt ?? utc(user.updatedAt),
    };
  });
  problems.push(...sharedEmails(users));
  // No account for a User without a login, or whose login has no password.
  const accounts = people.flatMap(({ user, login }) =>
    login?.passwordHash
      ? [
          {
            userId: user.id,
            accountId: user.id,
            providerId: 'credential',
            password: login.passwordHash,
          },
        ]
      : [],
  );
  return { users, accounts };
}

/** Turns text into what the new tables take, and notes what they would refuse. */
function reader(problems: string[]) {
  return {
    /** Cents from an amount in euros, at least `least` of them. */
    cents(amount: string, what: string, least = 0): number {
      const cents = centsOf(amount);
      if (cents === null || cents < least) {
        problems.push(`${what} is ${amount}, which breaks the limits.`);
        return 0;
      }
      return cents;
    },
    name({ id, name }: { id: string; name: string }, kind: string): string {
      const trimmed = name.trim();
      if (trimmed === '') {
        problems.push(`The ${kind} ${id} has a blank name.`);
      }
      return trimmed;
    },
  };
}

function groupRows(moving: Moving, month: string, problems: string[]) {
  const read = reader(problems);
  const ownerOf = new Map(moving.groups.map((group) => [group.id, group.ownerId]));
  const groups = moving.groups.map((group) => ({
    id: group.id,
    name: read.name(group, 'Group'),
    createdAt: utc(group.createdAt),
  }));
  const members = moving.members.map((member) => ({
    id: member.id,
    groupId: member.groupId,
    userId: member.userId,
    isOwner: ownerOf.get(member.groupId) === member.userId,
    joinedAt: utc(member.joinedAt),
  }));
  problems.push(
    ...moving.groups
      .filter((group) => !members.some((member) => member.groupId === group.id && member.isOwner))
      .map((group) => `The Owner of the Group ${group.id} isn't one of its Members.`),
  );
  const periods = moving.groups.map((group) => ({ groupId: group.id, month }));
  const periodMembers = moving.members.map((member) => ({
    groupId: member.groupId,
    month,
    memberId: member.id,
    incomeCents: read.cents(member.income, `The income of the Member ${member.id}`),
  }));
  return { groups, members, periods, periodMembers };
}

function categoryRows(
  moving: Moving,
  { categories: answers }: Answers,
  month: string,
  problems: string[],
) {
  const read = reader(problems);
  const restricted = new Map(moving.restricted.map((entry) => [entry.category.id, entry]));
  const forEveryone = (id: string) => !restricted.has(id) || answers.get(id) === 'everyone';
  const categories = moving.categories.map(({ id, groupId }) => ({ id, groupId }));
  const periodCategories = moving.categories.map((category) => ({
    groupId: category.groupId,
    month,
    categoryId: category.id,
    name: read.name(category, 'category'),
    icon: category.icon,
    amountCents: read.cents(category.monthlyBudget, `The amount of the category ${category.id}`),
    appliesToEveryone: forEveryone(category.id),
    showsAmountsOwed: false,
    isEnding: false,
  }));
  const periodCategoryMembers = moving.restricted
    .filter(({ category }) => !forEveryone(category.id))
    .flatMap(({ category, linked }) =>
      linked.map((member) => ({
        groupId: category.groupId,
        month,
        categoryId: category.id,
        memberId: member.id,
      })),
    );
  return { categories, periodCategories, periodCategoryMembers };
}

/** A Contribution whose Member is in another Group than its Savings Goal. */
function crossingContributions(data: OldData): string[] {
  const goalGroups = new Map(data.goals.map((goal) => [goal.id, goal.groupId]));
  const memberGroups = new Map(data.members.map((member) => [member.id, member.groupId]));
  return data.contributions
    .filter(({ goalId, memberId }) => goalGroups.get(goalId) !== memberGroups.get(memberId))
    .map(({ id }) => `The Contribution ${id} joins a Savings Goal and a Member of two Groups.`);
}

function goalRows(data: OldData, moving: Moving, problems: string[]) {
  const read = reader(problems);
  problems.push(...crossingContributions(data));
  const savingsGoals = moving.goals.map((goal) => ({
    id: goal.id,
    groupId: goal.groupId,
    name: read.name(goal, 'Savings Goal'),
    icon: goal.icon,
    targetCents: read.cents(goal.targetAmount, `The target of the Savings Goal ${goal.id}`, 1),
    currentCents: read.cents(
      goal.currentAmount,
      `The Current Amount of the Savings Goal ${goal.id}`,
    ),
    targetMonth: monthOf(goal.targetDate),
    createdAt: utc(goal.createdAt),
  }));
  const customContributions = moving.goals.flatMap(({ id: goalId, groupId }) =>
    moving.contributions
      .filter((contribution) => contribution.goalId === goalId)
      .map(({ id, memberId, customAmount }) => ({
        groupId,
        goalId,
        memberId,
        amountCents: read.cents(customAmount, `The Contribution ${id}`),
      })),
  );
  return { savingsGoals, customContributions };
}

/** `month` is the one Period that each Group gets. */
export function newRows(
  data: OldData,
  moving: Moving,
  { answers, month }: { answers: Answers; month: string },
) {
  const problems: string[] = [];
  const rows = {
    ...peopleRows(data, moving, problems),
    ...groupRows(moving, month, problems),
    ...categoryRows(moving, answers, month, problems),
    ...goalRows(data, moving, problems),
  };
  return { rows, problems };
}

export type NewRows = ReturnType<typeof newRows>['rows'];
