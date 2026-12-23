// Made-up data for a developer's own database. It needs the app's settings in
// the environment, as `bun run db:seed` provides them, and goes through the
// app's own code wherever the app can already do the thing.
import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { currentMonth } from '../src/calendar/today.ts';
import { database } from '../src/database/database.ts';
import { members, periodMembers, periods, users } from '../src/database/schema.ts';
import { logOut, signUp } from '../src/server/accounts.ts';
import { auth } from '../src/server/auth.ts';
import { createGroup } from '../src/server/groups.ts';
import { readSettings } from '../src/settings/settings.ts';
import { localDatabaseUrl } from './postgres.ts';

/** Who to log in as. README.md says the same. */
export const seedLogin = { name: 'Ada', email: 'ada@example.com', password: 'local-password' };

/** The other Users, who share Groups with Ada. */
const grace = { name: 'Grace', email: 'grace@example.com' };
const alan = { name: 'Alan', email: 'alan@example.com' };

const seededGroups = [
  {
    id: '33333333-3333-4333-8333-333333333333',
    name: 'Example flat',
    ownerIncomeCents: 210_000,
    others: [
      { person: grace, incomeCents: 180_000 },
      { person: alan, incomeCents: 150_000 },
    ],
  },
  {
    id: '44444444-4444-4444-8444-444444444444',
    name: 'Example house',
    ownerIncomeCents: 210_000,
    others: [{ person: grace, incomeCents: 200_000 }],
  },
];

/** The seed makes a User whose password is public, so it runs on this machine only. */
function refuseUnlessLocal(): void {
  const { databaseUrl, email } = readSettings();
  const local = new URL(localDatabaseUrl);
  const target = new URL(databaseUrl);
  // A `?host=` in the address would send Postgres elsewhere.
  if (target.host !== local.host || target.search !== '') {
    throw new Error(
      `The seed runs only against the local database at ${local.host}. DATABASE_URL is another.`,
    );
  }
  if (!('outbox' in email)) {
    throw new Error('The seed sends no real email. Set EMAIL_OUTBOX, not RESEND_API_KEY.');
  }
}

/** The ID of a confirmed User, who is signed up unless they already are. */
async function confirmedUser({ name, email }: { name: string; email: string }): Promise<string> {
  // An address of its own, so that seeding never uses up the developer's signups.
  const ownAddress = new Headers({ 'x-vercel-forwarded-for': randomUUID() });
  await signUp({ name, email, password: seedLogin.password }, ownAddress);
  const [user] = await database
    .update(users)
    .set({ emailVerified: true })
    .where(eq(users.email, email))
    .returning({ id: users.id });
  if (user === undefined) {
    throw new Error(`${email} was not saved.`);
  }
  return user.id;
}

async function loggedInHeaders(): Promise<Headers> {
  const { email, password } = seedLogin;
  const { headers } = await auth.api.signInEmail({
    body: { email, password },
    returnHeaders: true,
  });
  const cookie = headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .join('; ');
  return new Headers({ cookie });
}

/** Puts a User into the Group and its current Period. No screen invites anyone yet. */
async function addMember(groupId: string, userId: string, incomeCents: number): Promise<void> {
  const month = currentMonth();
  await database.insert(members).values({ groupId, userId }).onConflictDoNothing();
  const [member] = await database
    .select({ id: members.id })
    .from(members)
    .where(and(eq(members.groupId, groupId), eq(members.userId, userId)));
  if (member === undefined) {
    throw new Error('The Member was not saved.');
  }
  await database
    .insert(periodMembers)
    .values({ groupId, month, memberId: member.id, incomeCents })
    .onConflictDoUpdate({
      target: [periodMembers.groupId, periodMembers.month, periodMembers.memberId],
      set: { incomeCents },
    });
}

async function seedGroup(
  headers: Headers,
  ownerId: string,
  group: (typeof seededGroups)[number],
): Promise<void> {
  const { id, name } = group;
  if ((await createGroup(headers, { id, name })) === 'refused') {
    throw new Error(`Another User has the Group ${id}.`);
  }
  // A Group seeded in an earlier month has no Period for this one.
  await database
    .insert(periods)
    .values({ groupId: id, month: currentMonth() })
    .onConflictDoNothing();
  await addMember(id, ownerId, group.ownerIncomeCents);
  for (const { person, incomeCents } of group.others) {
    // One after another, so that they join in this order.
    // oxlint-disable-next-line eslint/no-await-in-loop -- the order is the point
    await addMember(id, await confirmedUser(person), incomeCents);
  }
}

/** Fills the local database with made-up data. Running it again adds nothing. */
export async function seed(): Promise<void> {
  refuseUnlessLocal();
  const ownerId = await confirmedUser(seedLogin);
  const headers = await loggedInHeaders();
  for (const group of seededGroups) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- the Groups are listed in this order
    await seedGroup(headers, ownerId, group);
  }
  await logOut(headers);
}
