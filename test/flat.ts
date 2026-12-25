// A Group with everyone the permissions table talks about, each logged in. Import
// it only from database tests: it loads the app, which reads its settings on import.
import { randomUUID } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { currentMonth } from '../src/calendar/today.ts';
import { database } from '../src/database/database.ts';
import { members } from '../src/database/schema.ts';
import { currentUser } from '../src/server/accounts.ts';
import { makeGroup } from './groups.ts';
import { signedIn } from './users.ts';

const names = {
  Owner: 'Olga Owner',
  Member: 'Mel Member',
  'Former Member': 'Fred Former',
  outsider: 'Otto Outsider',
};

export type Who = keyof typeof names;

export const everyone: readonly Who[] = ['Owner', 'Member', 'Former Member', 'outsider'];

/** The outcome of a read, which gives nothing to someone it refuses. */
export const seen = (read: unknown): 'done' | 'refused' => (read === null ? 'refused' : 'done');

/** What an archived month answers those who are in the Group, to any change. */
export const archivedRefusals = { Owner: 'archived', Member: 'archived' };

/** One action of the permissions table. */
export interface Row<Group> {
  action: string;
  allowed: Who[];
  /** What has to happen first, which isn't what a refused attempt may not change. */
  prepare?: (group: Group) => Promise<void>;
  /** Tries it, and returns the outcome the server answered. */
  attempt: (group: Group, who: Who) => Promise<string>;
  /** The outcome for those who are allowed, where it isn't `done`. */
  done?: string;
  /** The outcome for those who are refused, where it isn't `refused`. */
  refusals?: Partial<Record<Who, string>>;
}

/** A flat with a category, in its current month and in the Open Period before. */
export type MonthFlat = Awaited<ReturnType<typeof flat>> & {
  categoryId: string;
  month: string;
  pastMonth: string;
};

interface User {
  headers: Headers;
  userId: string;
  email: string;
}

async function logIn(who: Who): Promise<User> {
  const email = `${randomUUID()}@example.com`;
  const headers = await signedIn(names[who], email);
  const user = await currentUser(headers);
  if (user === null) {
    throw new Error(`${who} is not logged in.`);
  }
  return { headers, userId: user.id, email };
}

let users: Promise<Record<Who, User>> | null = null;

async function logInEveryone(): Promise<Record<Who, User>> {
  const [owner, member, former, outsider] = await Promise.all([
    logIn('Owner'),
    logIn('Member'),
    logIn('Former Member'),
    logIn('outsider'),
  ]);
  return { Owner: owner, Member: member, 'Former Member': former, outsider };
}

/**
 * A new Group named "Flat", with its Period for the current month. The Users are
 * the same in every Group of a test file, because signing up is slow. The
 * outsider has no Member in it, and so an empty `memberId`.
 */
export async function flat(): Promise<{
  groupId: string;
  people: Record<Who, User & { memberId: string }>;
}> {
  users ??= logInEveryone();
  const { Owner, Member, 'Former Member': former, outsider } = await users;
  const { groupId, memberIds } = await makeGroup({
    month: currentMonth(),
    members: [
      { name: names.Owner, userId: Owner.userId, incomeCents: 0 },
      { name: names.Member, userId: Member.userId, incomeCents: 0 },
      { name: names['Former Member'], userId: former.userId, incomeCents: 0 },
    ],
  });
  // The database says when, because test helpers don't read the clock.
  await database
    .update(members)
    .set({ leftAt: sql`now()` })
    .where(eq(members.id, memberIds[names['Former Member']] ?? ''));
  const inGroup = (who: Who, user: User) => ({ ...user, memberId: memberIds[names[who]] ?? '' });
  return {
    groupId,
    people: {
      Owner: inGroup('Owner', Owner),
      Member: inGroup('Member', Member),
      'Former Member': inGroup('Former Member', former),
      outsider: inGroup('outsider', outsider),
    },
  };
}
